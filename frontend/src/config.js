// Configuración leída en tiempo de build (Vite reemplaza import.meta.env.*).
const env = import.meta.env;

export const config = {
  apiMode: env.VITE_API_MODE || 'mock', // mock | http
  authMode: env.VITE_AUTH_MODE || 'mock', // mock | cognito
  cognito: {
    region: env.VITE_COGNITO_REGION || 'us-east-1',
    userPoolId: env.VITE_COGNITO_USER_POOL_ID || '',
    clientId: env.VITE_COGNITO_CLIENT_ID || '',
    domain: env.VITE_COGNITO_DOMAIN || '',
  },
};

// Grupos de Cognito -> menú que ve cada persona
export const ROLES = {
  inmobiliaria: { menu: 'postventa', etiqueta: 'Postventa (inmobiliaria)' },
  constructora: { menu: 'constructora', etiqueta: 'Constructora' },
  proveedor: { menu: 'constructora', etiqueta: 'Subcontratista' },
  propietario: { menu: 'propietario', etiqueta: 'Propietario' },
};
