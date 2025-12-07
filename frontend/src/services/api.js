import axios from 'axios';

const api = axios.create({
    baseURL: '/api/v1',
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor
api.interceptors.request.use(
    (config) => {
        return config;
    },
    (error) => {
        return Promise.reject(error);
    }
);

// Response interceptor
api.interceptors.response.use(
    (response) => {
        return response.data;
    },
    (error) => {
        const message = error.response?.data?.error?.message || error.message || 'An error occurred';
        return Promise.reject(new Error(message));
    }
);

export const healthAPI = {
    getHealth: () => api.get('/health'),
    getCircuitBreakers: () => api.get('/health/circuit-breakers'),
    getQueueStats: () => api.get('/health/queues'),
};

export const paymentsAPI = {
    processPayment: (data) => api.post('/payments', data),
    refundPayment: (paymentId, data) => api.post(`/payments/${paymentId}/refund`, data),
    queryPayment: (gateway, transactionId) => api.get(`/payments/${gateway}/${transactionId}`),
};

export const logisticsAPI = {
    getFreightQuotes: (data) => api.post('/logistics/quotes', data),
    generateLabel: (data) => api.post('/logistics/labels', data),
    trackShipment: (trackingCode) => api.get(`/logistics/track/${trackingCode}`),
};

export const marketplaceAPI = {
    publishProduct: (data) => api.post('/marketplace/publish', data),
    updateInventory: (sku, data) => api.put(`/marketplace/inventory/${sku}`, data),
    importOrders: (marketplace) => {
        const params = marketplace ? { marketplace } : {};
        return api.post('/marketplace/import-orders', null, { params });
    },
    syncAllProducts: (data) => api.post('/marketplace/sync-all', data),
};

export default api;
