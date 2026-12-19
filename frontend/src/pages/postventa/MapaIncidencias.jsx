import { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../../api/client.js';
import { useCarga } from '../../lib/useCarga.js';
import {
  Categoria, Criticidad, ETIQUETA_CRITICIDAD, Estado, GuiaManual, Insignia,
  ORDEN_CRITICIDAD, ORDEN_PRIORIDAD, Pagina, Prioridad, Responsable, fechaCorta,
} from '../../components/ui.jsx';
import DetalleReclamo from '../../components/DetalleReclamo.jsx';
import './mapa.css';

const PISOS = [7, 6, 5, 4, 3, 2, 1];
const CARAS_TORRE = [
  { key: 'frente', clase: 'mapa-cara-frente', sufijos: ['01', '02'], yaw: -16 },
  { key: 'der', clase: 'mapa-cara-der', sufijos: ['03', '04'], yaw: -74 },
  { key: 'atras', clase: 'mapa-cara-atras', sufijos: ['05', '06'], yaw: -164 },
  { key: 'izq', clase: 'mapa-cara-izq', sufijos: ['07', '08'], yaw: 74 },
];
const PAREDES_CASA = [
  { key: 'frente', clase: 'clara', transform: 'translateZ(29px)' },
  { key: 'atras', clase: 'oscura', transform: 'rotateY(180deg) translateZ(29px)' },
  { key: 'der', clase: 'oscura', transform: 'rotateY(90deg) translateZ(29px)' },
  { key: 'izq', clase: 'clara', transform: 'rotateY(-90deg) translateZ(29px)' },
];
const CASAS = Array.from({ length: 12 }, (_, i) => i + 1);
const CRITICIDADES = ['urgente', 'moderada', 'leve'];

function clasificarProyecto(s) {
  const cod = s.viviendaCodigo || '';
  const proy = s.proyectoNombre || '';
  if (/torre\s*a/i.test(cod) || /aromos/i.test(proy)) return 'aromos';
  if (/casa\s*\d+/i.test(cod) || /quillay/i.test(proy)) return 'quillay';
  return 'aromos';
}

function claveUnidad(s) {
  const cod = s.viviendaCodigo || '';
  if (clasificarProyecto(s) === 'quillay') {
    const m = cod.match(/casa\s*(\d+)/i);
    return m ? `casa-${Number(m[1])}` : cod;
  }
  const m = cod.match(/(\d{3,4})/);
  return m ? `depto-${m[1]}` : cod;
}

function ordenarPorUrgencia(lista) {
  return [...lista].sort((a, b) => (
    (ORDEN_CRITICIDAD[a.criticidad] ?? 3) - (ORDEN_CRITICIDAD[b.criticidad] ?? 3)
    || (ORDEN_PRIORIDAD[a.prioridad] ?? 3) - (ORDEN_PRIORIDAD[b.prioridad] ?? 3)
    || new Date(b.creadaEn) - new Date(a.creadaEn)
  ));
}

function peorCriticidad(lista) {
  if (!lista || lista.length === 0) return null;
  return ordenarPorUrgencia(lista)[0].criticidad || 'sin';
}

function rotacionPorDefecto(proyecto) {
  return proyecto === 'quillay' ? { rx: -38, ry: -26, zoom: 1 } : { rx: -18, ry: -34, zoom: 0.94 };
}

export default function MapaIncidencias() {
  const { datos, error, cargando } = useCarga(() => api.solicitudes({}), [], 5000);
  const [proyecto, setProyecto] = useState('aromos');
  const [filtroCrit, setFiltroCrit] = useState('');
  const [incluirCerradas, setIncluirCerradas] = useState(false);
  const [camara, setCamara] = useState(() => rotacionPorDefecto('aromos'));
  const [transicionSuave, setTransicionSuave] = useState(false);
  const [autoRotar, setAutoRotar] = useState(false);
  const [unidadActiva, setUnidadActiva] = useState(null);
  const [incidenteId, setIncidenteId] = useState(null);
  const [detalleId, setDetalleId] = useState(null);

  const arrastreRef = useRef({
    activo: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    x: 0,
    y: 0,
    movido: false,
    captured: false,
    visor: null,
  });

  const solicitudesFiltradas = useMemo(() => (datos || []).filter((s) => (
    (incluirCerradas || !['cerrada', 'rechazada'].includes(s.estado))
    && (!filtroCrit || s.criticidad === filtroCrit)
  )), [datos, incluirCerradas, filtroCrit]);

  const delProyecto = useMemo(() => ordenarPorUrgencia(
    solicitudesFiltradas.filter((s) => clasificarProyecto(s) === proyecto),
  ), [solicitudesFiltradas, proyecto]);

  const porUnidad = useMemo(() => {
    const mapa = {};
    delProyecto.forEach((s) => {
      const k = claveUnidad(s);
      if (!mapa[k]) mapa[k] = [];
      mapa[k].push(s);
    });
    return mapa;
  }, [delProyecto]);

  const conteos = useMemo(() => {
    const res = { aromos: 0, quillay: 0, urgente: 0, moderada: 0, leve: 0 };
    (datos || []).forEach((s) => {
      if (!incluirCerradas && ['cerrada', 'rechazada'].includes(s.estado)) return;
      const p = clasificarProyecto(s);
      res[p] += 1;
      if (p === proyecto && s.criticidad && res[s.criticidad] !== undefined) res[s.criticidad] += 1;
    });
    return res;
  }, [datos, incluirCerradas, proyecto]);

  const incidentesUnidad = useMemo(
    () => (unidadActiva ? (porUnidad[unidadActiva.key] || []) : []),
    [unidadActiva, porUnidad],
  );

  const incidenteActivo = useMemo(
    () => incidentesUnidad.find((s) => s.id === incidenteId) || incidentesUnidad[0] || null,
    [incidentesUnidad, incidenteId],
  );

  const critPopover = incidenteActivo ? (incidenteActivo.criticidad || 'sin') : '';

  // Escape cierra la tarjeta flotante si no está abierto el expediente completo
  useEffect(() => {
    if (!unidadActiva || detalleId) return undefined;
    const alTeclar = (e) => {
      if (e.key === 'Escape') setUnidadActiva(null);
    };
    window.addEventListener('keydown', alTeclar);
    return () => window.removeEventListener('keydown', alTeclar);
  }, [unidadActiva, detalleId]);

  // Rotación automática opcional
  useEffect(() => {
    if (!autoRotar) return undefined;
    let raf = 0;
    let ultimo = performance.now();
    const paso = (ahora) => {
      const dt = (ahora - ultimo) / 1000;
      ultimo = ahora;
      setCamara((c) => ({ ...c, ry: c.ry + dt * 16 }));
      raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [autoRotar]);

  const cambiarProyecto = (nuevo) => {
    setProyecto(nuevo);
    setUnidadActiva(null);
    setIncidenteId(null);
    setAutoRotar(false);
    setTransicionSuave(true);
    setCamara(rotacionPorDefecto(nuevo));
  };

  const moverVista = (rx, ry, zoom = camara.zoom) => {
    setAutoRotar(false);
    setTransicionSuave(true);
    setCamara({ rx, ry, zoom });
  };

  const abrirUnidad = (key, titulo, lista = []) => {
    if (arrastreRef.current.movido) return;
    setUnidadActiva({ key, titulo });
    setIncidenteId(lista[0]?.id || null);
  };

  const enfocarDesdeLista = (s) => {
    const key = claveUnidad(s);
    setUnidadActiva({ key, titulo: s.viviendaCodigo });
    setIncidenteId(s.id);
    setAutoRotar(false);
    setTransicionSuave(true);
    if (clasificarProyecto(s) === 'aromos') {
      const m = key.match(/depto-(\d{3,4})/);
      const suf = m ? m[1].slice(-2) : '02';
      const cara = CARAS_TORRE.find((c) => c.sufijos.includes(suf)) || CARAS_TORRE[0];
      setCamara((c) => ({ ...c, rx: -16, ry: cara.yaw }));
    } else {
      setCamara((c) => ({ ...c, rx: -38, ry: -26 }));
    }
  };

  const onPointerDown = (e) => {
    if (e.button !== undefined && e.button !== 0) return;
    if (e.target.closest('.mapa-popover, .mapa-leyenda')) return;
    setAutoRotar(false);
    setTransicionSuave(false);
    arrastreRef.current = {
      activo: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      movido: false,
      captured: false,
      visor: e.currentTarget,
    };
  };

  const onPointerMove = (e) => {
    const st = arrastreRef.current;
    if (!st.activo || e.pointerId !== st.pointerId) return;
    const totalDist = Math.abs(e.clientX - st.startX) + Math.abs(e.clientY - st.startY);
    if (!st.movido && totalDist >= 6) {
      st.movido = true;
      if (!st.captured && st.visor?.setPointerCapture) {
        try {
          st.visor.setPointerCapture(e.pointerId);
          st.captured = true;
        } catch {
          // Si el navegador omite la captura en un toque rápido, seguimos rotando normal
        }
      }
    }
    if (!st.movido) return;
    const dx = e.clientX - st.x;
    const dy = e.clientY - st.y;
    st.x = e.clientX;
    st.y = e.clientY;
    setCamara((c) => ({
      ...c,
      ry: c.ry + dx * 0.45,
      rx: Math.max(-75, Math.min(8, c.rx - dy * 0.35)),
    }));
  };

  const onPointerUp = (e) => {
    const st = arrastreRef.current;
    if (!st.activo) return;
    if (st.captured && st.visor?.hasPointerCapture?.(e.pointerId)) {
      st.visor.releasePointerCapture(e.pointerId);
    }
    const seMovio = st.movido;
    st.activo = false;
    st.captured = false;
    if (seMovio) {
      setTimeout(() => { arrastreRef.current.movido = false; }, 0);
    }
  };

  const onWheel = (e) => {
    if (e.target.closest('.mapa-popover')) return;
    e.preventDefault();
    setTransicionSuave(false);
    setCamara((c) => ({ ...c, zoom: Math.max(0.65, Math.min(1.45, Number((c.zoom - e.deltaY * 0.0008).toFixed(3)))) }));
  };

  const onClickFondo = (e) => {
    if (arrastreRef.current.movido) return;
    if (e.target.closest('button, .mapa-popover, .mapa-leyenda')) return;
    setUnidadActiva(null);
  };

  return (
    <Pagina
      titulo="Mapa de incidencias"
      subtitulo="Presiona cualquier unidad o casa del modelo 3D para ver sus incidentes directamente sobre el mapa."
    >
      <div className="mapa-barra">
        <div className="mapa-tabs">
          <button
            type="button"
            className={`boton ${proyecto === 'aromos' ? '' : 'secundario'}`}
            onClick={() => cambiarProyecto('aromos')}
          >
            Edificio Los Aromos ({conteos.aromos})
          </button>
          <button
            type="button"
            className={`boton ${proyecto === 'quillay' ? '' : 'secundario'}`}
            onClick={() => cambiarProyecto('quillay')}
          >
            Condominio El Quillay ({conteos.quillay})
          </button>
        </div>

        <div className="mapa-controles">
          <select value={filtroCrit} onChange={(e) => setFiltroCrit(e.target.value)} aria-label="Filtrar por criticidad">
            <option value="">Todas las criticidades</option>
            {CRITICIDADES.map((c) => <option key={c} value={c}>{ETIQUETA_CRITICIDAD[c]}</option>)}
          </select>
          <button
            type="button"
            className={`boton ${autoRotar ? '' : 'secundario'}`}
            onClick={() => { setTransicionSuave(false); setAutoRotar((v) => !v); }}
          >
            {autoRotar ? 'Pausar giro' : 'Auto-rotar'}
          </button>
          <button
            type="button"
            className="boton secundario"
            onClick={() => setCamara((c) => ({ ...c, zoom: Math.min(1.45, Number((c.zoom + 0.12).toFixed(2))) }))}
            aria-label="Acercar"
          >
            +
          </button>
          <button
            type="button"
            className="boton secundario"
            onClick={() => setCamara((c) => ({ ...c, zoom: Math.max(0.65, Number((c.zoom - 0.12).toFixed(2))) }))}
            aria-label="Alejar"
          >
            −
          </button>
          <button
            type="button"
            className="boton secundario"
            onClick={() => {
              const d = rotacionPorDefecto(proyecto);
              moverVista(d.rx, d.ry, d.zoom);
            }}
          >
            Centrar
          </button>
        </div>
      </div>

      <Estado cargando={cargando} error={error}>
        <div
          className={`mapa-visor ${unidadActiva ? 'con-popover' : ''}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
          onWheel={onWheel}
          onClick={onClickFondo}
        >
          <div className="mapa-leyenda" role="group" aria-label="Filtrar rápido por criticidad">
            {CRITICIDADES.map((c) => (
              <button
                key={c}
                type="button"
                className={`mapa-chip-leyenda ${filtroCrit === c ? 'activo' : ''}`}
                onClick={() => setFiltroCrit((actual) => (actual === c ? '' : c))}
              >
                <i className={`mapa-punto ${c}`} />
                {ETIQUETA_CRITICIDAD[c]}: {conteos[c]}
              </button>
            ))}
          </div>

          <div className="mapa-escena">
            <div
              className={`mapa-pivote ${transicionSuave ? 'suave' : ''}`}
              style={{ transform: `scale(${camara.zoom}) rotateX(${camara.rx}deg) rotateY(${camara.ry}deg)` }}
            >
              {proyecto === 'aromos' ? (
                <>
                  <div className="mapa-base" />
                  {[1, 2, 3, 4, 5, 6].map((p) => (
                    <div key={p} className="mapa-losa" style={{ transform: `translateY(${182 - p * 52}px) rotateX(90deg)` }} />
                  ))}
                  {CARAS_TORRE.map((cara) => (
                    <div key={cara.key} className={`mapa-cara ${cara.clase}`}>
                      {PISOS.map((piso) => (
                        <div key={piso} className="mapa-piso">
                          {cara.sufijos.map((suf) => {
                            const codigo = `${piso}${suf}`;
                            const key = `depto-${codigo}`;
                            const lista = porUnidad[key] || [];
                            const crit = peorCriticidad(lista);
                            const esSel = Boolean(unidadActiva && unidadActiva.key === key);
                            const atenuada = Boolean(filtroCrit && lista.length === 0);
                            return (
                              <button
                                key={codigo}
                                type="button"
                                className={`mapa-unidad ${crit || ''} ${esSel ? 'seleccionada' : ''} ${atenuada ? 'atenuada' : ''}`}
                                onClick={() => abrirUnidad(key, `Torre A - ${codigo}`, lista)}
                                aria-label={`Torre A ${codigo}: ${lista.length} incidente(s)`}
                                title={lista.length > 0 ? `Torre A - ${codigo} (${lista.length})` : `Torre A - ${codigo}`}
                              >
                                <span>{codigo}</span>
                                {lista.length > 1 && <span className="mapa-badge-num">{lista.length}</span>}
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  ))}
                  <div className="mapa-techo" />
                  <div className="mapa-penthouse">
                    <div className="mapa-ph-cara" style={{ transform: 'translateY(-193px) translateZ(44px)' }} />
                    <div className="mapa-ph-cara" style={{ transform: 'translateY(-193px) rotateY(180deg) translateZ(44px)' }} />
                    <div className="mapa-ph-cara" style={{ transform: 'translateY(-193px) rotateY(90deg) translateZ(44px)' }} />
                    <div className="mapa-ph-cara" style={{ transform: 'translateY(-193px) rotateY(-90deg) translateZ(44px)' }} />
                    <div className="mapa-ph-techo" />
                  </div>
                </>
              ) : (
                <>
                  <div className="mapa-terreno-casas" />
                  {CASAS.map((num, idx) => {
                    const col = idx % 4;
                    const row = Math.floor(idx / 4);
                    const tx = (col - 1.5) * 86;
                    const tz = (row - 1) * 86;
                    const key = `casa-${num}`;
                    const titulo = `Casa ${num}`;
                    const lista = porUnidad[key] || [];
                    const crit = peorCriticidad(lista);
                    const esSel = Boolean(unidadActiva && unidadActiva.key === key);
                    const atenuada = Boolean(filtroCrit && lista.length === 0);
                    return (
                      <div key={num} className="mapa-casa" style={{ transform: `translate3d(${tx}px, 53px, ${tz}px)` }}>
                        {PAREDES_CASA.map((pared) => (
                          <button
                            key={pared.key}
                            type="button"
                            className={`mapa-casa-pared ${pared.clase} ${crit || ''} ${esSel ? 'seleccionada' : ''} ${atenuada ? 'atenuada' : ''}`}
                            style={{ transform: pared.transform }}
                            onClick={() => abrirUnidad(key, titulo, lista)}
                            aria-label={`${titulo}: ${lista.length} incidente(s)`}
                            title={lista.length > 0 ? `${titulo} (${lista.length})` : titulo}
                          />
                        ))}
                        <button
                          type="button"
                          className={`mapa-casa-techo ${crit || ''} ${esSel ? 'seleccionada' : ''} ${atenuada ? 'atenuada' : ''}`}
                          onClick={() => abrirUnidad(key, titulo, lista)}
                          aria-label={`${titulo}: ${lista.length} incidente(s)`}
                          title={lista.length > 0 ? `${titulo} (${lista.length})` : titulo}
                        >
                          <span>C{num}</span>
                          {lista.length > 0 && <span className="mapa-badge-num">{lista.length}</span>}
                        </button>
                      </div>
                    );
                  })}
                </>
              )}
            </div>
          </div>

          {unidadActiva && (
            <aside
              className={`mapa-popover ${critPopover} ${!incidenteActivo ? 'compacto' : ''}`}
              role="dialog"
              aria-label={`Detalles de ${unidadActiva.titulo}`}
              onPointerDown={(e) => e.stopPropagation()}
              onWheel={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="mapa-popover-cab">
                <div className="mapa-popover-titulo">
                  <strong>{unidadActiva.titulo}</strong>
                  {incidenteActivo && <Criticidad valor={incidenteActivo.criticidad} />}
                </div>
                <button
                  type="button"
                  className="mapa-cerrar"
                  onClick={() => setUnidadActiva(null)}
                  aria-label="Cerrar detalles"
                >
                  ×
                </button>
              </div>

              {incidentesUnidad.length > 1 && (
                <div className="mapa-popover-tabs" role="tablist" aria-label="Incidentes de esta unidad">
                  {incidentesUnidad.map((inc, idx) => (
                    <button
                      key={inc.id}
                      type="button"
                      role="tab"
                      aria-selected={incidenteActivo?.id === inc.id}
                      className={`mapa-tab-inc ${incidenteActivo?.id === inc.id ? 'activo' : ''}`}
                      onClick={() => setIncidenteId(inc.id)}
                    >
                      <i className={`mapa-punto ${inc.criticidad || ''}`} />
                      #{idx + 1} · {inc.id}
                    </button>
                  ))}
                </div>
              )}

              {incidenteActivo ? (
                <>
                  <div className="acciones" style={{ marginTop: 8 }}>
                    <Prioridad valor={incidenteActivo.prioridad} />
                    <Insignia valor={incidenteActivo.estado} />
                    {incidenteActivo.categoria && <Categoria valor={incidenteActivo.categoria} />}
                  </div>
                  <p style={{ marginTop: 10, fontSize: 13.5 }}>{incidenteActivo.descripcion}</p>
                  <p className="sutil" style={{ marginBottom: 6, fontSize: 12.5 }}>
                    Reportado el {fechaCorta(incidenteActivo.creadaEn)} · Responsable: <Responsable valor={incidenteActivo.responsable} />
                  </p>
                  <GuiaManual
                    guia={incidenteActivo.guiaManual}
                    criticidad={incidenteActivo.criticidad}
                    titulo="Guía manual asociada"
                  />
                  <div className="mapa-detalle-acciones">
                    <button type="button" className="boton" onClick={() => setDetalleId(incidenteActivo.id)}>
                      Ver detalle completo
                    </button>
                  </div>
                </>
              ) : (
                <p className="mapa-detalle-vacio">Sin incidencias activas con el filtro actual.</p>
              )}
            </aside>
          )}

          <div className="mapa-pista">
            <span>Arrastra para rotar 360° · Rueda del mouse para zoom · Clic en una unidad para ver detalles</span>
            <span>{proyecto === 'aromos' ? 'Torre A · Pisos 1–7' : 'Casas 1–12'}</span>
          </div>
        </div>

        <div className="tarjeta mapa-resumen-inferior">
          <div className="fila-espaciada" style={{ marginBottom: 10 }}>
            <strong>Incidencias en vista ({delProyecto.length})</strong>
            <label className="sutil" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer', fontSize: 12.5 }}>
              <input type="checkbox" checked={incluirCerradas} onChange={(e) => setIncluirCerradas(e.target.checked)} />
              Incluir cerradas
            </label>
          </div>
          {delProyecto.length === 0 ? (
            <p className="mapa-detalle-vacio">No hay incidencias en este proyecto con el filtro actual.</p>
          ) : (
            <div className="mapa-lista-horizontal">
              {delProyecto.map((s) => {
                const key = claveUnidad(s);
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`mapa-item ${s.criticidad || ''} ${unidadActiva?.key === key && incidenteActivo?.id === s.id ? 'activo' : ''}`}
                    onClick={() => enfocarDesdeLista(s)}
                  >
                    <div className="mapa-item-cab">
                      <strong>{s.viviendaCodigo}</strong>
                      <Criticidad valor={s.criticidad} />
                    </div>
                    <p className="mapa-item-desc">{s.descripcion}</p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </Estado>

      {detalleId && <DetalleReclamo id={detalleId} onCerrar={() => setDetalleId(null)} />}
    </Pagina>
  );
}