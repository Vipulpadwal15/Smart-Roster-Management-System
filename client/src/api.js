const BASE = '/api';

async function request(url, options = {}) {
  const res = await fetch(`${BASE}${url}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export const api = {
  getState: () => request('/state'),
  getRoster: (ym) => request(`/roster/${ym}`),
  generateRoster: (ym, preserveManual = false) =>
    request(`/roster/${ym}/generate`, {
      method: 'POST',
      body: JSON.stringify({ preserveManual }),
    }),
  patchCell: (ym, payload) =>
    request(`/roster/${ym}/cell`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  simulateLeave: (ym, payload) =>
    request(`/roster/${ym}/simulate-leave`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getBackups: (ym, { brandId, processCode, date }) =>
    request(
      `/roster/${ym}/backups?brandId=${encodeURIComponent(brandId)}&processCode=${encodeURIComponent(
        processCode
      )}&date=${encodeURIComponent(date)}`
    ),
  exportCsvUrl: (ym) => `${BASE}/roster/${ym}/export-csv`,
  resetDemo: () => request('/reset', { method: 'POST' }),

  // CRUD
  createItem: (resource, data) =>
    request(`/${resource}`, { method: 'POST', body: JSON.stringify(data) }),
  updateItem: (resource, id, data) =>
    request(`/${resource}/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteItem: (resource, id) => request(`/${resource}/${id}`, { method: 'DELETE' }),
};
