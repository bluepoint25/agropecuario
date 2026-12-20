// Configuración leída en tiempo de build (Vite reemplaza import.meta.env.*).
const env = import.meta.env;

export const config = {
  apiMode: env.VITE_API_MODE || 'mock', // mock | http
  // mock = selector de rol local; demo = sesión firmada por la API (selector de rol o correo y contraseña)
  authMode: env.VITE_API_MODE === 'http' ? 'demo' : 'mock',
};

// Roles de negocio. La API mapea trabajador y cliente a sus permisos históricos.
export const ROLES = {
  superadmin: { etiqueta: 'Superadmin', descripcion: 'Configura el agente y su prompt' },
  admin: { etiqueta: 'Admin', descripcion: 'Gestiona usuarios y roles' },
  trabajador: { etiqueta: 'Trabajador', descripcion: 'Postventa, órdenes y finanzas' },
  cliente: { etiqueta: 'Cliente', descripcion: 'Propietario: reclamos, agenda y arriendos' },
  maestro: { etiqueta: 'Maestro', descripcion: 'Su agenda de visitas y disponibilidad' },
  arrendatario: { etiqueta: 'Arrendatario', descripcion: 'Paga arriendo y cuentas, reporta fallas' },
};
