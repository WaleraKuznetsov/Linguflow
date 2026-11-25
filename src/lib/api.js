const API_BASE = import.meta.env.VITE_API_URL || '/api';
const TOKEN_KEY = 'linguflow_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function parseError(response) {
  try {
    const payload = await response.json();
    return payload.error || 'Ошибка запроса';
  } catch {
    return 'Ошибка запроса';
  }
}

export async function request(path, { method = 'GET', body, headers = {} } = {}) {
  const token = getToken();
  const options = { method, headers: { ...headers } };

  if (body instanceof FormData) {
    options.body = body;
  } else if (body !== undefined) {
    options.headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  if (token) options.headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_BASE}${path}`, options);

  if (response.status === 401) {
    clearToken();
    window.dispatchEvent(new Event('linguflow:unauthorized'));
  }
  if (!response.ok) throw new Error(await parseError(response));
  if (response.status === 204) return null;

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) return response.json();
  return response.text();
}

export const api = {
  get: (path) => request(path),
  post: (path, body) => request(path, { method: 'POST', body }),
  patch: (path, body) => request(path, { method: 'PATCH', body }),
  del: (path) => request(path, { method: 'DELETE' }),
};

export async function downloadFile(path, filename) {
  const token = getToken();
  const response = await fetch(`${API_BASE}${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!response.ok) throw new Error(await parseError(response));

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
