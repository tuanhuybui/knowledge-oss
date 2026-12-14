const APP_CLIENT_KEY = import.meta.env.VITE_APP_CLIENT_KEY || '';

export function withAppClientKey(headers: HeadersInit = {}) {
  const next: Record<string, string> = {};

  if (headers instanceof Headers) {
    headers.forEach((value, key) => {
      next[key] = value;
    });
  } else if (Array.isArray(headers)) {
    for (const [key, value] of headers) {
      next[key] = value;
    }
  } else {
    Object.assign(next, headers);
  }

  if (APP_CLIENT_KEY) {
    next['x-app-client-key'] = APP_CLIENT_KEY;
  }

  return next;
}
