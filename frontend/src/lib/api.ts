import axios from 'axios';
import { getAccessToken, getRefreshToken, setTokens, clearTokens } from './auth';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || '',
});

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  
  if (config.data instanceof FormData && config.headers) {
    delete config.headers['Content-Type'];
  }
  
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      const accessToken = getAccessToken();
      const refreshToken = getRefreshToken();

      // In frontend Dev Mode, mock JWTs end with .dev_signature; do not wipe session or redirect
      if (accessToken?.endsWith('.dev_signature') || refreshToken?.endsWith('.dev_signature')) {
        return Promise.reject(error);
      }

      if (refreshToken) {
        try {
          const response = await axios.post(`${api.defaults.baseURL || ''}/api/auth/refresh/`, { refresh: refreshToken });
          setTokens(response.data.access, response.data.refresh || refreshToken);
          originalRequest.headers.Authorization = `Bearer ${response.data.access}`;
          return api(originalRequest);
        } catch (refreshError) {
          clearTokens();
          if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
            window.location.href = '/login';
          }
        }
      } else {
        clearTokens();
        if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }
    return Promise.reject(error);
  }
);

export default api;
