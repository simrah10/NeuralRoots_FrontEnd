/**
 * Reusable API client for NeuralRoots Flask Backend.
 * Falls back gracefully when the backend is offline.
 */

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:5000').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status = 500, details = null, errorType = 'http') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
    this.errorType = errorType;
    this.isHttpError = errorType === 'http';
    this.isNetworkError = errorType === 'network';
    this.isTimeout = errorType === 'timeout';
  }
}

function buildRequestHeaders(options = {}) {
  const headers = new Headers(options.headers || undefined);
  const method = String(options.method || 'GET').toUpperCase();
  const hasBody = options.body !== undefined && options.body !== null;
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
  const isBinaryBody =
    (typeof Blob !== 'undefined' && options.body instanceof Blob) ||
    (typeof ArrayBuffer !== 'undefined' && options.body instanceof ArrayBuffer);

  // Only attach JSON Content-Type for requests that actually carry a non-FormData/non-binary body.
  // Keeping GET/HEAD bodyless requests free of Content-Type avoids unnecessary CORS OPTIONS preflights.
  if (
    hasBody &&
    method !== 'GET' &&
    method !== 'HEAD' &&
    !isFormData &&
    !isBinaryBody &&
    !headers.has('Content-Type')
  ) {
    headers.set('Content-Type', 'application/json');
  }

  return headers;
}

async function request(path, options = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const headers = buildRequestHeaders(options);

    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    });

    const json = await res.json().catch(() => null);
    if (!res.ok || (json && json.success === false)) {
      throw new ApiError(
        json?.error || `Request failed with HTTP ${res.status}`,
        res.status,
        json?.details || null,
        'http'
      );
    }
    return json?.data ?? json;
  } catch (err) {
    if (err?.name === 'AbortError') {
      throw new ApiError(
        'Request timed out. Please try again.',
        504,
        { code: 'timeout' },
        'timeout'
      );
    }
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError(
      'Unable to reach the server due to a network or CORS error. Please check your connection or continue with the manual form.',
      0,
      { code: 'network_or_cors', cause: err?.message || null },
      'network'
    );
  } finally {
    clearTimeout(timer);
  }
}

function buildQueryString(params = {}) {
  const sp = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '') return;
    sp.set(key, String(value));
  });
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const api = {
  baseUrl: API_BASE_URL,

  health: () => request('/api/health', {}, 4000),
  getDashboardSummary: () => request('/api/dashboard/summary'),

  getCrops: () => request('/api/crops'),
  getCropById: (cropId) => request(`/api/crops/${encodeURIComponent(cropId)}`),
  getMarkets: (type = 'All') => request(`/api/markets?type=${encodeURIComponent(type)}`),

  getMandiSummary: () => request('/api/mandi/summary'),
  getMandiCommodities: (params = {}) => request(`/api/mandi/commodities${buildQueryString(params)}`),
  getMandiLocations: (params = {}) => request(`/api/mandi/locations${buildQueryString(params)}`),
  getMandiStates: (params = {}) => request(`/api/mandi/states${buildQueryString(params)}`),
  getMandiDistricts: (params = {}) => request(`/api/mandi/districts${buildQueryString(params)}`),
  getMandiMarkets: (params = {}) => request(`/api/mandi/markets${buildQueryString(params)}`),
  getMandiDirectory: (params = {}) => request(`/api/mandi/directory${buildQueryString(params)}`),
  getMandiMarketDetail: (marketId, params = {}) =>
    request(`/api/mandi/markets/${encodeURIComponent(marketId)}${buildQueryString(params)}`),
  getMandiPrices: (params = {}) => request(`/api/mandi/prices${buildQueryString(params)}`),
  getCropMandiPrices: (cropId, params = {}) =>
    request(`/api/mandi/prices/crop/${encodeURIComponent(cropId)}${buildQueryString(params)}`),
  getLatestMandiPrice: (params = {}) => request(`/api/mandi/prices/latest${buildQueryString(params)}`),
  getMandiPriceHistory: (params = {}) => request(`/api/mandi/prices/history${buildQueryString(params)}`),
  resolveMarketPrice: (params = {}) => request(`/api/market-prices/resolve${buildQueryString(params)}`),
  resolveMarketPricesBatch: (items = [], includeDemoFallback = true) =>
    request('/api/market-prices/batch', {
      method: 'POST',
      body: JSON.stringify({ items, includeDemoFallback }),
    }),

  submitCropDetails: (cropInput, language = 'en', options = {}) =>
    request('/api/crops/details', {
      method: 'POST',
      body: JSON.stringify({
        ...cropInput,
        language,
        demoSource: options.demoSource || 'mapped_mandis',
        ...(options.includeDemoFallback !== undefined
          ? { includeDemoFallback: options.includeDemoFallback }
          : {}),
        ...(options.costParams ? { costParams: options.costParams } : {}),
      }),
    }),

  compareMarkets: ({
    cropInput,
    waitDays = 0,
    sortBy = 'netProceeds',
    marketType = 'All',
    demoSource = 'mapped_mandis',
    includeDemoFallback = true,
    includeAllLocations = false,
    state,
    district,
    market,
    variety,
    grade,
    costParams,
  }) =>
    request('/api/markets/compare', {
      method: 'POST',
      body: JSON.stringify({
        cropInput,
        waitDays,
        sortBy,
        marketType,
        demoSource,
        includeDemoFallback,
        includeAllLocations,
        ...(state ? { state } : {}),
        ...(district ? { district } : {}),
        ...(market ? { market } : {}),
        ...(variety ? { variety } : {}),
        ...(grade ? { grade } : {}),
        ...(costParams ? { costParams } : {}),
      }),
    }),

  getRecommendation: ({ cropInput, language = 'en', save = false, demoSource = 'mapped_mandis' }) =>
    request('/api/recommendations', {
      method: 'POST',
      body: JSON.stringify({ cropInput, language, save, demoSource }),
    }),

  getSellDecision: (cropInput, { demoSource = 'mapped_mandis' } = {}) =>
    request('/api/recommendations/sell-decision', {
      method: 'POST',
      body: JSON.stringify({ cropInput, demoSource }),
    }),

  calculateSimulation: ({ scenario, baseline, cropId, marketId, save = false }) =>
    request('/api/simulator/calculate', {
      method: 'POST',
      body: JSON.stringify({ scenario, baseline, cropId, marketId, save }),
    }),

  getHistory: (limit = 10) => request(`/api/history?limit=${limit}`),
  getHistoryDetail: (historyId) => request(`/api/history/${encodeURIComponent(historyId)}`),

  getAssistantStatus: () => request('/api/assistant/status', {}, 5000),
  getAssistantHistory: (limit = 20) => request(`/api/assistant/history?limit=${limit}`),

  askAssistant: ({ question, cropInput, language = 'en', history } = {}) =>
    request(
      '/api/assistant/chat',
      {
        method: 'POST',
        body: JSON.stringify({
          question,
          cropInput,
          language,
          ...(Array.isArray(history) && history.length > 0 ? { history } : {}),
        }),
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

  startCropSession: ({ language = 'en', initialFormData } = {}) => {
    const body = { language };
    if (initialFormData && Object.keys(initialFormData).length > 0) {
      body.initialFormData = initialFormData;
    }
    return request(
      '/api/assistant/crop-session/start',
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
      35000
    );
  },

  sendCropSessionMessage: ({ sessionId, message, language, audioBlob, filename = 'answer.webm' }) => {
    if (audioBlob) {
      const formData = new FormData();
      formData.append('sessionId', sessionId);
      if (language) formData.append('language', language);
      if (message) formData.append('message', message);
      formData.append('audio', audioBlob, filename);
      return request(
        '/api/assistant/crop-session/message',
        {
          method: 'POST',
          body: formData,
        },
        45000
      );
    }

    return request(
      '/api/assistant/crop-session/message',
      {
        method: 'POST',
        body: JSON.stringify({
          sessionId,
          message,
          ...(language ? { language } : {}),
        }),
      },
      35000
    );
  },

  getCropSession: (sessionId) =>
    request(`/api/assistant/crop-session/${encodeURIComponent(sessionId)}`, {}, 15000),

  patchCropSession: (sessionId, { fields, clearFields } = {}) => {
    const body = {};
    if (fields && Object.keys(fields).length > 0) {
      body.fields = fields;
    }
    if (Array.isArray(clearFields) && clearFields.length > 0) {
      body.clearFields = clearFields;
    }
    return request(
      `/api/assistant/crop-session/${encodeURIComponent(sessionId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(body),
      },
      15000
    );
  },

  repeatCropSessionQuestion: (sessionId) =>
    request(
      `/api/assistant/crop-session/${encodeURIComponent(sessionId)}/repeat`,
      {
        method: 'POST',
      },
      15000
    ),

  confirmCropSession: (
    sessionId,
    { confirmed = true, overrides, language, sortBy = 'netProceeds' } = {}
  ) => {
    const body = {
      confirmed,
      sortBy,
      ...(language ? { language } : {}),
      ...(overrides && Object.keys(overrides).length > 0 ? { overrides } : {}),
    };
    return request(
      `/api/assistant/crop-session/${encodeURIComponent(sessionId)}/confirm`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      },
      30000
    );
  },
};
