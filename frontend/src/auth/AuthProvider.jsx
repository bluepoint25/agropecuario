import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { config } from '../config.js';
import { avisar, setTokenProvider } from '../api/client.js';
import { USUARIOS_DEMO } from '../api/usuarios-demo.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

// Usuarios de demostración para el modo mock (sin contraseñas: no hay login real)
export { USUARIOS_DEMO };

// Solo existe sin API (desarrollo local): en producción cada cuenta tiene su propia contraseña.
const CLAVE_MOCK = 'postllave';
const NOMBRES = { email: 'Correo', clave: 'Contraseña', nombre: 'Nombre', token: 'Enlace de recuperación' };
function exigirMock(datos) {
  const faltan = Object.keys(datos).filter((k) => !String(datos[k] || '').trim());
  if (!faltan.length) return;
  const n = faltan.map((k) => NOMBRES[k] || k);
  const e = new Error(`${n.length > 1 ? 'Faltan por' : 'Falta'} completar: ${n.length > 1 ? `${n.slice(0, -1).join(', ')} y ${n.at(-1)}` : n[0]}`);
  avisar(e.message, faltan);
  throw e;
}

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
      // Sin API: entra cualquier cuenta de demostración (rol@demo.cl) con la clave local de desarrollo
      entrarConClave: async (email, clave) => {
        exigirMock({ email, clave });
        const u = USUARIOS_DEMO.find((x) => `${x.id.replace('u-', '')}@demo.cl` === email.trim().toLowerCase());
        if (!u || clave !== CLAVE_MOCK) {
          const e = new Error('Correo o contraseña incorrectos');
          avisar(e.message);
          throw e;
        }
        sessionStorage.setItem('agro.usuario', JSON.stringify(u));
        setUsuario(u);
      },
      recuperar: async (email) => {
        exigirMock({ email });
        return { mensaje: 'Si el correo está registrado, te enviamos un enlace para crear una contraseña nueva.' };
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
  if (!res.ok) {
    const e = new Error(datos.error || `No se pudo completar (${res.status})`);
    avisar(e.message, datos.campos || []);
    throw e;
  }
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
      recuperar: (email) => postCuenta('recuperar', { email }),
      restablecer: async (token, clave) => {
        const s = await postCuenta('restablecer', { token, clave });
        sessionStorage.setItem(CLAVE_SESION, JSON.stringify(s));
        setSesion(s);
      },
    }),
    [sesion],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function AuthProvider({ children }) {
  return config.authMode === 'demo' ? <DemoAuth>{children}</DemoAuth> : <MockAuth>{children}</MockAuth>;
}
