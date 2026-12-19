import { useMemo, useState } from 'react';
import { api } from '../../api/client.js';
import { useCarga } from '../../lib/useCarga.js';
import {
  Categoria, Criticidad, ETIQUETA_CRITICIDAD, ETIQUETA_PRIORIDAD,
  Estado, Insignia, ORDEN_CRITICIDAD, ORDEN_PRIORIDAD, Pagina, Prioridad,
  Responsable, fechaCorta, texto,
} from '../../components/ui.jsx';
import Icono from '../../components/Icono.jsx';
import DetalleReclamo from '../../components/DetalleReclamo.jsx';

const ESTADOS = ['recibida', 'en_analisis', 'pendiente_aprobacion', 'asignada', 'agendada', 'cerrada', 'rechazada'];
const RESPONSABLES = [['constructora', 'Constructora'], ['subcontratista', 'Subcontratista'], ['propietario', 'Propietario'], ['sin', 'Sin asignar']];
const CRITICIDADES = ['urgente', 'moderada', 'leve'];
const PRIORIDADES = ['alta', 'media', 'baja'];
const FILTRO_INICIAL = { q: '', estado: '', criticidad: '', prioridad: '', proyecto: '', responsable: '', ordenar: 'prioridad' };

export default function Solicitudes() {
  const { datos, error, cargando } = useCarga(() => api.solicitudes({}), [], 5000);
  const [filtro, setFiltro] = useState(FILTRO_INICIAL);
  const [abierto, setAbierto] = useState(null);

  const proyectos = useMemo(() => [...new Set((datos || []).map((s) => s.proyectoNombre).filter(Boolean))], [datos]);

  const conteos = useMemo(() => {
    const c = { urgente: 0, moderada: 0, leve: 0 };
    (datos || []).forEach((s) => {
      if (s.criticidad && c[s.criticidad] !== undefined) c[s.criticidad] += 1;
    });
    return c;
  }, [datos]);

  const lista = useMemo(() => {
    const filtrada = (datos || []).filter((s) => {
      const q = filtro.q.trim().toLowerCase();
      const resp = s.responsable ? s.responsable.split(':')[0] : 'sin';
      return (!q || [s.id, s.descripcion, s.viviendaCodigo].some((v) => v?.toLowerCase().includes(q)))
        && (!filtro.estado || s.estado === filtro.estado)
        && (!filtro.criticidad || s.criticidad === filtro.criticidad)
        && (!filtro.prioridad || s.prioridad === filtro.prioridad)
        && (!filtro.proyecto || s.proyectoNombre === filtro.proyecto)
        && (!filtro.responsable || resp === filtro.responsable);
    });
    return [...filtrada].sort((a, b) => {
      if (filtro.ordenar === 'prioridad') {
        const dc = (ORDEN_CRITICIDAD[a.criticidad] ?? 3) - (ORDEN_CRITICIDAD[b.criticidad] ?? 3);
        if (dc !== 0) return dc;
        const dp = (ORDEN_PRIORIDAD[a.prioridad] ?? 3) - (ORDEN_PRIORIDAD[b.prioridad] ?? 3);
        if (dp !== 0) return dp;
      }
      return new Date(b.creadaEn) - new Date(a.creadaEn);
    });
  }, [datos, filtro]);

  const cambiar = (campo) => (e) => setFiltro({ ...filtro, [campo]: e.target.value });
  const alternarCriticidad = (valor) => setFiltro((f) => ({ ...f, criticidad: f.criticidad === valor ? '' : valor }));
  const hayFiltro = Object.entries(filtro).some(([k, v]) => (k === 'ordenar' ? v !== 'prioridad' : Boolean(v)));

  return (
    <Pagina titulo="Reclamos" subtitulo="Todo lo que reportan propietarios y arrendatarios, clasificado por criticidad y prioridad.">
      {datos?.length > 0 && (
        <div className="resumen-semaforo" role="group" aria-label="Filtrar rápido por criticidad">
          {CRITICIDADES.map((c) => (
            <button
              key={c}
              type="button"
              className={`chip-semaforo crit-${c} ${filtro.criticidad === c ? 'activo' : ''}`}
              onClick={() => alternarCriticidad(c)}
            >
              <span className="criticidad-dot" aria-hidden="true" />
              {ETIQUETA_CRITICIDAD[c]}: {conteos[c]}
            </button>
          ))}
        </div>
      )}

      <div className="filtros">
        <label className="filtro-buscar">
          <Icono nombre="search" />
          <input value={filtro.q} onChange={cambiar('q')} placeholder="Buscar por ID, vivienda o descripción" aria-label="Buscar reclamos" />
        </label>
        <select value={filtro.criticidad} onChange={cambiar('criticidad')} aria-label="Criticidad">
          <option value="">Todas las criticidades</option>
          {CRITICIDADES.map((c) => <option key={c} value={c}>{ETIQUETA_CRITICIDAD[c]}</option>)}
        </select>
        <select value={filtro.prioridad} onChange={cambiar('prioridad')} aria-label="Prioridad">
          <option value="">Todas las prioridades</option>
          {PRIORIDADES.map((p) => <option key={p} value={p}>{ETIQUETA_PRIORIDAD[p]}</option>)}
        </select>
        <select value={filtro.estado} onChange={cambiar('estado')} aria-label="Estado">
          <option value="">Todos los estados</option>
          {ESTADOS.map((e) => <option key={e} value={e}>{texto(e)}</option>)}
        </select>
        <select value={filtro.proyecto} onChange={cambiar('proyecto')} aria-label="Proyecto">
          <option value="">Todos los proyectos</option>
          {proyectos.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
        <select value={filtro.responsable} onChange={cambiar('responsable')} aria-label="Responsable">
          <option value="">Todos los responsables</option>
          {RESPONSABLES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
        <select value={filtro.ordenar} onChange={cambiar('ordenar')} aria-label="Ordenar por">
          <option value="prioridad">Orden: criticidad y prioridad</option>
          <option value="recientes">Orden: más recientes</option>
        </select>
        {hayFiltro && (
          <button className="boton secundario" onClick={() => setFiltro(FILTRO_INICIAL)}>Limpiar</button>
        )}
      </div>

      <Estado cargando={cargando} error={error} vacio={datos?.length === 0 && 'Sin reclamos.'}>
        <p className="sutil conteo">{lista.length} de {datos?.length} reclamos</p>
        <table className="tabla tabla-clic">
          <thead>
            <tr><th>ID</th><th>Fecha</th><th>Vivienda</th><th>Descripción</th><th>Criticidad</th><th>Prioridad</th><th>Categoría</th><th>Responsable</th><th>Estado</th><th aria-label="Evidencia" /></tr>
          </thead>
          <tbody>
            {lista.map((s) => (
              <tr
                key={s.id}
                className={s.criticidad ? `fila-${s.criticidad}` : ''}
                onClick={() => setAbierto(s.id)}
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && setAbierto(s.id)}
                aria-label={`Ver reclamo ${s.id}`}
              >
                <td className="mono">{s.id}</td>
                <td>{fechaCorta(s.creadaEn)}</td>
                <td>{s.viviendaCodigo}</td>
                <td className="celda-texto">{s.descripcion}</td>
                <td><Criticidad valor={s.criticidad} /></td>
                <td><Prioridad valor={s.prioridad} /></td>
                <td>{s.categoria ? <Categoria valor={s.categoria} /> : <span className="sutil">—</span>}</td>
                <td><Responsable valor={s.responsable} /></td>
                <td><Insignia valor={s.estado} /></td>
                <td>{s.fotoKey && <span title="Tiene foto"><Icono nombre="image" /></span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {lista.length === 0 && <p className="sutil">Ningún reclamo coincide con los filtros.</p>}
      </Estado>

      {abierto && <DetalleReclamo id={abierto} onCerrar={() => setAbierto(null)} />}
    </Pagina>
  );
}