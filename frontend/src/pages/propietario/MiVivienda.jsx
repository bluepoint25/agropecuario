import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../../api/client.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { useCarga } from '../../lib/useCarga.js';
import { ETIQUETA_CATEGORIA } from '../../lib/garantia.js';
import { Estado, Insignia, Pagina, Tarjeta, fechaCorta } from '../../components/ui.jsx';

export default function MiVivienda() {
  const { usuario } = useAuth();
  const id = usuario.viviendaId;
  const { datos, error, cargando } = useCarga(async () => {
    const [vivienda, garantias, alertas] = await Promise.all([api.vivienda(id), api.garantias(id), api.alertas({ viviendaId: id })]);
    return { vivienda, garantias, alertas };
  }, [id]);

  return (
    <Pagina
      titulo="Mi vivienda"
      acciones={<Link className="boton" to="/reportar">Reportar un problema</Link>}
    >
      <Estado cargando={cargando} error={error}>
        {datos && (
          <>
            <Tarjeta titulo={`${datos.vivienda.proyectoNombre} · ${datos.vivienda.codigo}`}>
              <p>{datos.vivienda.direccion}</p>
              <p className="sutil">Recepción definitiva: {fechaCorta(datos.vivienda.fechaRecepcion)}</p>
            </Tarjeta>
            <div className="rejilla-3">
              {datos.garantias.map((g) => (
                <Tarjeta key={g.tipo} titulo={`Garantía de ${ETIQUETA_CATEGORIA[g.tipo].toLowerCase()}`} className={g.vigente ? '' : 'apagada'}>
                  <p className="kpi-valor">{g.vigente ? `${g.diasRestantes} días` : 'Vencida'}</p>
                  <p className="sutil">Vence el {fechaCorta(g.vence)}</p>
                </Tarjeta>
              ))}
            </div>
            {datos.alertas.length > 0 && (
              <Tarjeta titulo="Avisos para ti">
                <ul className="lista">
                  {datos.alertas.map((a) => (
                    <li key={a.id}><Insignia valor={a.severidad} /> {a.mensaje}</li>
                  ))}
                </ul>
              </Tarjeta>
            )}
            {datos.vivienda.ficha && (
              <Tarjeta titulo="Ficha técnica (según planos)">
                <p className="sutil">El asistente usa esta ficha y el manual para saber si un problema es de garantía o de mantención.</p>
                <dl className="datos">
                  {Object.entries(datos.vivienda.ficha).filter(([k]) => k !== 'planos').map(([k, v]) => (
                    <Fragment key={k}><dt>{k[0].toUpperCase() + k.slice(1)}</dt><dd>{String(v)}</dd></Fragment>
                  ))}
                </dl>
                {datos.vivienda.ficha.planos?.length > 0 && (
                  <p className="sutil">Planos entregados: {datos.vivienda.ficha.planos.join(' · ')}</p>
                )}
              </Tarjeta>
            )}
            <Tarjeta titulo="Equipos de tu vivienda">
              <ul className="lista">
                {datos.vivienda.equipos?.map((e) => (
                  <li key={e.tipo}>
                    <strong>{e.tipo}</strong> {e.marca} · instalado {fechaCorta(e.instaladoEn)} · mantención cada {e.mantencionCadaMeses} meses
                  </li>
                ))}
              </ul>
            </Tarjeta>
          </>
        )}
      </Estado>
    </Pagina>
  );
}
