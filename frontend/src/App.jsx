import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthProvider.jsx';
import { ROLES } from './config.js';
import Login from './pages/Login.jsx';

import Panel from './pages/postventa/Panel.jsx';
import Bandeja from './pages/postventa/Bandeja.jsx';
import Solicitudes from './pages/postventa/Solicitudes.jsx';
import Viviendas from './pages/postventa/Viviendas.jsx';
import Garantias from './pages/postventa/Garantias.jsx';
import Mantenimiento from './pages/postventa/Mantenimiento.jsx';
import Proveedores from './pages/postventa/Proveedores.jsx';
import ConfigAgente from './pages/postventa/ConfigAgente.jsx';

import MiVivienda from './pages/propietario/MiVivienda.jsx';
import Reportar from './pages/propietario/Reportar.jsx';
import MisSolicitudes from './pages/propietario/MisSolicitudes.jsx';
import Calendario from './pages/propietario/Calendario.jsx';
import Manual from './pages/propietario/Manual.jsx';

import Ordenes from './pages/constructora/Ordenes.jsx';
import Agenda from './pages/constructora/Agenda.jsx';
import Cierre from './pages/constructora/Cierre.jsx';
import Desempeno from './pages/constructora/Desempeno.jsx';

// Menú por rol: ruta, texto y componente
const MENUS = {
  postventa: [
    ['/panel', 'Panel', Panel],
    ['/bandeja', 'Bandeja del agente', Bandeja],
    ['/solicitudes', 'Solicitudes', Solicitudes],
    ['/viviendas', 'Proyectos y viviendas', Viviendas],
    ['/garantias', 'Garantías', Garantias],
    ['/mantenimiento', 'Mantenimiento predictivo', Mantenimiento],
    ['/proveedores', 'Constructora y proveedores', Proveedores],
    ['/config-agente', 'Configuración del agente', ConfigAgente],
  ],
  propietario: [
    ['/mi-vivienda', 'Mi vivienda', MiVivienda],
    ['/reportar', 'Reportar un problema', Reportar],
    ['/mis-solicitudes', 'Mis solicitudes', MisSolicitudes],
    ['/calendario', 'Calendario de mantención', Calendario],
    ['/manual', 'Manual y garantías', Manual],
  ],
  constructora: [
    ['/ordenes', 'Órdenes asignadas', Ordenes],
    ['/agenda', 'Agenda de visitas', Agenda],
    ['/cierre', 'Cierre con evidencia', Cierre],
    ['/desempeno', 'Mi desempeño', Desempeno],
  ],
};

export default function App() {
  const { usuario, cargando, salir, modo } = useAuth();
  if (cargando) return <p className="centrado">Cargando sesión…</p>;
  if (!usuario) return <Login />;

  const rol = ROLES[usuario.rol] || ROLES.propietario;
  const menu = MENUS[rol.menu];

  return (
    <div className="app">
      <aside className="lateral">
        <div className="marca">
          <span className="marca-logo">GV</span>
          <div>
            <strong>Garantía Viva</strong>
            <span className="sutil">Postventa y mantención</span>
          </div>
        </div>
        <nav>
          {menu.map(([ruta, texto]) => (
            <NavLink key={ruta} to={ruta} className={({ isActive }) => (isActive ? 'activo' : '')}>
              {texto}
            </NavLink>
          ))}
        </nav>
        <div className="usuario">
          <strong>{usuario.nombre}</strong>
          <span className="sutil">{rol.etiqueta}{modo === 'mock' ? ' · demo' : ''}</span>
          <button className="boton secundario" onClick={salir}>Salir</button>
        </div>
      </aside>
      <main className="contenido">
        <Routes>
          {menu.map(([ruta, , Componente]) => (
            <Route key={ruta} path={ruta} element={<Componente />} />
          ))}
          <Route path="*" element={<Navigate to={menu[0][0]} replace />} />
        </Routes>
      </main>
    </div>
  );
}
