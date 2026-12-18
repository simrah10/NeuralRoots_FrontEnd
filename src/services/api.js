/**
 * Reusable API client for NeuralRoots Flask Backend.
 * Falls back gracefully when the backend is offline.
 */

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status = 500, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

async function request(path, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const isFormData = options.body instanceof FormData;
    const headers = isFormData
      ? { ...(options.headers || {}) }
      : { 'Content-Type': 'application/json', ...(options.headers || {}) };

    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });

    const json = await res.json().catch(() => null);
    if (!res.ok || (json && json.success === false)) {
      throw new ApiError(
        json?.error || `Request failed with status ${res.status}`,
        res.status,
        json?.details || null
      );
    }
    return json?.data ?? json;
  } catch (err) {
    if (err.name === 'AbortError') {
      throw new ApiError('Request timed out. Please try again.', 504);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

export const api = {
  baseUrl: API_BASE_URL,

  health: () => request('/api/health', {}, 4000),

  getCrops: () => request('/api/crops'),
  getMarkets: (type = 'All') => request(`/api/markets?type=${encodeURIComponent(type)}`),

  submitCropDetails: (cropInput, language = 'en') =>
    request('/api/crops/details', {
      method: 'POST',
      body: JSON.stringify({ ...cropInput, language }),
    }),

  compareMarkets: ({ cropInput, waitDays = 0, sortBy = 'netProceeds', marketType = 'All' }) =>
    request('/api/markets/compare', {
      method: 'POST',
      body: JSON.stringify({ cropInput, waitDays, sortBy, marketType }),
    }),

  getSellDecision: (cropInput) =>
    request('/api/recommendations/sell-decision', {
      method: 'POST',
      body: JSON.stringify({ cropInput }),
    }),

  calculateSimulation: ({ scenario, baseline, cropId, marketId }) =>
    request('/api/simulator/calculate', {
      method: 'POST',
      body: JSON.stringify({ scenario, baseline, cropId, marketId }),
    }),

  getHistory: (limit = 10) => request(`/api/history?limit=${limit}`),

  askAssistant: ({ question, cropInput, language = 'en' }) =>
    request(
      '/api/assistant/chat',
      {
        method: 'POST',
        body: JSON.stringify({ question, cropInput, language }),
      },
      30000
    ),

  analyzeMarketsWithAI: ({ cropInput, language = 'en' }) =>
    request(
      '/api/assistant/analyze',
      {
        method: 'POST',
        body: JSON.stringify({ cropInput, language }),
      },
      30000
    ),

  askAssistantVoice: ({ audioBlob, filename = 'recording.webm', cropInput, language = 'en' }) => {
    const formData = new FormData();
    formData.append('audio', audioBlob, filename);
    formData.append('language', language);
    if (cropInput) {
      formData.append('cropInput', JSON.stringify(cropInput));
    }
    return request(
      '/api/assistant/voice',
      {
        method: 'POST',
        body: formData,
      },
      35000
    );
  },
};
