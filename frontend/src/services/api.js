import axios from 'axios';

const API_BASE_URL = process.env.REACT_APP_API_URL || '/api';

// Create axios instance
const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Orders API
export const ordersAPI = {
  list: (params) => api.get('/orders', { params }),
  get: (id) => api.get(`/orders/${id}`),
  create: (data) => api.post('/orders', data),
  updateStatus: (id, status) => api.patch(`/orders/${id}/status`, { status }),
  cancel: (id, reason) => api.post(`/orders/${id}/cancel`, { reason }),
  getAnalytics: (params) => api.get('/orders/analytics/summary', { params }),
};

// Shipments API
export const shipmentsAPI = {
  list: (params) => api.get('/shipments', { params }),
  get: (id) => api.get(`/shipments/${id}`),
  create: (data) => api.post('/shipments', data),
  updateTracking: (id, data) => api.post(`/shipments/${id}/tracking`, data),
  getAnomalies: (id) => api.get(`/shipments/${id}/anomalies`),
  getCarrierRecommendation: (data) => api.post('/shipments/carrier-recommendation', data),
};

// Invoices API
export const invoicesAPI = {
  list: (params) => api.get('/invoices', { params }),
  get: (id) => api.get(`/invoices/${id}`),
  generate: (orderId) => api.post('/invoices/generate', { orderId }),
  recordPayment: (data) => api.post('/invoices/payment', data),
  getSummary: (id) => api.get(`/invoices/${id}/summary`),
  getAgingReport: () => api.get('/invoices/reports/aging'),
  getRevenueAnalytics: (params) => api.get('/invoices/analytics/revenue', { params }),
};

// LLM API
export const llmAPI = {
  query: (data) => api.post('/llm/query', data),
  semanticSearch: (data) => api.post('/llm/semantic-search', data),
  documentGeneration: (data) => api.post('/llm/document-generation', data),
  chat: (data) => api.post('/llm/chat', data),
  getCostAnalytics: (params) => api.get('/llm/cost-analytics', { params }),
  getBudgetStatus: () => api.get('/llm/budget-status'),
};

// Health API
export const healthAPI = {
  check: () => api.get('/health', { baseURL: '/' }),
  ready: () => api.get('/ready', { baseURL: '/' }),
  metrics: () => api.get('/metrics', { baseURL: '/' }),
};

export default api;
