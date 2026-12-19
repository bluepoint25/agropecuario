import { useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthProvider.jsx';
import { ROLES } from './config.js';
import Login from './pages/Login.jsx';
import Portada from './pages/Portada.jsx';
import AgentePanel from './components/AgentePanel.jsx';
import Pendiente from './pages/Pendiente.jsx';
import Icono from './components/Icono.jsx';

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

import Usuarios from './pages/admin/Usuarios.jsx';
import Instrucciones from './pages/superadmin/Instrucciones.jsx';

const enDiseno = (titulo, descripcion) => () => <Pendiente titulo={titulo} descripcion={descripcion} />;

// Menú por rol: secciones, cada ítem es [ruta, texto, componente]
const TRABAJADOR = [
  ['Principal', [
    ['/panel', 'Inicio', Panel],
    ['/solicitudes', 'Reclamos', Solicitudes],
  ]],
  ['Postventa', [
    ['/bandeja', 'Bandeja del agente', Bandeja],
    ['/viviendas', 'Proyectos y viviendas', Viviendas],
    ['/garantias', 'Garantías', Garantias],
    ['/mantenimiento', 'Mantenimiento predictivo', Mantenimiento],
  ]],
  ['Operación', [
    ['/ordenes', 'Órdenes', Ordenes],
    ['/agenda', 'Agenda', Agenda],
    ['/cierre', 'Cierre con evidencia', Cierre],
    ['/desempeno', 'Desempeño', Desempeno],
    ['/proveedores', 'Constructora y proveedores', Proveedores],
  ]],
  ['Finanzas', [
    ['/quien-paga', 'Quién paga', enDiseno('Quién paga', 'Responsable de cada reclamo y la regla que lo decidió.')],
    ['/gasto', 'Gasto de la inmobiliaria', enDiseno('Gasto de la inmobiliaria', 'Reclamos que paga la inmobiliaria, por aprobar o aprobados.')],
    ['/expediente', 'Expediente de pago', enDiseno('Expediente de pago', 'Evidencia por reclamo lista para enviar a finanzas.')],
    ['/resumen-costos', 'Resumen de costos', enDiseno('Resumen de costos', 'Totales por período, proyecto y responsable.')],
  ]],
];

const CLIENTE = [
  ['Principal', [
    ['/inicio', 'Inicio', MisSolicitudes],
    ['/reportar', 'Reportar problema', Reportar],
    ['/mis-solicitudes', 'Mis solicitudes', MisSolicitudes],
  ]],
  ['Mi casa', [
    ['/mi-vivienda', 'Mi vivienda', MiVivienda],
    ['/calendario', 'Calendario', Calendario],
    ['/manual', 'Manual', Manual],
  ]],
];

const ADMIN = [
  ['Administración', [
    ['/usuarios', 'Usuarios y roles', Usuarios],
  ]],
];

const SUPERADMIN = [
  ...TRABAJADOR,
  ['Administración', [
    ['/usuarios', 'Usuarios y roles', Usuarios],
    ['/instrucciones', 'Instrucciones del agente', Instrucciones],
    ['/config-agente', 'Configuración del agente', ConfigAgente],
  ]],
];

// Ícono de cada ruta del menú (cf-icons)
const ICONOS = {
  '/panel': 'home', '/inicio': 'home', '/solicitudes': 'list', '/bandeja': 'notifications',
  '/viviendas': 'office-branch', '/garantias': 'shield', '/mantenimiento': 'chart',
  '/ordenes': 'clipboard', '/agenda': 'calendar', '/cierre': 'ok-sign', '/desempeno': 'bolt',
  '/proveedores': 'teams', '/quien-paga': 'user', '/gasto': 'credit-card', '/expediente': 'file',
  '/resumen-costos': 'chart', '/usuarios': 'user-multi', '/instrucciones': 'speech', '/config-agente': 'gear',
  '/reportar': 'image', '/mis-solicitudes': 'list', '/mi-vivienda': 'home', '/calendario': 'calendar',
  '/manual': 'documentation',
};

const SECCIONES = { superadmin: SUPERADMIN, admin: ADMIN, trabajador: TRABAJADOR, cliente: CLIENTE };

export default function App() {
  const { usuario, cargando, salir, modo } = useAuth();
  const [agenteAbierto, setAgenteAbierto] = useState(true);
  const [filtro, setFiltro] = useState('');

  if (cargando) return <p className="centrado">Cargando sesión…</p>;
  if (!usuario) {
    return (
      <Routes>
        <Route path="/entrar" element={<Login />} />
        <Route path="*" element={<Portada />} />
      </Routes>
    );
  }

  const rol = ROLES[usuario.rol] || ROLES.cliente;
  const secciones = SECCIONES[usuario.rol] || CLIENTE;
  const rutas = secciones.flatMap(([, items]) => items);
  const texto = filtro.trim().toLowerCase();

  return (
    <div className={`shell ${agenteAbierto ? '' : 'sin-agente'}`}>
      <header className="barra-superior">
        <div className="marca">Garantía Viva</div>
        <label className="buscador">
          <Icono nombre="search" />
          <input
            type="search"
            placeholder="Buscar en el menú"
            value={filtro}
            onChange={(e) => setFiltro(e.target.value)}
            aria-label="Buscar en el menú"
          />
        </label>
        <div className="barra-acciones">
          {!agenteAbierto && (
            <button className="boton secundario" onClick={() => setAgenteAbierto(true)}>
              Preguntar al agente
            </button>
          )}
          <span className="chip">
            <strong>{usuario.nombre}</strong>
            <span className="sutil">{rol.etiqueta}{modo !== 'cognito' ? ' · demo' : ''}</span>
          </span>
          <button className="boton secundario" onClick={salir}>Salir</button>
        </div>
      </header>

      <aside className="lateral">
        <nav>
          {secciones.map(([titulo, items]) => {
            const visibles = items.filter(([, t]) => t.toLowerCase().includes(texto));
            if (!visibles.length) return null;
            return (
              <div className="seccion" key={titulo}>
                <h4>{titulo}</h4>
                {visibles.map(([ruta, etiqueta]) => (
                  <NavLink key={ruta} to={ruta} className={({ isActive }) => (isActive ? 'activo' : '')}>
                    <Icono nombre={ICONOS[ruta]} />
                    {etiqueta}
                  </NavLink>
                ))}
              </div>
            );
          })}
        </nav>
      </aside>

      <main className="contenido">
        <Routes>
          {rutas.map(([ruta, , Componente]) => (
            <Route key={ruta} path={ruta} element={<Componente />} />
          ))}
          <Route path="*" element={<Navigate to={rutas[0][0]} replace />} />
        </Routes>
      </main>

      {agenteAbierto && <AgentePanel usuario={usuario} onCerrar={() => setAgenteAbierto(false)} />}
    </div>
  );
}
