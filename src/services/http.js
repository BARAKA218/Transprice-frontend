import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const http = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem('transprice_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

http.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401) {
      localStorage.removeItem('transprice_token');
      localStorage.removeItem('transprice_user');
    }
    return Promise.reject(err);
  }
);

export function unwrap(res) {
  return res?.data?.data ?? res?.data;
}

export function apiError(err) {
  return new Error(err?.response?.data?.error || err?.message || 'Request failed');
}