import { useState } from 'react';
import { Navigate, NavLink, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth/AuthProvider.jsx';
import { ROLES } from './config.js';
import Login from './pages/Login.jsx';
import Portada from './pages/Portada.jsx';
import AgentePanel from './components/AgentePanel.jsx';
import { Expediente, Gasto, QuienPaga, ResumenCostos } from './pages/finanzas/Finanzas.jsx';
import Icono from './components/Icono.jsx';

import Panel from './pages/postventa/Panel.jsx';
import Bandeja from './pages/postventa/Bandeja.jsx';
import Solicitudes from './pages/postventa/Solicitudes.jsx';
import MapaIncidencias from './pages/postventa/MapaIncidencias.jsx';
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
import DatosPublicos from './pages/superadmin/DatosPublicos.jsx';

import AgendarVisita from './pages/agenda/AgendarVisita.jsx';
import AgendaMaestros from './pages/agenda/AgendaMaestros.jsx';
import Notificaciones from './pages/agenda/Notificaciones.jsx';
import MisPropiedades from './pages/arriendos/MisPropiedades.jsx';
import MisPagos, { PagoPrueba, ResultadoPago } from './pages/arriendos/MisPagos.jsx';
import Cobranza from './pages/arriendos/Cobranza.jsx';
import MiAgenda from './pages/maestro/MiAgenda.jsx';
import Metricas from './pages/Metricas.jsx';

// Menú por rol: secciones, cada ítem es [ruta, texto, componente]
const TRABAJADOR = [
  ['Principal', [
    ['/panel', 'Inicio', Panel],
    ['/metricas', 'Métricas', Metricas],
    ['/solicitudes', 'Reclamos', Solicitudes],
    ['/mapa', 'Mapa de incidencias', MapaIncidencias],
  ]],
  ['Postventa', [
    ['/bandeja', 'Bandeja del agente', Bandeja],
    ['/viviendas', 'Proyectos y viviendas', Viviendas],
    ['/garantias', 'Garantías', Garantias],
    ['/mantenimiento', 'Mantenimiento predictivo', Mantenimiento],
  ]],
  ['Operación', [
    ['/agenda', 'Agenda de maestros', AgendaMaestros],
    ['/avisos', 'Avisos enviados', Notificaciones],
    ['/ordenes', 'Órdenes', Ordenes],
    ['/ordenes-agendadas', 'Órdenes agendadas', Agenda],
    ['/cierre', 'Cierre con evidencia', Cierre],
    ['/desempeno', 'Desempeño', Desempeno],
    ['/proveedores', 'Constructora y proveedores', Proveedores],
  ]],
  ['Finanzas', [
    ['/cobranza', 'Cobranza de arriendos', Cobranza],
    ['/quien-paga', 'Quién paga', QuienPaga],
    ['/gasto', 'Gasto de la inmobiliaria', Gasto],
    ['/expediente', 'Expediente de pago', Expediente],
    ['/resumen-costos', 'Resumen de costos', ResumenCostos],
  ]],
];

const CLIENTE = [
  ['Principal', [
    ['/inicio', 'Inicio', MisSolicitudes],
    ['/reportar', 'Reportar problema', Reportar],
    ['/agendar', 'Agendar visita', AgendarVisita],
    ['/mis-solicitudes', 'Mis solicitudes', MisSolicitudes],
  ]],
  ['Mis propiedades', [
    ['/propiedades', 'Arriendos y cuentas', MisPropiedades],
    ['/metricas', 'Métricas', Metricas],
  ]],
  ['Mi casa', [
    ['/mi-vivienda', 'Mi vivienda', MiVivienda],
    ['/calendario', 'Calendario', Calendario],
    ['/manual', 'Manual', Manual],
  ]],
];

const ARRENDATARIO = [
  ['Principal', [
    ['/mis-pagos', 'Mis pagos', MisPagos],
    ['/reportar', 'Reportar problema', Reportar],
    ['/agendar', 'Agendar visita', AgendarVisita],
    ['/mis-solicitudes', 'Mis solicitudes', MisSolicitudes],
  ]],
  ['Mi casa', [
    ['/manual', 'Manual', Manual],
  ]],
];

const MAESTRO = [
  ['Principal', [
    ['/mi-agenda', 'Mi agenda', MiAgenda],
  ]],
];

const ADMIN = [
  ['Administración', [
    ['/usuarios', 'Usuarios y roles', Usuarios],
    ['/metricas', 'Métricas', Metricas],
    ['/cobranza', 'Cobranza de arriendos', Cobranza],
    ['/datos-publicos', 'Datos públicos', DatosPublicos],
  ]],
];

const SUPERADMIN = [
  ...TRABAJADOR,
  ['Administración', [
    ['/usuarios', 'Usuarios y roles', Usuarios],
    ['/datos-publicos', 'Datos públicos', DatosPublicos],
    ['/instrucciones', 'Instrucciones del agente', Instrucciones],
    ['/config-agente', 'Configuración del agente', ConfigAgente],
  ]],
];

// Ícono de cada ruta del menú (cf-icons)
const ICONOS = {
  '/panel': 'home', '/inicio': 'home', '/solicitudes': 'list', '/mapa': 'office-branch',
  '/bandeja': 'notifications', '/viviendas': 'office-branch', '/garantias': 'shield', '/mantenimiento': 'chart',
  '/ordenes': 'clipboard', '/agenda': 'calendar', '/cierre': 'ok-sign', '/desempeno': 'bolt',
  '/proveedores': 'teams', '/quien-paga': 'user', '/gasto': 'credit-card', '/expediente': 'file',
  '/resumen-costos': 'chart', '/usuarios': 'user-multi', '/instrucciones': 'speech', '/config-agente': 'gear',
  '/reportar': 'image', '/mis-solicitudes': 'list', '/mi-vivienda': 'home', '/calendario': 'calendar',
  '/manual': 'documentation', '/metricas': 'chart', '/avisos': 'device-mobile', '/ordenes-agendadas': 'clipboard',
  '/cobranza': 'credit-card', '/agendar': 'time', '/propiedades': 'office-branch', '/mis-pagos': 'credit-card',
  '/mi-agenda': 'wrench', '/datos-publicos': 'leaf',
};

const SECCIONES = { superadmin: SUPERADMIN, admin: ADMIN, trabajador: TRABAJADOR, cliente: CLIENTE, arrendatario: ARRENDATARIO, maestro: MAESTRO };

// Rutas fuera del menú (vuelta de la pasarela de pago)
const EXTRA = [['/pago-prueba/:id', PagoPrueba], ['/pagos/resultado', ResultadoPago]];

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
  // Una ruta puede aparecer en dos secciones (superadmin): se registra una vez
  const rutas = secciones.flatMap(([, items]) => items).filter(([r], i, a) => a.findIndex(([x]) => x === r) === i);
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
          {EXTRA.map(([ruta, Componente]) => <Route key={ruta} path={ruta} element={<Componente />} />)}
          <Route path="*" element={<Navigate to={rutas[0][0]} replace />} />
        </Routes>
      </main>

      {agenteAbierto && <AgentePanel usuario={usuario} onCerrar={() => setAgenteAbierto(false)} />}
    </div>
  );
}