import { api } from './api.js';

export const getHealth = () => api.get('/health');
export const getReadiness = () => api.get('/health/ready');
