import { useMemo, useState } from 'react';
import { api } from '../../api/client.js';
import { useCarga } from '../../lib/useCarga.js';
import { ETIQUETA_CATEGORIA } from '../../lib/garantia.js';
import { garantiaDe } from '../../lib/formato.js';
import {
  Categoria, Confianza, Criticidad, ETIQUETA_CRITICIDAD, ETIQUETA_PRIORIDAD,
  Estado, GuiaManual, Insignia, ORDEN_CRITICIDAD, ORDEN_PRIORIDAD, Pagina,
  Prioridad, Responsable, fechaCorta,
} from '../../components/ui.jsx';

const FILTROS = [
  ['pendiente', 'Pendientes'],
  ['automatica', 'Automáticas'],
  ['', 'Todas'],
];

export default function Bandeja() {
  const [filtro, setFiltro] = useState('pendiente');
  const [criticidad, setCriticidad] = useState('');
  const [prioridad, setPrioridad] = useState('');
  const { datos, error, cargando, recargar } = useCarga(
    () => api.decisiones({ estado: filtro, criticidad, prioridad }),
    [filtro, criticidad, prioridad],
    4000,
  );

  const ordenadas = useMemo(() => [...(datos || [])].sort((a, b) => (
    (ORDEN_CRITICIDAD[a.criticidad] ?? 3) - (ORDEN_CRITICIDAD[b.criticidad] ?? 3)
    || (ORDEN_PRIORIDAD[a.prioridad] ?? 3) - (ORDEN_PRIORIDAD[b.prioridad] ?? 3)
  )), [datos]);

  return (
    <Pagina
      titulo="Por revisar"
      subtitulo="Cada caso trae qué tan grave es, por qué el asistente lo decidió así y la parte del manual que lo respalda. Aprueba, corrige o rechaza."
      acciones={FILTROS.map(([v, t]) => (
        <button key={t} className={`boton ${filtro === v ? '' : 'secundario'}`} onClick={() => setFiltro(v)}>
          {t}
        </button>
      ))}
    >
      <div className="filtros">
        <select value={criticidad} onChange={(e) => setCriticidad(e.target.value)} aria-label="Filtrar por criticidad">
          <option value="">Todas las criticidades</option>
          {Object.entries(ETIQUETA_CRITICIDAD).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
        <select value={prioridad} onChange={(e) => setPrioridad(e.target.value)} aria-label="Filtrar por prioridad">
          <option value="">Todas las prioridades</option>
          {Object.entries(ETIQUETA_PRIORIDAD).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
        {(criticidad || prioridad) && (
          <button className="boton secundario" onClick={() => { setCriticidad(''); setPrioridad(''); }}>Limpiar</button>
        )}
      </div>

      <Estado cargando={cargando} error={error} vacio={ordenadas.length === 0 && 'No hay decisiones en esta vista.'}>
        <div className="pila">
          {ordenadas.map((d) => <TarjetaDecision key={d.id} d={d} alCambiar={recargar} />)}
        </div>
      </Estado>
    </Pagina>
  );
}

function TarjetaDecision({ d, alCambiar }) {
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [form, setForm] = useState({ categoria: d.categoria, cubierta: d.cubierta, responsable: d.responsable, motivo: '' });

  const ejecutar = async (fn) => {
    setOcupado(true);
    try {
      await fn();
      await alCambiar();
    } finally {
      setOcupado(false);
    }
  };

  return (
    <article className={`tarjeta decision ${d.criticidad ? `fila-${d.criticidad}` : ''}`}>
      <header>
        <div>
          <strong>{d.viviendaCodigo}</strong> <Insignia valor={d.estado} />
          <Criticidad valor={d.criticidad} /> <Prioridad valor={d.prioridad} />
          <p>{d.descripcionSolicitud}</p>
        </div>
        <Confianza valor={d.confianza} />
      </header>

      <dl className="datos">
        <dt>Categoría</dt><dd><Categoria valor={d.categoria} /></dd>
        <dt>Garantía</dt>
        <dd>{garantiaDe(d.categoria, d.cubierta)}{d.venceGarantia && ` · vence ${fechaCorta(d.venceGarantia)}`}</dd>
        <dt>¿Va un maestro?</dt>
        <dd>{d.requiereVisita === false ? 'No: el asistente le explicó al propietario qué hacer (visita ahorrada)' : 'Sí, postventa agenda la visita'}</dd>
        <dt>Responsable</dt><dd><Responsable valor={d.responsable} /></dd>
        <dt>Visita propuesta</dt><dd>{fechaCorta(d.fechaPropuesta)}</dd>
      </dl>

      <p className="motivo">{d.motivo}</p>
      <GuiaManual guia={d.guiaManual} criticidad={d.criticidad} titulo="Respuesta que recibe el propietario" />
      {d.cita && (
        <blockquote>
          “{d.cita.texto}” <span className="sutil">— {d.cita.documento}, pág. {d.cita.pagina}</span>
        </blockquote>
      )}
      {d.motivosAprobacion?.length > 0 && (
        <p className="aviso-aprobacion">Requiere aprobación: {d.motivosAprobacion.join(' · ')}</p>
      )}
      <p className="sutil">Modelo: {d.modelo}</p>

      {d.estado === 'pendiente' && !corrigiendo && (
        <div className="acciones">
          <button className="boton" disabled={ocupado} onClick={() => ejecutar(() => api.aprobar(d.id))}>Aprobar</button>
          <button className="boton secundario" disabled={ocupado} onClick={() => setCorrigiendo(true)}>Corregir</button>
          <button className="boton peligro" disabled={ocupado} onClick={() => ejecutar(() => api.rechazar(d.id, 'Revisión manual'))}>
            Descartar
          </button>
        </div>
      )}

      {corrigiendo && (
        <form noValidate
          className="formulario"
          onSubmit={(e) => {
            e.preventDefault();
            ejecutar(() => api.corregir(d.id, form));
          }}
        >
          <label>
            Categoría
            <select value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })}>
              {Object.entries(ETIQUETA_CATEGORIA).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          </label>
          <label className="en-linea">
            <input type="checkbox" checked={form.cubierta} onChange={(e) => setForm({ ...form, cubierta: e.target.checked })} />
            Cubierta por garantía
          </label>
          <label>
            Responsable
            <input value={form.responsable} onChange={(e) => setForm({ ...form, responsable: e.target.value })} />
          </label>
          <label>
            Motivo de la corrección (el asistente lo usará como ejemplo)
            <textarea required value={form.motivo} onChange={(e) => setForm({ ...form, motivo: e.target.value })} />
          </label>
          <div className="acciones">
            <button className="boton" disabled={ocupado}>Guardar corrección</button>
            <button type="button" className="boton secundario" onClick={() => setCorrigiendo(false)}>Cancelar</button>
          </div>
        </form>
      )}
    </article>
  );
}
