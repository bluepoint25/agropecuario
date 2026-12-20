import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useCarga } from '../../lib/useCarga.js';
import { Estado, Insignia, Kpi, Pagina, Tarjeta } from '../../components/ui.jsx';

export default function Panel() {
  const { datos, error, cargando } = useCarga(async () => {
    const [solicitudes, decisiones, ordenes, alertas] = await Promise.all([
      api.solicitudes(), api.decisiones(), api.ordenes(), api.alertas(),
    ]);
    return { solicitudes, decisiones, ordenes, alertas };
  }, [], 5000);

  return (
    <Pagina titulo="Inicio" subtitulo="El asistente filtra los reclamos, decide qué garantía aplica y evita visitas que no hacen falta. Tú solo revisas lo importante.">
      <Estado cargando={cargando} error={error}>
        {datos && <Contenido {...datos} />}
      </Estado>
    </Pagina>
  );
}

function Contenido({ solicitudes, decisiones, ordenes, alertas }) {
  const pendientes = decisiones.filter((d) => d.estado === 'pendiente');
  const automaticas = decisiones.filter((d) => d.estado === 'automatica').length;
  const corregidas = decisiones.filter((d) => d.estado === 'corregida').length;
  const resueltas = decisiones.filter((d) => d.estado !== 'pendiente').length;
  const abiertas = solicitudes.filter((s) => !['cerrada', 'rechazada'].includes(s.estado)).length;
  // Ahorro: cada reclamo resuelto con instrucciones es una visita de maestro que no se hizo
  const sinVisita = decisiones.filter((d) => d.requiereVisita === false).length;
  const HORAS_POR_VISITA = 3; // traslado + diagnóstico de un maestro
  const COSTO_VISITA = 45000; // CLP, referencia de visita técnica en Santiago
  const urgentes = decisiones.filter((d) => d.criticidad === 'urgente' && d.estado !== 'corregida');

  return (
    <>
      <div className="kpis">
        <Kpi etiqueta="Visitas evitadas" valor={sinVisita} nota="resueltas con instrucciones o fuera de garantía" />
        <Kpi etiqueta="Horas de maestro ahorradas" valor={sinVisita * HORAS_POR_VISITA} nota={`${HORAS_POR_VISITA} h por visita`} />
        <Kpi etiqueta="Ahorro estimado" valor={`$${(sinVisita * COSTO_VISITA).toLocaleString('es-CL')}`} nota="visita técnica de referencia" />
        <Kpi etiqueta="Urgentes" valor={urgentes.length} nota="van primero en la agenda" />
        <Kpi etiqueta="Solicitudes abiertas" valor={abiertas} />
        <Kpi etiqueta="Esperan tu decisión" valor={pendientes.length} />
        <Kpi etiqueta="Resueltas sin intervención" valor={automaticas} nota={`de ${resueltas} decisiones`} />
        <Kpi etiqueta="Correcciones que le hiciste" valor={corregidas} nota="quedan como ejemplos" />
        <Kpi etiqueta="Órdenes en curso" valor={ordenes.filter((o) => o.estado !== 'cerrada').length} />
      </div>

      <div className="rejilla-2">
        <Tarjeta titulo="Esperan tu decisión">
          {pendientes.length === 0 ? (
            <p className="sutil">Nada pendiente.</p>
          ) : (
            <ul className="lista">
              {pendientes.map((d) => (
                <li key={d.id}>
                  <strong>{d.viviendaCodigo}</strong> · {d.descripcionSolicitud}
                  <div className="sutil">{d.motivosAprobacion?.join(' · ')}</div>
                </li>
              ))}
            </ul>
          )}
          <Link className="boton" to="/bandeja">Revisar casos</Link>
        </Tarjeta>

        <Tarjeta titulo="Alertas preventivas">
          <ul className="lista">
            {alertas.map((a) => (
              <li key={a.id}>
                <Insignia valor={a.severidad} /> <strong>{a.viviendaCodigo}</strong> · {a.mensaje}
              </li>
            ))}
          </ul>
          <Link className="boton secundario" to="/mantenimiento">Ver todas las alertas</Link>
        </Tarjeta>
      </div>
    </>
  );
}
