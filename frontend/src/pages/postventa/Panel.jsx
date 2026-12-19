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
    <Pagina titulo="Panel de postventa" subtitulo="Lo que el agente resolvió solo y lo que espera tu decisión.">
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

  return (
    <>
      <div className="kpis">
        <Kpi etiqueta="Solicitudes abiertas" valor={abiertas} />
        <Kpi etiqueta="Esperan tu aprobación" valor={pendientes.length} />
        <Kpi etiqueta="Resueltas sin intervención" valor={automaticas} nota={`de ${resueltas} decisiones`} />
        <Kpi etiqueta="Correcciones al agente" valor={corregidas} nota="quedan como ejemplos" />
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
          <Link className="boton" to="/bandeja">Ir a la bandeja</Link>
        </Tarjeta>

        <Tarjeta titulo="Alertas preventivas">
          <ul className="lista">
            {alertas.map((a) => (
              <li key={a.id}>
                <Insignia valor={a.severidad} /> <strong>{a.viviendaCodigo}</strong> · {a.mensaje}
              </li>
            ))}
          </ul>
          <Link className="boton secundario" to="/mantenimiento">Ver mantenimiento predictivo</Link>
        </Tarjeta>
      </div>
    </>
  );
}
