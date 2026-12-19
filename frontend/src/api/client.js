// Un solo punto de acceso a la API. En modo mock responde con datos del navegador
// (src/api/mock.js) usando las mismas rutas de contracts/openapi.yaml.
import { config } from '../config.js';
import { mockFetch } from './mock.js';

let getToken = () => null;
export function setTokenProvider(fn) {
  getToken = fn;
}

async function request(method, path, body) {
  if (config.apiMode === 'mock') {
    return mockFetch(method, path, body);
  }
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (res.status === 401 && getToken()) {
    // Sesión vencida: vuelve al login
    sessionStorage.removeItem('agro.sesion');
    window.location.assign('/entrar');
  }
  if (!res.ok) {
    const texto = await res.text().catch(() => '');
    throw new Error(`${method} ${path} → ${res.status} ${texto}`.trim());
  }
  if (res.status === 204) return null;
  return res.json();
}

const qs = (params = {}) => {
  const p = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return p.length ? `?${new URLSearchParams(p)}` : '';
};

export const api = {
  me: () => request('GET', '/me'),
  viviendas: (params) => request('GET', `/viviendas${qs(params)}`),
  vivienda: (id) => request('GET', `/viviendas/${id}`),
  garantias: (id) => request('GET', `/viviendas/${id}/garantias`),
  mantenciones: (id) => request('GET', `/viviendas/${id}/mantenciones`),
  solicitudes: (params) => request('GET', `/solicitudes${qs(params)}`),
  solicitud: (id) => request('GET', `/solicitudes/${id}`),
  finanzas: (params) => request('GET', `/finanzas${qs(params)}`),
  expediente: (solicitudId) => request('GET', `/finanzas/${solicitudId}`),
  actualizarFinanzas: (decisionId, cambios) => request('PATCH', `/finanzas/${decisionId}`, cambios),
  crearSolicitud: (data) => request('POST', '/solicitudes', data),
  // Pide la decisión al agente y espera (puede tardar decenas de segundos)
  analizar: (id) => request('POST', `/solicitudes/${id}/analizar`),
  urlSubida: (nombre, tipo) => request('POST', '/archivos/url-subida', { nombre, tipo }),
  buscarManual: (q, viviendaId) => request('GET', `/manual/buscar${qs({ q, viviendaId })}`),
  decisiones: (params) => request('GET', `/decisiones${qs(params)}`),
  aprobar: (id) => request('POST', `/decisiones/${id}/aprobar`),
  corregir: (id, data) => request('POST', `/decisiones/${id}/corregir`, data),
  rechazar: (id, motivo) => request('POST', `/decisiones/${id}/rechazar`, { motivo }),
  ordenes: (params) => request('GET', `/ordenes${qs(params)}`),
  actualizarOrden: (id, data) => request('PATCH', `/ordenes/${id}`, data),
  alertas: (params) => request('GET', `/alertas${qs(params)}`),
  lecturas: (params) => request('GET', `/sensores/lecturas${qs(params)}`),
  proveedores: () => request('GET', '/proveedores'),
  configAgente: () => request('GET', '/agente/config'),
  guardarConfigAgente: (data) => request('PUT', '/agente/config', data),
  // Solo el superadmin: el prompt con el que se comporta el agente
  guardarInstrucciones: (texto) => request('PUT', '/agente/instrucciones', { texto }),
  // Conversación con el agente (usa herramientas con los permisos de tu rol)
  chatAgente: (mensajes) => request('POST', '/agente/chat', { mensajes }),
  // Administración de usuarios (admin y superadmin)
  usuarios: () => request('GET', '/usuarios'),
  cambiarRol: (id, rol) => request('PUT', `/usuarios/${id}/rol`, { rol }),
};

// Sube una foto: pide una URL firmada a la API y la sube directo al bucket privado.
export async function subirFoto(file) {
  const { url, key } = await api.urlSubida(file.name, file.type);
  if (config.apiMode !== 'mock') {
    const res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file });
    if (!res.ok) throw new Error(`No se pudo subir la foto (${res.status})`);
  }
  return key;
}
