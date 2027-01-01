import axios from 'axios';
import { getAccessToken, getRefreshToken, setTokens, clearTokens } from './auth';
import { getDeviceId } from './device';

const api = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || '',
});

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  const deviceId = getDeviceId();
  if (deviceId && config.headers) {
    config.headers['X-Device-Id'] = deviceId;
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
    const url = originalRequest?.url || '';
    const isAuthAttempt =
      url.includes('/api/login/') ||
      url.includes('/api/verify-login-otp/') ||
      url.includes('/api/auth/refresh/') ||
      url.includes('/api/register/');

    if (
      error.response?.status === 401 &&
      !originalRequest?._retry &&
      !isAuthAttempt
    ) {
      originalRequest._retry = true;
      const refreshToken = getRefreshToken();

      if (refreshToken && !refreshToken.endsWith('.dev_signature')) {
        try {
          const response = await axios.post(
            `${api.defaults.baseURL || ''}/api/auth/refresh/`,
            { refresh: refreshToken },
            { headers: { 'X-Device-Id': getDeviceId() } }
          );
          setTokens(response.data.access, response.data.refresh || refreshToken);
          originalRequest.headers.Authorization = `Bearer ${response.data.access}`;
          return api(originalRequest);
        } catch {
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
