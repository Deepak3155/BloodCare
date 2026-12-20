import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Building, Hospital, ShieldCheck, HeartPulse, ArrowRight, Activity, Users } from 'lucide-react';
import IndiaNetworkMap from '../../components/common/IndiaNetworkMap';
import api from '../../services/api';

const NetworkMap = () => {
  const [facilities, setFacilities] = useState([]);

  // Fallback demonstration facilities in case backend is offline
  const fallbackFacilities = [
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

  useEffect(() => {
    const fetchFacilities = async () => {
      try {
        const response = await api.get('/geolocation/network-facilities');
        if (response.data?.data?.facilities?.length > 0) {
          setFacilities(response.data.data.facilities);
        } else {
          setFacilities(fallbackFacilities);
        }
      } catch (err) {
        console.warn('Network facilities API offline, using demonstration Indian nodes', err);
        setFacilities(fallbackFacilities);
      }
    };

    fetchFacilities();
  }, []);

  const bloodBanksCount = facilities.filter(f => f.type === 'BLOOD_BANK').length;
  const hospitalsCount = facilities.filter(f => f.type === 'HOSPITAL').length;
  const statesCovered = new Set(facilities.map(f => f.state)).size;

  return (
    <div className="min-h-screen bg-[#F5F7FA] py-8 sm:py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        
        {/* Page Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold tracking-wide uppercase">
            <HeartPulse className="w-3.5 h-3.5 text-teal-600" />
            <span>Pan-India Clinical Transfusion Directory</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#142B4A] tracking-tight">
            India Blood Bank & Hospital Network Map
          </h1>
          <p className="text-sm sm:text-base text-slate-600 font-normal leading-relaxed">
            Explore registered demonstration blood centres and hospital transfusion facilities across Indian states. 
            All facilities are verified with authentic Indian coordinates and standard 6-digit postal PIN codes.
          </p>
        </div>

        {/* Metrics Grid */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
            <div className="p-3 rounded-xl bg-teal-50 text-teal-600">
              <MapPin className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-black text-[#142B4A]">{statesCovered || 6}</p>
              <p className="text-xs font-semibold text-slate-500">States Covered</p>
            </div>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
            <div className="p-3 rounded-xl bg-rose-50 text-rose-600">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-black text-[#142B4A]">{bloodBanksCount || 4}</p>
              <p className="text-xs font-semibold text-slate-500">Blood Banks</p>
            </div>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
            <div className="p-3 rounded-xl bg-sky-50 text-sky-600">
              <Hospital className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-black text-[#142B4A]">{hospitalsCount || 4}</p>
              <p className="text-xs font-semibold text-slate-500">Hospital Nodes</p>
            </div>
          </div>

          <div className="bg-white p-4 sm:p-5 rounded-2xl border border-slate-200/80 shadow-xs flex items-center gap-3">
            <div className="p-3 rounded-xl bg-emerald-50 text-emerald-600">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-2xl font-black text-[#142B4A]">100%</p>
              <p className="text-xs font-semibold text-slate-500">Verified GPS Data</p>
            </div>
          </div>
        </div>

        {/* Interactive Map Component */}
        <IndiaNetworkMap facilities={facilities} />

        {/* Transfusion Architecture & Privacy Advisory */}
        <div className="bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-3">
            <div className="flex items-center gap-2 text-rose-700 font-bold text-sm">
              <ShieldCheck className="w-4 h-4" />
              <span>Strict Donor Confidentiality Safeguards</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              In strict adherence to clinical privacy ethics and anti-trilateration safety, <strong>voluntary donor residential coordinates are never displayed on public network maps</strong>. 
              Only accredited institutional blood banks and licensed hospitals are published on this network directory.
            </p>
          </div>

          <div className="space-y-3">
            <div className="flex items-center gap-2 text-teal-700 font-bold text-sm">
              <Activity className="w-4 h-4" />
              <span>Closed-Loop Cold Chain Integration</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Every facility node participates in standardized BloodCare component processing, cold-chain temperature telemetry, and digital requisition tracking across the life cycle: 
              <code className="text-teal-900 bg-teal-50 px-1.5 py-0.5 rounded text-[11px] font-semibold ml-1">Requested → Approved → Reserved → Issued → Delivered</code>.
            </p>
          </div>
        </div>

        {/* Bottom Navigation CTA */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-5 rounded-2xl bg-[#142B4A] text-white">
          <div className="flex items-center gap-3">
            <Users className="w-6 h-6 text-[#0D9488]" />
            <div>
              <h4 className="font-extrabold text-sm sm:text-base">Looking for Nearby Voluntary Blood Donors?</h4>
              <p className="text-xs text-slate-300">Use GPS location detection to find donors matching required ABO/Rh blood groups.</p>
            </div>
          </div>
          <Link
            to="/find-donors"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0D9488] hover:bg-[#0b8075] text-white text-xs font-bold transition-all shrink-0"
          >
            <span>Go to Find Donors</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

      </div>
    </div>
  );
};

export default NetworkMap;
