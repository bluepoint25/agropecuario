import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AuthProvider as OidcProvider, useAuth as useOidc } from 'react-oidc-context';
import { WebStorageStateStore } from 'oidc-client-ts';
import { config, ROLES } from '../config.js';
import { setTokenProvider } from '../api/client.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// Usuarios de demostración para el modo mock (sin contraseñas: no hay login real)
export const USUARIOS_DEMO = [
  { id: 'u-postventa', nombre: 'Carla Rojas', rol: 'inmobiliaria', empresaId: 'inm-1' },
  { id: 'u-constructora', nombre: 'Constructora Andes', rol: 'constructora', empresaId: 'prov-1' },
  { id: 'u-prov-gasfiter', nombre: 'Gasfitería Sur', rol: 'proveedor', empresaId: 'prov-2' },
  { id: 'u-propietario', nombre: 'Matías Fuentes', rol: 'propietario', viviendaId: 'viv-504' },
];

function MockAuth({ children }) {
  const [usuario, setUsuario] = useState(() => {
    const guardado = sessionStorage.getItem('agro.usuario');
    return guardado ? JSON.parse(guardado) : null;
  });

  useEffect(() => {
    setTokenProvider(() => null);
  }, []);

  const value = useMemo(
    () => ({
      modo: 'mock',
      usuario,
      cargando: false,
      entrar: (u) => {
        sessionStorage.setItem('agro.usuario', JSON.stringify(u));
        setUsuario(u);
      },
      salir: () => {
        sessionStorage.removeItem('agro.usuario');
        setUsuario(null);
      },
    }),
    [usuario],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function perfilDesdeToken(profile) {
  const grupos = profile['cognito:groups'] || [];
  const rol = grupos.find((g) => ROLES[g]) || 'propietario';
  return {
    id: profile.sub,
    nombre: profile.name || profile.email,
    email: profile.email,
    rol,
    empresaId: profile['custom:empresa_id'] || null,
    viviendaId: profile['custom:vivienda_id'] || null,
  };
}

function CognitoBridge({ children }) {
  const oidc = useOidc();

  useEffect(() => {
    // La API valida el access token de Cognito
    setTokenProvider(() => oidc.user?.access_token || null);
  }, [oidc.user]);

  const value = useMemo(
    () => ({
      modo: 'cognito',
      usuario: oidc.user ? perfilDesdeToken(oidc.user.profile) : null,
      cargando: oidc.isLoading,
      error: oidc.error,
      entrar: () => oidc.signinRedirect(),
      salir: () => {
        const { clientId, domain } = config.cognito;
        oidc.removeUser();
        // Cognito cierra su sesión en /logout
        window.location.href = `${domain}/logout?client_id=${clientId}&logout_uri=${encodeURIComponent(window.location.origin)}`;
      },
    }),
    [oidc.user, oidc.isLoading, oidc.error],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }) {
  if (config.authMode !== 'cognito') return <MockAuth>{children}</MockAuth>;

  const { region, userPoolId, clientId } = config.cognito;
  const oidcConfig = {
    authority: `https://cognito-idp.${region}.amazonaws.com/${userPoolId}`,
    client_id: clientId,
    redirect_uri: `${window.location.origin}/`,
    response_type: 'code', // Authorization Code + PKCE, sin secreto de cliente
    scope: 'openid email profile',
    userStore: new WebStorageStateStore({ store: window.sessionStorage }),
    onSigninCallback: () => window.history.replaceState({}, document.title, window.location.pathname),
  };
  return (
    <OidcProvider {...oidcConfig}>
      <CognitoBridge>{children}</CognitoBridge>
    </OidcProvider>
  );
}
