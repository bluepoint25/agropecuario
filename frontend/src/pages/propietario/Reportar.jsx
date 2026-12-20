import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, subirFoto } from '../../api/client.js';
import { config } from '../../config.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { Pagina, Tarjeta } from '../../components/ui.jsx';

const REGLAS_EMERGENCIA = [
  {
    id: 'gas',
    etiqueta: 'Riesgo de gas',
    patron: /\b(gas|fuga de gas|escape de gas|olor a gas)\b/,
    accion: 'Ventila abriendo ventanas, no enciendas luces, fósforos ni enchufes, cierra la llave de paso de gas si es seguro, evacua y llama a Bomberos (132).',
  },
  {
    id: 'electrico',
    etiqueta: 'Riesgo eléctrico o de incendio',
    patron: /\b(humo|chispas?|fuego|incendio|llamas?|cortocircuito|electrocut\w*|olor a quemado|descarga electrica|cable(?:s)?\s+(?:pelados?|sueltos?|expuestos?|quemados?))\b/,
    accion: 'Corta el automático del tablero si es seguro, no toques cables ni uses agua sobre equipos eléctricos y llama a Bomberos (132) si hay humo o fuego.',
  },
  {
    id: 'agua',
    etiqueta: 'Riesgo de inundación',
    patron: /\b(inundacion|inundand\w*|se inunda|revento|chorro de agua)\b/,
    accion: 'Cierra la llave de paso angular o general si es seguro y aleja electrodomésticos o regletas del agua.',
  },
  {
    id: 'estructural',
    etiqueta: 'Posible falla estructural',
    patron: /\b(grieta diagonal|fisura diagonal|desprendimiento|derrumbe|hundimiento)\b/,
    accion: 'No intervengas, tapes ni perfores el muro. Mantén despejado el sector y avisa de inmediato a conserjería si hay crujidos o puertas trabadas.',
  },
];

function detectarRiesgos(texto) {
  const normalizado = (texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  if (!normalizado.trim()) return [];
  return REGLAS_EMERGENCIA.filter((r) => r.patron.test(normalizado));
}

export default function Reportar() {
  const { usuario } = useAuth();
  const navegar = useNavigate();
  const [descripcion, setDescripcion] = useState('');
  const [disponibilidad, setDisponibilidad] = useState('');
  const [foto, setFoto] = useState(null);
  const [vistaPrevia, setVistaPrevia] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  const riesgos = useMemo(() => detectarRiesgos(descripcion), [descripcion]);

  useEffect(() => {
    if (!foto) {
      setVistaPrevia('');
      return undefined;
    }
    const url = URL.createObjectURL(foto);
    setVistaPrevia(url);
    return () => URL.revokeObjectURL(url);
  }, [foto]);

  const [urgencia, setUrgencia] = useState(null);
  const enviar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      // Si la foto no se puede guardar, el reclamo igual se envía: lo importante es que llegue
      let fotoKey = null;
      if (foto) fotoKey = await subirFoto(foto).catch(() => null);
      const sol = await api.crearSolicitud({ viviendaId: usuario.viviendaId || undefined, descripcion, disponibilidad, fotoKey });
      // El asistente decide en segundo plano; "Mis solicitudes" se actualiza sola.
      // Si falla, la solicitud queda en la bandeja de postventa para revisión manual.
      if (config.apiMode !== 'mock') api.analizar(sol.id).catch(() => {});
      // Urgencia ("se rompió", "fuga", "sin agua"...): la API ya propuso el primer bloque libre
      if (sol.urgencia) {
        setUrgencia(sol.urgencia);
        setEnviando(false);
        return;
      }
      navegar('/mis-solicitudes');
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  };

  if (urgencia) {
    return (
      <Pagina titulo="Reclamo urgente registrado" subtitulo="Lo marcamos como prioridad. Postventa confirma la visita y te avisamos.">
        <Tarjeta className="urgencia-resultado">
          <p><strong>{urgencia.mensaje}</strong></p>
          {urgencia.visita && (
            <p className="sutil">
              Visita propuesta: {urgencia.visita.fecha} a las {urgencia.visita.hora} · {urgencia.visita.maestro} ({urgencia.visita.especialidad}).
              Te llamaremos para que confirmes marcando 1.
            </p>
          )}
          <div className="acciones">
            <button className="boton" onClick={() => navegar('/agendar')}>Ver mis visitas</button>
            <button className="boton secundario" onClick={() => navegar('/mis-solicitudes')}>Mis solicitudes</button>
          </div>
        </Tarjeta>
      </Pagina>
    );
  }

  return (
    <Pagina titulo="Reportar un problema" subtitulo="Cuéntanos qué pasa. El asistente revisa tu garantía y tus planos: si se resuelve con una mantención te explica cómo; si necesita un maestro, postventa te agenda según tu horario.">
      <Tarjeta>
        <form noValidate className="formulario" onSubmit={enviar}>
          <label>
            ¿Qué problema tienes?
            <textarea
              required
              minLength={10}
              rows={5}
              placeholder="Ej.: gotea la llave del lavamanos del baño principal desde ayer."
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
            />
          </label>
          {riesgos.length > 0 && (
            <div
              role="alert"
              aria-live="polite"
              style={{
                border: '1px solid #F5C2C7',
                borderLeft: '4px solid #C83232',
                background: '#FDF2F2',
                borderRadius: 'var(--radio)',
                padding: '12px 14px',
                display: 'grid',
                gap: 6,
              }}
            >
              <strong style={{ color: '#991B1B', fontSize: 13.5 }}>
                Posible emergencia de seguridad detectada
              </strong>
              {riesgos.map((r) => (
                <p key={r.id} style={{ margin: 0, fontSize: 13, color: '#3A3F47', lineHeight: 1.45 }}>
                  <strong>{r.etiqueta}:</strong> {r.accion}
                </p>
              ))}
              <p style={{ margin: 0, fontSize: 12.5, color: '#68707C' }}>
                Igual puedes enviar este reporte para que postventa lo atienda con prioridad.
              </p>
            </div>
          )}
          <label>
            Foto (opcional)
            <input type="file" accept="image/*" onChange={(e) => setFoto(e.target.files?.[0] || null)} />
          </label>
          {vistaPrevia && <img className="vista-previa" src={vistaPrevia} alt="Vista previa de la foto" />}
          <label>
            ¿Cuándo pueden visitarte?
            <input placeholder="Ej.: lunes a viernes después de las 18:00" value={disponibilidad} onChange={(e) => setDisponibilidad(e.target.value)} />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="boton" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar'}</button>
        </form>
      </Tarjeta>
    </Pagina>
  );
}