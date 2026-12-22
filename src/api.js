async function request(url, options = {}) {
  const res = await fetch(url, options);
  if (!res.ok) {
    let message = `Erreur ${res.status}`;
    try { message = (await res.json()).error || message; } catch { /* ignore */ }
    throw new Error(message);
  }
  return res.json();
}

const json = (method, body) => ({
  method,
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const upload = (file) => {
  const fd = new FormData();
  fd.append('file', file);
  return { method: 'POST', body: fd };
};

export const api = {
  materiels: () => request('/api/materiels'),
  references: () => request('/api/references'),
  historique: () => request('/api/historique'),
  create: (data) => request('/api/materiels', json('POST', data)),
  update: (id, data) => request(`/api/materiels/${id}`, json('PUT', data)),
  remove: (id) => request(`/api/materiels/${id}`, { method: 'DELETE' }),
  rmmPassword: (id) => request(`/api/materiels/${id}/rmm-password`),
  releasePc: (id) => request(`/api/materiels/${id}/release-pc`, { method: 'POST' }),
  uploadPhoto: (id, type, file) => request(`/api/materiels/${id}/photo/${type}`, upload(file)),
  photoUrl: (name) => `/api/photo?file=${name}`,
  seed: (type) => request(`/api/seed/${type}`, { method: 'POST' }),
  importExcel: (file) => request('/api/import', upload(file)),
  restore: (file) => request('/api/restore', upload(file)),
  backupUrl: '/api/backup',
};
