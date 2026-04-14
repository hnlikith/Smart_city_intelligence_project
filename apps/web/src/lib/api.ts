import axios from 'axios';
import { supabase } from './supabase';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
const ML_URL  = process.env.NEXT_PUBLIC_ML_URL   || 'http://localhost:8000';

export const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
});

// Direct ML service client (no auth needed — read-only public endpoints)
const mlApi = axios.create({ baseURL: ML_URL });

// ─── Traffic ──────────────────────────────────────────────────────────────────
export const trafficApi = {
  predict:      (data: any)          => api.post('/traffic/predict', data).then(r => r.data),
  history:      (location: string)   => api.get(`/traffic/history/${location}`).then(r => r.data),
  records:      (tenantId: string)   => api.get('/traffic/records', { params: { tenant_id: tenantId } }).then(r => r.data),

  /** Real-time city-wide H3 snapshot: ~200 hexagons across all of Bangalore */
  citySnapshot: () => mlApi.get('/live/city-snapshot').then(r => r.data),

  /** 24-hour ML history for a named Bangalore area (Koramangala, Whitefield, etc.) */
  areaHistory:  (area: string) => mlApi.get('/live/area-history', { params: { area } }).then(r => r.data),
};

// ─── Waste ────────────────────────────────────────────────────────────────────
export const wasteApi = {
  predict: (data: any)          => api.post('/waste/predict', data).then(r => r.data),
  zones:   ()                   => api.get('/waste/zones').then(r => r.data),
  records: (tenantId: string)   => api.get('/waste/records', { params: { tenant_id: tenantId } }).then(r => r.data),
};

// ─── Water ─────────────────────────────────────────────────────────────────────
export const waterApi = {
  analyze: (data: any)          => api.post('/water/analyze', data).then(r => r.data),
  sensors: ()                   => api.get('/water/sensors').then(r => r.data),
  records: (tenantId: string)   => api.get('/water/records', { params: { tenant_id: tenantId } }).then(r => r.data),
};

export const emergencyApi = {
  route: (data: any)            => mlApi.post('/emergency/route', data).then(r => r.data),
};

// ─── Dispatch ──────────────────────────────────────────────────────────────────
export const dispatchApi = {
  tickets: ()                   => api.get('/dispatch/tickets').then(r => r.data),
};
