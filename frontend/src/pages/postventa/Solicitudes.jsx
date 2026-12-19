import { useMemo, useState } from 'react';
import { api } from '../../api/client.js';
import { useCarga } from '../../lib/useCarga.js';
import { Categoria, Estado, Insignia, Pagina, Responsable, fechaCorta, texto } from '../../components/ui.jsx';
import Icono from '../../components/Icono.jsx';
import DetalleReclamo from '../../components/DetalleReclamo.jsx';

const ESTADOS = ['recibida', 'en_analisis', 'pendiente_aprobacion', 'asignada', 'agendada', 'cerrada', 'rechazada'];
const RESPONSABLES = [['constructora', 'Constructora'], ['subcontratista', 'Subcontratista'], ['propietario', 'Propietario'], ['sin', 'Sin asignar']];

// Reclamos: todos los reportes con su ID único, filtros y la evidencia de cada uno.
export default function Solicitudes() {
  const { datos, error, cargando } = useCarga(() => api.solicitudes({}), [], 5000);
  const [filtro, setFiltro] = useState({ q: '', estado: '', proyecto: '', responsable: '' });
  const [abierto, setAbierto] = useState(null);

  const proyectos = useMemo(() => [...new Set((datos || []).map((s) => s.proyectoNombre).filter(Boolean))], [datos]);
  const lista = useMemo(() => (datos || []).filter((s) => {
    const q = filtro.q.trim().toLowerCase();
    const resp = s.responsable ? s.responsable.split(':')[0] : 'sin';
    return (!q || [s.id, s.descripcion, s.viviendaCodigo].some((v) => v?.toLowerCase().includes(q)))
      && (!filtro.estado || s.estado === filtro.estado)
      && (!filtro.proyecto || s.proyectoNombre === filtro.proyecto)
      && (!filtro.responsable || resp === filtro.responsable);
  }), [datos, filtro]);

  const cambiar = (campo) => (e) => setFiltro({ ...filtro, [campo]: e.target.value });
  const hayFiltro = Object.values(filtro).some(Boolean);

  return (
    <Pagina titulo="Reclamos" subtitulo="Todo lo que reportan propietarios y arrendatarios, con su evidencia.">
      <div className="filtros">
        <label className="filtro-buscar">
          <Icono nombre="search" />
          <input value={filtro.q} onChange={cambiar('q')} placeholder="Buscar por ID, vivienda o descripción" aria-label="Buscar reclamos" />
        </label>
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
        {hayFiltro && (
          <button className="boton secundario" onClick={() => setFiltro({ q: '', estado: '', proyecto: '', responsable: '' })}>Limpiar</button>
        )}
      </div>

      <Estado cargando={cargando} error={error} vacio={datos?.length === 0 && 'Sin reclamos.'}>
        <p className="sutil conteo">{lista.length} de {datos?.length} reclamos</p>
        <table className="tabla tabla-clic">
          <thead>
            <tr><th>ID</th><th>Fecha</th><th>Vivienda</th><th>Descripción</th><th>Categoría</th><th>Responsable</th><th>Estado</th><th aria-label="Evidencia" /></tr>
          </thead>
          <tbody>
            {lista.map((s) => (
              <tr key={s.id} onClick={() => setAbierto(s.id)} tabIndex={0}
                  onKeyDown={(e) => e.key === 'Enter' && setAbierto(s.id)} aria-label={`Ver reclamo ${s.id}`}>
                <td className="mono">{s.id}</td>
                <td>{fechaCorta(s.creadaEn)}</td>
                <td>{s.viviendaCodigo}</td>
                <td className="celda-texto">{s.descripcion}</td>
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
