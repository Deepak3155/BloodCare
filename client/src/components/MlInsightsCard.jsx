import { useEffect, useMemo, useState } from 'react';
import { DEFAULT_DEMAND_PAYLOAD, mlService } from '../services/ml.service';

export default function MlInsightsCard({
  apiClient,
  context = {},
  showModelTelemetry = true,
  title = 'ML Demand & Model Insights',
}) {
  const {
    hospital_id,
    blood_group,
    blood_component,
    area,
    month,
    dayofweek,
    previous_day_prediction,
    previous_week_demand,
    available_units,
    expiry_units,
  } = context || {};

  const payload = useMemo(
    () => ({
      ...DEFAULT_DEMAND_PAYLOAD,
      ...(hospital_id !== undefined ? { hospital_id } : {}),
      ...(blood_group !== undefined ? { blood_group } : {}),
      ...(blood_component !== undefined ? { blood_component } : {}),
      ...(area !== undefined ? { area } : {}),
      ...(month !== undefined ? { month } : {}),
      ...(dayofweek !== undefined ? { dayofweek } : {}),
      ...(previous_day_prediction !== undefined ? { previous_day_prediction } : {}),
      ...(previous_week_demand !== undefined ? { previous_week_demand } : {}),
      ...(available_units !== undefined ? { available_units } : {}),
      ...(expiry_units !== undefined ? { expiry_units } : {}),
    }),
    [
      hospital_id,
      blood_group,
      blood_component,
      area,
      month,
      dayofweek,
      previous_day_prediction,
      previous_week_demand,
      available_units,
      expiry_units,
    ]
  );

  const [state, setState] = useState({
    loading: true,
    error: null,
    fallback: false,
    forecast: null,
    metrics: null,
  });

  useEffect(() => {
    let active = true;

    async function loadInsights() {
      if (!apiClient) {
        if (!active) return;
        setState({
          loading: false,
          error: 'API client unavailable',
          fallback: true,
          forecast: null,
          metrics: null,
        });
        return;
      }

      setState((prev) => ({ ...prev, loading: true, error: null }));

      try {
        const [metricsRes, forecastRes] = await Promise.all([
          showModelTelemetry ? mlService.getMetrics(apiClient) : Promise.resolve(null),
          mlService.predictDemand(apiClient, payload),
        ]);

        if (!active) return;
        setState({
          loading: false,
          error: null,
          fallback: Boolean(forecastRes?.fallback || metricsRes?.fallback),
          forecast: forecastRes?.data ?? null,
          metrics: metricsRes?.data ?? null,
        });
      } catch (err) {
        if (!active) return;
        setState({
          loading: false,
          error: err?.response?.data?.message || 'ML service unavailable',
          fallback: true,
          forecast: null,
          metrics: null,
        });
      }
    }

    loadInsights();
    return () => {
      active = false;
    };
  }, [apiClient, payload, showModelTelemetry]);

  if (state.loading) {
    return (
      <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
        <p className="text-sm text-slate-500">Loading ML demand & model insights...</p>
      </section>
    );
  }

  if (state.error && !state.forecast) {
    return (
      <section className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
        <p className="text-sm font-medium text-amber-900">ML Insights Fallback</p>
        <p className="mt-1 text-xs text-amber-700">{state.error}</p>
      </section>
    );
  }

  const demand = state.metrics?.demand_forecasting;
  const donor = state.metrics?.donor_availability;
  const forecast = state.forecast;

  return (
    <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500">
            Proxy verified via <code>/api/v1/ml/*</code> • {payload.hospital_id} • {payload.area} •{' '}
            {payload.blood_group} ({payload.blood_component})
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            state.fallback
              ? 'bg-amber-100 text-amber-800'
              : forecast?.status === 'SUFFICIENT'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-rose-100 text-rose-800'
          }`}
        >
          {state.fallback ? 'Estimated Fallback' : forecast?.status || 'READY'}
        </span>
      </div>

      {forecast && (
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Predicted Units Required</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">
              {forecast.predicted_units_required}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Available Units</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">
              {forecast.available_units}
            </p>
          </div>
          <div className="rounded-lg bg-slate-50 p-3">
            <p className="text-xs text-slate-500">Estimated Shortage</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">
              {forecast.estimated_shortage}
            </p>
          </div>
        </div>
      )}

      {showModelTelemetry && (demand || donor) && (
        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600 sm:grid-cols-2">
          {demand && (
            <div>
              <span className="font-medium text-slate-800">Demand Model:</span> {demand.model} • R²{' '}
              {demand.R2} • MAE {demand.MAE}
            </div>
          )}
          {donor && (
            <div>
              <span className="font-medium text-slate-800">Donor Model:</span> {donor.model} • ROC-AUC{' '}
              {donor.ROC_AUC} • Recall {donor.Recall}
            </div>
          )}
        </div>
      )}
    </section>
  );
}