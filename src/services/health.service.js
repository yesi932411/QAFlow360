import { api } from './api.js';

export const getHealth = () => api.get('/health', { auth: false });
export const getReadiness = () => api.get('/health/ready', { auth: false });
