import { apiBase } from './config.js';

export async function api(path, { method = 'GET', body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const token = localStorage.getItem('vigia_token');
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  try {
    response = await fetch(`${apiBase}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error(
      import.meta.env.PROD
        ? 'No hay conexión con la API. Revisa VITE_API_URL y que el backend publicado esté activo.'
        : 'No hay conexión con la API. Confirma que Express y MongoDB Atlas estén activos.'
    );
  }

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || 'No se pudo completar la operación');
  }
  return data;
}
