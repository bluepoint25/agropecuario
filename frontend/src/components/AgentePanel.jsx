import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';
import { ETIQUETA_CATEGORIA } from '../lib/garantia.js';

const DESCRIPCION = {
  superadmin: 'Define cómo se comporta. Lo que escribas en sus instrucciones se suma a sus reglas.',
  admin: 'Clasifica los reclamos. El superadmin define su comportamiento; tú gestionas quién accede.',
  trabajador: 'Clasifica cada reclamo con la garantía y el manual. Lo que no está claro llega a tu bandeja.',
  cliente: 'Revisa tu reporte, te muestra el estado y la visita propuesta.',
};

// Panel lateral del agente: estado, últimas decisiones y, para el superadmin, sus instrucciones.
export default function AgentePanel({ usuario, onCerrar }) {
  const [decisiones, setDecisiones] = useState(null);

  useEffect(() => {
    if (usuario.rol === 'trabajador' || usuario.rol === 'superadmin') {
      api.decisiones({}).then((l) => setDecisiones(l.slice(0, 5))).catch(() => setDecisiones([]));
    }
  }, [usuario.rol]);

  return (
    <aside className="agente-lateral" aria-label="Agente de postventa">
      <header className="agente-cabecera">
        <strong>Agente de postventa</strong>
        <span className="agente-estado"><span className="agente-punto" aria-hidden="true" />Activo</span>
        {onCerrar && (
          <button className="agente-cerrar" onClick={onCerrar} aria-label="Cerrar agente">×</button>
        )}
      </header>

      <div className="agente-cuerpo">
        <p className="agente-intro">{DESCRIPCION[usuario.rol]}</p>

        {usuario.rol === 'superadmin' && (
          <Link className="agente-enlace" to="/instrucciones">Editar instrucciones del agente →</Link>
        )}

        {decisiones && (
          <section className="agente-bloque">
            <h4>Últimas decisiones</h4>
            {decisiones.length === 0 && <p className="sutil">Sin decisiones todavía.</p>}
            <ul className="agente-lista">
              {decisiones.map((d) => (
                <li key={d.id}>
                  <span>{ETIQUETA_CATEGORIA[d.categoria] || d.categoria}</span>
                  <span className="sutil">{d.requiereAprobacion ? 'Espera aprobación' : 'Automática'}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <div className="agente-entrada">
        <input disabled placeholder="Pregúntale al agente (próximamente)" aria-label="Consulta al agente" />
      </div>
    </aside>
  );
}
