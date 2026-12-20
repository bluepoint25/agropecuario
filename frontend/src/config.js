// Configuración leída en tiempo de build (Vite reemplaza import.meta.env.*).
const env = import.meta.env;

export const config = {
  apiMode: env.VITE_API_MODE || 'mock', // mock | http
  // mock = selector de rol local; demo = sesión firmada por la API (selector de rol o correo y contraseña)
  authMode: env.VITE_API_MODE === 'http' ? 'demo' : 'mock',
};

// Roles de negocio. La API mapea trabajador y cliente a sus permisos históricos.
export const ROLES = {
  superadmin: { etiqueta: 'Responsable del asistente', descripcion: 'Define cómo trabaja el asistente y quién aprueba' },
  admin: { etiqueta: 'Administración', descripcion: 'Da acceso a las personas y revisa los cobros' },
  trabajador: { etiqueta: 'Postventa', descripcion: 'Revisa reclamos, agenda visitas y ve los costos' },
  cliente: { etiqueta: 'Propietario', descripcion: 'Reporta problemas de su casa y sigue sus arriendos' },
  maestro: { etiqueta: 'Maestro', descripcion: 'Ve sus visitas del día y marca el trabajo hecho' },
  arrendatario: { etiqueta: 'Arrendatario', descripcion: 'Paga el arriendo y las cuentas, y avisa fallas' },
};
