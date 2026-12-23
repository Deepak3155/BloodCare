const ML_SERVICE_URL = process.env.ML_SERVICE_URL || 'http://127.0.0.1:8000';
const DEFAULT_TIMEOUT_MS = Number(process.env.ML_TIMEOUT_MS || 5000);

async function callMlService(path, { method = 'GET', body } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DEFAULT_TIMEOUT_MS);

  try {
    const response = await fetch(`${ML_SERVICE_URL}${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        available: false,
        status: response.status,
        error: data.detail || 'ML service returned an error',
      };
    }

    return { available: true, data };
  } catch (err) {
    return {
      available: false,
      status: 503,
      error: err.name === 'AbortError' ? 'ML service timeout' : 'ML service unreachable',
    };
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  getHealth: () => callMlService('/health'),
  getMetrics: () => callMlService('/metrics'),
  predictDemand: (payload) => callMlService('/predict/demand', { method: 'POST', body: payload }),
  predictDonorAvailability: (payload) =>
    callMlService('/predict/donor-availability', { method: 'POST', body: payload }),
  rankDonors: (payload) => callMlService('/predict/rank-donors', { method: 'POST', body: payload }),
};