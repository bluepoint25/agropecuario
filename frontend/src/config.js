// Configuración leída en tiempo de build (Vite reemplaza import.meta.env.*).
const env = import.meta.env;

export const config = {
  apiMode: env.VITE_API_MODE || 'mock', // mock | http
  // mock = selector de rol local; demo = selector de rol con sesión firmada por la API; cognito = login real
  authMode: env.VITE_AUTH_MODE || (env.VITE_API_MODE === 'http' ? 'demo' : 'mock'),
  cognito: {
    region: env.VITE_COGNITO_REGION || 'us-east-1',
    userPoolId: env.VITE_COGNITO_USER_POOL_ID || '',
    clientId: env.VITE_COGNITO_CLIENT_ID || '',
    domain: env.VITE_COGNITO_DOMAIN || '',
  },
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
