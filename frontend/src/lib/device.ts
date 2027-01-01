const DEVICE_STORAGE_KEY = 'cf_device_id';
const DEVICE_COOKIE_NAME = 'cf_device_id';

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const [k, ...rest] = part.trim().split('=');
    if (k === name && rest.length > 0) {
      return decodeURIComponent(rest.join('='));
    }
  }
  return null;
}

function writeCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return;
  const maxAge = 60 * 60 * 24 * 365; // 1 year
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAge}; SameSite=Lax`;
}

function generateUuid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/**
 * Returns a persistent device identifier stored in both localStorage and cookie.
 * Sent via X-Device-Id header so the backend can enforce per-device rate limits
 * and detect multiple Student IDs attempted from the same device.
 */
export function getDeviceId(): string {
  if (typeof window === 'undefined') return '';
  try {
    let existing = localStorage.getItem(DEVICE_STORAGE_KEY) || readCookie(DEVICE_COOKIE_NAME);
    if (!existing || existing.length < 16) {
      existing = generateUuid();
    }
    localStorage.setItem(DEVICE_STORAGE_KEY, existing);
    writeCookie(DEVICE_COOKIE_NAME, existing);
    return existing;
  } catch {
    return readCookie(DEVICE_COOKIE_NAME) || '';
  }
}

/**
 * Parse Retry-After seconds from an Axios error response (header or body).
 */
export function parseRetryAfter(err: any): number {
  const headerVal = err?.response?.headers?.['retry-after'];
  if (headerVal) {
    const parsed = parseInt(String(headerVal), 10);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  const detail = String(err?.response?.data?.detail || '');
  const match = detail.match(/(\d+)\s*seconds?/i);
  if (match) {
    const parsed = parseInt(match[1], 10);
    if (!Number.isNaN(parsed) && parsed > 0) return parsed;
  }
  return 0;
}
