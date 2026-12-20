import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { config } from '../config.js';
import { setTokenProvider } from '../api/client.js';
import { USUARIOS_DEMO } from '../api/usuarios-demo.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// Usuarios de demostración para el modo mock (sin contraseñas: no hay login real)
export { USUARIOS_DEMO };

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

// Modo demo con API real: la API firma una sesión para el usuario de demostración
// elegido (sin contraseñas). Solo existe mientras DEMO_ABIERTO=true en la API.
const CLAVE_SESION = 'agro.sesion';
const leerSesion = () => JSON.parse(sessionStorage.getItem(CLAVE_SESION) || 'null');

async function postCuenta(path, body) {
  const res = await fetch(`/api/cuentas/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const datos = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(datos.error || `No se pudo ${path === 'entrar' ? 'entrar' : 'crear la cuenta'} (${res.status})`);
  return datos;
}

async function postDemo(path, body) {
  const res = await fetch(`/api/demo/${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  if (!res.ok) throw new Error(`No se pudo ${path === 'sesion' ? 'iniciar la sesión' : 'reiniciar los datos'} (${res.status})`);
  return res.json();
}

function DemoAuth({ children }) {
  const [sesion, setSesion] = useState(leerSesion);
  // Se fija al renderizar para que las primeras cargas de las páginas ya lleven el token
  setTokenProvider(() => leerSesion()?.token || null);

  const value = useMemo(
    () => ({
      modo: 'demo',
      usuario: sesion?.usuario || null,
      entrar: async (u) => {
        const s = await postDemo('sesion', { usuarioId: u.id });
        sessionStorage.setItem(CLAVE_SESION, JSON.stringify(s));
        setSesion(s);
      },
      // Login real con correo y contraseña (la API verifica el hash bcrypt)
      entrarConClave: async (email, clave) => {
        const s = await postCuenta('entrar', { email, clave });
        sessionStorage.setItem(CLAVE_SESION, JSON.stringify(s));
        setSesion(s);
      },
      registrar: async (datos) => {
        const s = await postCuenta('registro', datos);
        sessionStorage.setItem(CLAVE_SESION, JSON.stringify(s));
        setSesion(s);
      },
      salir: () => {
        sessionStorage.removeItem(CLAVE_SESION);
        setSesion(null);
      },
      reiniciar: () => postDemo('reiniciar'),
    }),
    [sesion],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }) {
  return config.authMode === 'demo' ? <DemoAuth>{children}</DemoAuth> : <MockAuth>{children}</MockAuth>;
}
