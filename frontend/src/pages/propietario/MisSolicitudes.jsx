import { api } from '../../api/client.js';
import { useCarga } from '../../lib/useCarga.js';
import { Categoria, Estado, Insignia, Pagina, Tarjeta, fechaCorta } from '../../components/ui.jsx';

// Texto para el propietario según el estado de su solicitud
const EXPLICACION = {
  recibida: 'Recibimos tu solicitud.',
  en_analisis: 'El agente está revisando tu garantía y el manual…',
  pendiente_aprobacion: 'El equipo de postventa está revisando la propuesta del agente.',
  asignada: 'Ya hay un responsable asignado. Te confirmarán la fecha de visita.',
  agendada: 'Visita agendada.',
  cerrada: 'Trabajo terminado.',
  rechazada: 'No está cubierta por la garantía. Revisa el motivo en el detalle o contacta a postventa.',
};

function Resumen({ r }) {
  return (
    <div className="resumen-decision">
      <div className="fila-espaciada">
        <Categoria valor={r.categoria} />
        <span>
          {r.cubierta
            ? `Cubierta por garantía${r.venceGarantia ? ` hasta el ${fechaCorta(r.venceGarantia)}` : ''}`
            : 'No cubierta por garantía'}
        </span>
      </div>
      {r.fechaPropuesta && <p>Visita propuesta: {fechaCorta(r.fechaPropuesta)}</p>}
      <p className="sutil">{r.motivo}</p>
      {r.cita && (
        <p className="sutil">
          Manual del propietario, pág. {r.cita.pagina}: «{r.cita.texto}»
        </p>
      )}
    </div>
  );
}

export default function MisSolicitudes() {
  const { datos, error, cargando } = useCarga(() => api.solicitudes(), [], 3000);

  return (
    <Pagina titulo="Mis solicitudes">
      <Estado cargando={cargando} error={error} vacio={datos?.length === 0 && 'Aún no has reportado problemas.'}>
        <div className="pila">
          {datos?.map((s) => (
            <Tarjeta key={s.id}>
              <div className="fila-espaciada">
                <span className="sutil">{fechaCorta(s.creadaEn)}</span>
                <Insignia valor={s.estado} />
              </div>
              <p>{s.descripcion}</p>
              <p className="sutil">{EXPLICACION[s.estado]}</p>
              {s.resumen && <Resumen r={s.resumen} />}
            </Tarjeta>
          ))}
        </div>
      </Estado>
    </Pagina>
  );
}
