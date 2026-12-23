const express = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const { reverseGeocode, validateCoordinates, calculateDistanceKm } = require('../utils/geolocation');
const { successResponse, errorResponse } = require('../utils/response');
const {
  pingLiveLocation,
  stopLiveTracking,
  getLiveTelemetryForEmergency,
  queueDonorAlertsForEmergency,
} = require('../controllers/geolocation.controller');

const router = express.Router();

let authMiddleware = null;
try {
  const authModule = require('../middleware/auth.middleware');
  authMiddleware = authModule.authenticate || authModule.protect || authModule;
} catch (_err) {
  try {
    const authModule = require('../middleware/auth');
    authMiddleware = authModule.authenticate || authModule.protect || authModule;
  } catch (_err2) {
    authMiddleware = null;
  }
}

const requireDonorRole = (req, res, next) => {
  if (!req.user) {
    return errorResponse(res, 401, 'Authentication required for live donor tracking');
  }
  const role = String(req.user.role || '').toUpperCase();
  if (role !== 'DONOR') {
    return errorResponse(res, 403, 'Only donors can update scoped live tracking');
  }
  return next();
};

const TELEMETRY_VIEWER_ROLES = new Set([
  'ADMIN',
  'SUPER_ADMIN',
  'HOSPITAL',
  'HOSPITAL_ADMIN',
  'BLOOD_BANK',
  'BLOOD_BANK_ADMIN',
  'STAFF',
  'DISPATCHER',
  'COORDINATOR',
]);

const requireTelemetryViewerRole = (req, res, next) => {
  if (!req.user) {
    return errorResponse(res, 401, 'Authentication required to view emergency telemetry');
  }
  const role = String(req.user.role || '').toUpperCase();
  if (!TELEMETRY_VIEWER_ROLES.has(role)) {
    return errorResponse(res, 403, 'Not authorized to view emergency live telemetry');
  }
  return next();
};

const liveTrackingGuards = authMiddleware
  ? [authMiddleware, requireDonorRole]
  : [requireDonorRole];

const telemetryViewerGuards = authMiddleware
  ? [authMiddleware, requireTelemetryViewerRole]
  : [requireTelemetryViewerRole];

const geolocationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Rate limit exceeded: too many geolocation requests. Please try again later or enter your address manually.'
  }
});

const livePingLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Live tracking rate limit exceeded. Please slow down location updates.'
  }
});

router.use('/reverse-geocode', geolocationLimiter);

const reverseGeocodeSchema = z.object({
  latitude: z.number().min(-90, 'Latitude must be between -90 and 90').max(90, 'Latitude must be between -90 and 90'),
  longitude: z.number().min(-180, 'Longitude must be between -180 and 180').max(180, 'Longitude must be between -180 and 180')
});

const distanceSchema = z.object({
  lat1: z.number().min(-90).max(90),
  lon1: z.number().min(-180).max(180),
  lat2: z.number().min(-90).max(90),
  lon2: z.number().min(-180).max(180)
});

router.post('/live/ping', livePingLimiter, ...liveTrackingGuards, pingLiveLocation);
router.post('/live/stop', ...liveTrackingGuards, stopLiveTracking);
router.get('/live/:emergencyId', ...telemetryViewerGuards, getLiveTelemetryForEmergency);
router.post('/live/:emergencyId/queue', ...telemetryViewerGuards, queueDonorAlertsForEmergency);

router.post('/reverse-geocode', async (req, res, next) => {
  try {
    const parseResult = reverseGeocodeSchema.safeParse(req.body);
    if (!parseResult.success) {
      return errorResponse(res, 400, 'Invalid coordinate parameters', parseResult.error.errors);
    }

    const { latitude, longitude } = parseResult.data;
    const locationData = await reverseGeocode(latitude, longitude);

    return successResponse(res, 200, 'Location reverse-geocoded successfully', locationData);
  } catch (error) {
    next(error);
  }
});

router.get('/reverse-geocode', async (req, res, next) => {
  try {
    const lat = parseFloat(req.query.latitude);
    const lon = parseFloat(req.query.longitude);

    if (isNaN(lat) || isNaN(lon) || !validateCoordinates(lat, lon)) {
      return errorResponse(res, 400, 'Invalid coordinates: latitude must be between -90 and 90, longitude between -180 and 180');
    }

    const locationData = await reverseGeocode(lat, lon);
    return successResponse(res, 200, 'Location reverse-geocoded successfully', locationData);
  } catch (error) {
    next(error);
  }
});

router.post('/distance', (req, res, next) => {
  try {
    const parseResult = distanceSchema.safeParse(req.body);
    if (!parseResult.success) {
      return errorResponse(res, 400, 'Invalid coordinate parameters for distance calculation', parseResult.error.errors);
    }

    const { lat1, lon1, lat2, lon2 } = parseResult.data;
    const distanceKm = calculateDistanceKm(lat1, lon1, lat2, lon2);

    return successResponse(res, 200, 'Distance calculated', {
      lat1,
      lon1,
      lat2,
      lon2,
      distanceKm
    });
  } catch (error) {
    next(error);
  }
});

router.get('/network-facilities', async (req, res, next) => {
  try {
    const mongoose = require('mongoose');
    const BloodBank = require('../models/BloodBank');
    const Hospital = require('../models/Hospital');
    const { state, city, type } = req.query;

    const queryFilter = { status: 'ACTIVE' };
    if (state && typeof state === 'string' && state.trim() !== '' && state.toUpperCase() !== 'ALL') {
      queryFilter.state = { $regex: new RegExp(`^${state.trim()}$`, 'i') };
    }
    if (city && typeof city === 'string' && city.trim() !== '' && city.toUpperCase() !== 'ALL') {
      queryFilter.city = { $regex: new RegExp(`^${city.trim()}$`, 'i') };
    }

    const facilities = [];
    const isDbConnected = mongoose.connection && mongoose.connection.readyState === 1;

    if (isDbConnected) {
      if (!type || type === 'ALL' || type.toLowerCase() === 'blood_bank' || type.toLowerCase() === 'blood_banks') {
        const bloodBanks = await BloodBank.find(queryFilter)
          .select('name registrationNumber licenseNumber address city state country postalCode latitude longitude contactPhone contactEmail operatingHours status')
          .lean()
          .catch(() => []);

        bloodBanks.forEach(bb => {
          if (validateCoordinates(bb.latitude, bb.longitude)) {
            facilities.push({
              id: bb._id.toString(),
              name: bb.name,
              type: 'BLOOD_BANK',
              typeLabel: 'Blood Bank',
              registrationNumber: bb.registrationNumber,
              licenseNumber: bb.licenseNumber,
              address: bb.address,
              city: bb.city,
              state: bb.state,
              country: bb.country || 'India',
              postalCode: bb.postalCode,
              latitude: bb.latitude,
              longitude: bb.longitude,
              phone: bb.contactPhone,
              email: bb.contactEmail,
              operatingHours: bb.operatingHours || '24/7 Transfusion & Storage',
              status: bb.status
            });
          }
        });
      }

      if (!type || type === 'ALL' || type.toLowerCase() === 'hospital' || type.toLowerCase() === 'hospitals') {
        const hospitals = await Hospital.find(queryFilter)
          .select('legalName displayName hospitalCode address city state country postalCode latitude longitude phone email emergencyDepartment status')
          .lean()
          .catch(() => []);

        hospitals.forEach(h => {
          if (validateCoordinates(h.latitude, h.longitude)) {
            facilities.push({
              id: h._id.toString(),
              name: h.legalName || h.displayName,
              type: 'HOSPITAL',
              typeLabel: 'Hospital',
              registrationNumber: h.hospitalCode,
              licenseNumber: null,
              address: h.address,
              city: h.city,
              state: h.state,
              country: h.country || 'India',
              postalCode: h.postalCode,
              latitude: h.latitude,
              longitude: h.longitude,
              phone: h.phone,
              email: h.email,
              operatingHours: h.emergencyDepartment ? '24/7 Emergency Care' : 'Open 24 Hours',
              status: h.status
            });
          }
        });
      }
    }

    if (facilities.length === 0 && (!isDbConnected || (!state && !city && !type))) {
      const defaultDemonstrationFacilities = [
        {
          id: 'fac-bb-01',
          name: 'LifeLine Blood Centre',
          type: 'BLOOD_BANK',
          typeLabel: 'Blood Bank',
          registrationNumber: 'BB-MUM-2026-001',
          licenseNumber: 'LIC-MH-BB-0412',
          address: '14 Andheri Link Road, Andheri West',
          city: 'Mumbai',
          state: 'Maharashtra',
          country: 'India',
          postalCode: '400053',
          latitude: 19.1136,
          longitude: 72.8697,
          phone: '+91 22 2673 4500',
          email: 'contact@lifelineblood.in',
          operatingHours: '24/7 Transfusion & Storage',
          status: 'ACTIVE'
        },
        {
          id: 'fac-bb-02',
          name: 'CityCare Blood Centre',
          type: 'BLOOD_BANK',
          typeLabel: 'Blood Bank',
          registrationNumber: 'BB-GGM-2026-002',
          licenseNumber: 'LIC-HR-BB-0789',
          address: 'Sector 14, Old Delhi Road',
          city: 'Gurugram',
          state: 'Haryana',
          country: 'India',
          postalCode: '122001',
          latitude: 28.4595,
          longitude: 77.0266,
          phone: '+91 124 456 7890',
          email: 'contact@citycareblood.in',
          operatingHours: '24/7 Transfusion & Storage',
          status: 'ACTIVE'
        },
        {
          id: 'fac-bb-03',
          name: 'Aarogya Blood Bank',
          type: 'BLOOD_BANK',
          typeLabel: 'Blood Bank',
          registrationNumber: 'BB-DEL-2026-003',
          licenseNumber: 'LIC-DL-BB-0199',
          address: '22 Barakhamba Road, Connaught Place',
          city: 'New Delhi',
          state: 'Delhi',
          country: 'India',
          postalCode: '110001',
          latitude: 28.6304,
          longitude: 77.2177,
          phone: '+91 11 2341 5678',
          email: 'contact@aarogyablood.in',
          operatingHours: '24/7 Transfusion & Storage',
          status: 'ACTIVE'
        },
        {
          id: 'fac-bb-04',
          name: 'Shree Sai Blood Bank',
          type: 'BLOOD_BANK',
          typeLabel: 'Blood Bank',
          registrationNumber: 'BB-JPR-2026-004',
          licenseNumber: 'LIC-RJ-BB-0551',
          address: 'Tonk Road, Lal Kothi',
          city: 'Jaipur',
          state: 'Rajasthan',
          country: 'India',
          postalCode: '302015',
          latitude: 26.9124,
          longitude: 75.7873,
          phone: '+91 141 274 1234',
          email: 'contact@saibloodbank.in',
          operatingHours: '24/7 Transfusion & Storage',
          status: 'ACTIVE'
        },
        {
          id: 'fac-hosp-01',
          name: 'CityCare Multispeciality Hospital',
          type: 'HOSPITAL',
          typeLabel: 'Hospital',
          registrationNumber: 'HOSP-GGM-001',
          licenseNumber: null,
          address: 'Sector 44, Institutional Area',
          city: 'Gurugram',
          state: 'Haryana',
          country: 'India',
          postalCode: '122003',
          latitude: 28.4485,
          longitude: 77.0707,
          phone: '+91 124 499 1100',
          email: 'contact@citycarehospital.in',
          operatingHours: '24/7 Emergency Care',
          status: 'ACTIVE'
        },
        {
          id: 'fac-hosp-02',
          name: 'Aarogya General Hospital',
          type: 'HOSPITAL',
          typeLabel: 'Hospital',
          registrationNumber: 'HOSP-DEL-002',
          licenseNumber: null,
          address: 'Ring Road, Lajpat Nagar IV',
          city: 'New Delhi',
          state: 'Delhi',
          country: 'India',
          postalCode: '110024',
          latitude: 28.5677,
          longitude: 77.2433,
          phone: '+91 11 2984 5500',
          email: 'contact@aarogyahospital.in',
          operatingHours: '24/7 Emergency Care',
          status: 'ACTIVE'
        },
        {
          id: 'fac-hosp-03',
          name: 'Sunrise Medical Hospital',
          type: 'HOSPITAL',
          typeLabel: 'Hospital',
          registrationNumber: 'HOSP-BLR-003',
          licenseNumber: null,
          address: 'ITPL Main Road, Whitefield',
          city: 'Bengaluru',
          state: 'Karnataka',
          country: 'India',
          postalCode: '560066',
          latitude: 12.9698,
          longitude: 77.7500,
          phone: '+91 80 4123 7700',
          email: 'contact@sunrisemedical.in',
          operatingHours: '24/7 Emergency Care',
          status: 'ACTIVE'
        },
        {
          id: 'fac-hosp-04',
          name: 'MetroCare Hospital',
          type: 'HOSPITAL',
          typeLabel: 'Hospital',
          registrationNumber: 'HOSP-HYD-004',
          licenseNumber: null,
          address: 'Road No. 2, Banjara Hills',
          city: 'Hyderabad',
          state: 'Telangana',
          country: 'India',
          postalCode: '500034',
          latitude: 17.4156,
          longitude: 78.4357,
          phone: '+91 40 2335 8899',
          email: 'contact@metrocare.in',
          operatingHours: '24/7 Emergency Care',
          status: 'ACTIVE'
        }
      ];

      defaultDemonstrationFacilities.forEach(f => {
        let match = true;
        if (type && type.toUpperCase() !== 'ALL' && f.type.toLowerCase() !== type.toLowerCase()) {
          match = false;
        }
        if (state && state.toUpperCase() !== 'ALL' && f.state.toLowerCase() !== state.toLowerCase()) {
          match = false;
        }
        if (city && city.toUpperCase() !== 'ALL' && f.city.toLowerCase() !== city.toLowerCase()) {
          match = false;
        }
        if (match) {
          facilities.push(f);
        }
      });
    }

    return successResponse(res, 200, 'Network facilities retrieved successfully', {
      total: facilities.length,
      facilities,
      disclaimer: 'Academic Demonstration – Not connected to live government or clinical transfusion networks.'
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;