export const DEFAULT_DEMAND_PAYLOAD = {
  hospital_id: 'HOSP-GGM-001',
  blood_group: 'O+',
  blood_component: 'PRBC',
  area: 'Gurugram',
  month: 'September',
  dayofweek: 2,
  previous_day_prediction: 12,
  previous_week_demand: 80,
  available_units: 20,
  expiry_units: 2,
};

const BLOOD_GROUP_MAP = {
  A_POSITIVE: 'A+',
  A_NEGATIVE: 'A-',
  B_POSITIVE: 'B+',
  B_NEGATIVE: 'B-',
  AB_POSITIVE: 'AB+',
  AB_NEGATIVE: 'AB-',
  O_POSITIVE: 'O+',
  O_NEGATIVE: 'O-',
};

const normalizeBloodGroup = (value) => {
  if (!value) return 'O+';
  return BLOOD_GROUP_MAP[value] || value;
};

const normalizeEnvelope = (raw, fallbackData = null) => {
  const body = raw?.data ?? raw ?? {};
  const hasData = body && typeof body === 'object' && !Array.isArray(body) && 'data' in body;
  const payloadData = hasData ? body.data : body;

  return {
    success: body?.success ?? true,
    fallback: Boolean(body?.fallback ?? false),
    data: payloadData ?? fallbackData,
  };
};

export const mlService = {
  getHealth: (api) =>
    api
      .get('/ml/health')
      .then((r) => normalizeEnvelope(r.data, { status: 'unknown' })),

  getMetrics: (api) =>
    api
      .get('/ml/metrics')
      .then((r) =>
        normalizeEnvelope(r.data, {
          demand_forecasting: null,
          donor_availability: null,
        })
      ),

  predictDemand: (api, payload = {}) => {
    const body = {
      ...DEFAULT_DEMAND_PAYLOAD,
      ...payload,
      blood_group: normalizeBloodGroup(payload?.blood_group ?? DEFAULT_DEMAND_PAYLOAD.blood_group),
    };

    return api.post('/ml/demand-forecast', body).then((r) =>
      normalizeEnvelope(r.data, {
        predicted_units_required: body.previous_day_prediction,
        available_units: body.available_units,
        estimated_shortage: 0,
        status: 'UNKNOWN',
      })
    );
  },

  predictDonorAvailability: (api, payload = {}) => {
    const body = {
      ...payload,
      donor_blood_group: normalizeBloodGroup(payload?.donor_blood_group),
      recipient_blood_group: normalizeBloodGroup(payload?.recipient_blood_group),
    };

    return api.post('/ml/donor-availability', body).then((r) =>
      normalizeEnvelope(r.data, {
        donor_id: body.donor_id ?? null,
        availability_probability: null,
        likely_available: false,
      })
    );
  },

  rankDonors: (api, payload = {}) => {
    const donors = Array.isArray(payload?.donors) ? payload.donors : [];
    const body = {
      ...payload,
      ...(payload?.recipient_blood_group
        ? { recipient_blood_group: normalizeBloodGroup(payload.recipient_blood_group) }
        : {}),
      max_radius_km: payload?.max_radius_km ?? payload?.radius_km ?? 5000,
      top_k: payload?.top_k ?? Math.max(donors.length, 5),
      donors: donors.map((donor) => {
        const donorBg = normalizeBloodGroup(donor?.donor_blood_group ?? donor?.blood_group);
        const recipientBg = normalizeBloodGroup(
          donor?.recipient_blood_group ?? payload?.recipient_blood_group ?? donorBg
        );

        return {
          ...donor,
          donor_blood_group: donorBg,
          recipient_blood_group: recipientBg,
        };
      }),
    };

    if (body.donors.length === 0) {
      return Promise.resolve({
        success: true,
        fallback: false,
        data: { total_within_radius: 0, ranked_donors: [] },
      });
    }

    return api.post('/ml/rank-donors', body).then((r) =>
      normalizeEnvelope(r.data, {
        total_within_radius: body.donors.length,
        ranked_donors: [],
      })
    );
  },
};