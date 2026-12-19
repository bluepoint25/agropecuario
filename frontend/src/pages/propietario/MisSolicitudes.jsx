import { api } from '../../api/client.js';
import { useCarga } from '../../lib/useCarga.js';
import { Estado, Insignia, Pagina, Tarjeta, fechaCorta } from '../../components/ui.jsx';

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
            </Tarjeta>
          ))}
        </div>
      </Estado>
    </Pagina>
  );
}
