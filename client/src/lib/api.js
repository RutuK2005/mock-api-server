const API_BASE = import.meta.env.VITE_API_URL ?? '';

export class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }

  // Maps server-side validation errors to { fieldName: message } for forms.
  fieldErrors() {
    return Object.fromEntries(this.details.map((d) => [d.field, d.message]));
  }
}

async function request(method, path, body) {
  let res;
  try {
    res = await fetch(`${API_BASE}/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, 'Cannot reach the server. Is the API running on port 5000?');
  }

  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? `Request failed with status ${res.status}`, data?.details);
  }
  return data;
}

export const api = {
  listProjects: () => request('GET', '/projects'),
  getProject: (id) => request('GET', `/projects/${id}`),
  createProject: (data) => request('POST', '/projects', data),
  updateProject: (id, data) => request('PATCH', `/projects/${id}`, data),
  deleteProject: (id) => request('DELETE', `/projects/${id}`),

  listEndpoints: (projectId) => request('GET', `/projects/${projectId}/endpoints`),
  createEndpoint: (projectId, data) => request('POST', `/projects/${projectId}/endpoints`, data),
  updateEndpoint: (id, data) => request('PATCH', `/endpoints/${id}`, data),
  deleteEndpoint: (id) => request('DELETE', `/endpoints/${id}`),

  listLogs: (projectId, { outcome, limit = 50 } = {}) => {
    const params = new URLSearchParams({ limit: String(limit) });
    if (outcome) params.set('outcome', outcome);
    return request('GET', `/projects/${projectId}/logs?${params}`);
  },
  clearLogs: (projectId) => request('DELETE', `/projects/${projectId}/logs`),
  getStats: (projectId) => request('GET', `/projects/${projectId}/stats`),
};

export function mockBaseUrl(slug) {
  return `${API_BASE || window.location.origin}/m/${slug}`;
}
