import { useMemo, useState } from 'react';
import { api } from '../../api/client.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { useCarga } from '../../lib/useCarga.js';
import { Estado, Pagina, Tarjeta } from '../../components/ui.jsx';
import { Etiqueta, HORAS, TONO_VISITA, diaLargo } from '../../lib/formato.js';

// Cliente o arrendatario: elige un bloque libre de los maestros y agenda la visita.
// El bloque queda ocupado al instante; tras la hora de visita pasa a "realizada".
export default function AgendarVisita() {
  const { usuario } = useAuth();
  const bloques = useCarga(() => api.bloques({ dias: 6 }), []);
  const visitas = useCarga(() => api.visitas(), [], 30000);
  const props = useCarga(() => (usuario.rol === 'cliente' ? api.propiedades() : Promise.resolve({ propiedades: [] })), []);
  const solicitudes = useCarga(() => api.solicitudes(), []);

  const [elegido, setElegido] = useState(null);
  const [form, setForm] = useState({ direccion: '', unidad: '', telefono: usuario.telefono || '', viviendaId: '', solicitudId: '', notas: '' });
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [error, setError] = useState(null);
  const campo = (k) => ({ name: k, value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  // fecha → hora → [bloques de cada maestro]
  const porDia = useMemo(() => {
    const m = new Map();
    for (const b of bloques.datos?.bloques || []) {
      if (!m.has(b.fecha)) m.set(b.fecha, new Map(HORAS.map((h) => [h, []])));
      m.get(b.fecha).get(b.hora)?.push(b);
    }
    return [...m.entries()];
  }, [bloques.datos]);

  const propiedades = props.datos?.propiedades || [];
  const abiertas = (solicitudes.datos || []).filter((s) => !['cerrada', 'rechazada'].includes(s.estado));

  const elegirVivienda = (id) => {
    const p = propiedades.find((x) => x.id === id);
    setForm({ ...form, viviendaId: id, direccion: p?.direccion || form.direccion, unidad: p?.codigo || form.unidad });
  };

  const agendar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const v = await api.agendarVisita({
        maestroId: elegido.maestroId, fecha: elegido.fecha, hora: elegido.hora,
        direccion: form.direccion, unidad: form.unidad, telefono: form.telefono, notas: form.notas || undefined,
        viviendaId: form.viviendaId || undefined, solicitudId: form.solicitudId || undefined,
      });
      setMensaje(`Visita agendada el ${diaLargo(v.fecha)} a las ${v.hora} con ${v.maestro}. Te enviamos la confirmación por correo y WhatsApp.`);
      setElegido(null);
      bloques.recargar();
      visitas.recargar();
    } catch (err) {
      setError(err.status === 409 ? 'Ese bloque se acaba de ocupar. Elige otro.' : err.message);
      bloques.recargar();
    } finally {
      setEnviando(false);
    }
  };

  const responder = async (id, digito) => {
    try {
      await api.responderVisita(id, digito);
      visitas.recargar();
    } catch (err) {
      setError(err.message);
    }
  };

  const proximas = (visitas.datos || []).filter((v) => ['propuesta', 'agendada'].includes(v.estado));
  const historial = (visitas.datos || []).filter((v) => ['realizada', 'cancelada'].includes(v.estado));

  return (
    <Pagina titulo="Pedir una visita" subtitulo={bloques.datos?.horario || 'Lunes a viernes, visitas de 1 hora.'}>
      {mensaje && <p className="ok-texto" role="status">{mensaje}</p>}

      {proximas.length > 0 && (
        <Tarjeta titulo="Mis próximas visitas">
          <ul className="lista-visitas">
            {proximas.map((v) => (
              <li key={v.id} className={v.urgente ? 'urgente' : ''}>
                <div>
                  <strong>{diaLargo(v.fecha)} · {v.hora}</strong> — {v.maestro} <span className="sutil">({v.especialidad})</span>
                  <div className="sutil">{v.direccion} {v.unidad}{v.descripcion ? ` · ${v.descripcion}` : ''}</div>
                </div>
                <div className="acciones">
                  {v.urgente && <Etiqueta tono="mal">urgente</Etiqueta>}
                  <Etiqueta tono={TONO_VISITA[v.estado]}>{v.estado === 'propuesta' ? 'por confirmar' : v.estado}</Etiqueta>
                  {v.confirmacionCliente === 'confirmada' ? (
                    <Etiqueta tono="ok">confirmaste</Etiqueta>
                  ) : (
                    <>
                      <button className="boton chico" onClick={() => responder(v.id, '1')}>Confirmo</button>
                      <button className="boton chico secundario" onClick={() => responder(v.id, '2')}>Cambiar hora</button>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Tarjeta>
      )}

      <Tarjeta titulo="Horas disponibles">
        <Estado cargando={bloques.cargando} error={bloques.error} vacio={porDia.length === 0 && 'No hay bloques libres en los próximos días hábiles.'}>
          <div className="agenda-grilla" role="grid" aria-label="Bloques libres por día">
            {porDia.map(([fecha, horas]) => (
              <div key={fecha} className="agenda-dia" role="row">
                <h4>{diaLargo(fecha)}</h4>
                {[...horas.entries()].map(([hora, lista]) => (
                  <div key={hora} className="agenda-hora">
                    <span className="sutil">{hora}</span>
                    {lista.length === 0 ? (
                      <span className="bloque ocupado">ocupado</span>
                    ) : (
                      lista.map((b) => {
                        const activo = elegido && elegido.fecha === b.fecha && elegido.hora === b.hora && elegido.maestroId === b.maestroId;
                        return (
                          <button
                            key={b.maestroId}
                            type="button"
                            className={`bloque ${activo ? 'elegido' : ''}`}
                            aria-pressed={activo}
                            onClick={() => { setElegido(b); setMensaje(null); }}
                            title={`${b.maestro} · ${b.especialidad}`}
                          >
                            {b.maestro.split(' ')[0]} <span className="sutil">{b.especialidad?.split(' ')[0]}</span>
                          </button>
                        );
                      })
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Estado>
      </Tarjeta>

      {elegido && (
        <Tarjeta titulo={`Confirmar: ${diaLargo(elegido.fecha)} a las ${elegido.hora} con ${elegido.maestro}`}>
          <form noValidate className="formulario" onSubmit={agendar}>
            {propiedades.length > 0 && (
              <label>
                Vivienda
                <select value={form.viviendaId} onChange={(e) => elegirVivienda(e.target.value)}>
                  <option value="">Mi vivienda principal</option>
                  {propiedades.map((p) => <option key={p.id} value={p.id}>{p.codigo} · {p.comuna || p.proyectoNombre}</option>)}
                </select>
              </label>
            )}
            <label>Dirección<input required placeholder="Calle y número, comuna" {...campo('direccion')} /></label>
            <label>Depto o número de casa<input required placeholder="Ej.: depto 504 o casa 12" {...campo('unidad')} /></label>
            <label>Teléfono de contacto<input required type="tel" placeholder="+56 9 ..." {...campo('telefono')} /></label>
            {abiertas.length > 0 && (
              <label>
                ¿Es por un reclamo?
                <select {...campo('solicitudId')}>
                  <option value="">No, es una visita nueva</option>
                  {abiertas.map((s) => <option key={s.id} value={s.id}>{s.descripcion?.slice(0, 70)}</option>)}
                </select>
              </label>
            )}
            <label>Notas para el maestro (opcional)<input {...campo('notas')} /></label>
            {error && <p className="error">{error}</p>}
            <div className="acciones">
              <button className="boton" disabled={enviando}>{enviando ? 'Agendando…' : 'Agendar visita'}</button>
              <button type="button" className="boton secundario" onClick={() => setElegido(null)}>Elegir otro bloque</button>
            </div>
          </form>
        </Tarjeta>
      )}
      {!elegido && error && <p className="error">{error}</p>}

      {historial.length > 0 && (
        <Tarjeta titulo="Historial de visitas">
          <table className="tabla">
            <thead><tr><th>Fecha</th><th>Maestro</th><th>Estado</th><th>Detalle</th></tr></thead>
            <tbody>
              {historial.map((v) => (
                <tr key={v.id}>
                  <td>{diaLargo(v.fecha)} {v.hora}</td>
                  <td>{v.maestro}</td>
                  <td><Etiqueta tono={TONO_VISITA[v.estado]}>{v.estado === 'realizada' ? 'solicitud resuelta' : v.estado}</Etiqueta></td>
                  <td className="sutil">{v.notas || v.descripcion || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Tarjeta>
      )}
    </Pagina>
  );
}
