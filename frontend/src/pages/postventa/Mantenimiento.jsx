import { api } from '../../api/client.js';
import { useCarga } from '../../lib/useCarga.js';
import { Estado, Insignia, Pagina, Tarjeta, fechaCorta } from '../../components/ui.jsx';

export default function Mantenimiento() {
  const { datos, error, cargando } = useCarga(async () => {
    const [alertas, lecturas, viviendas] = await Promise.all([api.alertas(), api.lecturas(), api.viviendas()]);
    return { alertas, lecturas, viviendas };
  });

  return (
    <Pagina
      titulo="Mantenimiento predictivo"
      subtitulo="Revisión diaria del agente: garantías por vencer, mantenciones que tocan y sensores fuera de rango (simulados)."
    >
      <Estado cargando={cargando} error={error}>
        {datos && (
          <>
            <Tarjeta titulo="Alertas de la revisión diaria">
              <table className="tabla">
                <thead><tr><th>Severidad</th><th>Vivienda</th><th>Tipo</th><th>Mensaje</th><th>Fecha</th></tr></thead>
                <tbody>
                  {datos.alertas.map((a) => (
                    <tr key={a.id}>
                      <td><Insignia valor={a.severidad} /></td>
                      <td>{a.viviendaCodigo}</td>
                      <td>{a.tipo.replaceAll('_', ' ')}</td>
                      <td>{a.mensaje}</td>
                      <td>{fechaCorta(a.fecha)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Tarjeta>
            <div className="rejilla-2">
              {series(datos).map((s) => (
                <Tarjeta key={s.clave} titulo={`${s.vivienda} · ${s.tipo.replace('_', ' ')}`}>
                  <Grafico serie={s} />
                </Tarjeta>
              ))}
            </div>
          </>
        )}
      </Estado>
    </Pagina>
  );
}

function series({ lecturas, viviendas }) {
  const mapa = {};
  for (const l of lecturas) {
    const clave = `${l.viviendaId}-${l.tipo}`;
    mapa[clave] ||= {
      clave, tipo: l.tipo, unidad: l.unidad, umbral: l.umbral, puntos: [],
      vivienda: viviendas.find((v) => v.id === l.viviendaId)?.codigo || l.viviendaId,
    };
    mapa[clave].puntos.push(l);
  }
  return Object.values(mapa);
}

// Gráfico de línea simple en SVG: valores diarios y línea de umbral
function Grafico({ serie }) {
  const W = 320, H = 120, P = 24;
  const valores = serie.puntos.map((p) => p.valor);
  const max = Math.max(serie.umbral, ...valores) * 1.1;
  const x = (i) => P + (i * (W - 2 * P)) / Math.max(1, valores.length - 1);
  const y = (v) => H - P - (v / max) * (H - 2 * P);
  const ruta = valores.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join(' ');
  const ultimo = valores[valores.length - 1];

  return (
    <figure className="grafico">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Últimos ${valores.length} días`}>
        <line x1={P} x2={W - P} y1={y(serie.umbral)} y2={y(serie.umbral)} className="umbral" />
        <text x={W - P} y={y(serie.umbral) - 4} textAnchor="end" className="etiqueta-umbral">umbral {serie.umbral}</text>
        <path d={ruta} className="linea" />
        {valores.map((v, i) => (
          <circle key={i} cx={x(i)} cy={y(v)} r="3" className={v > serie.umbral ? 'punto fuera' : 'punto'}>
            <title>{`${v} ${serie.unidad}`}</title>
          </circle>
        ))}
      </svg>
      <figcaption>
        Hoy: <strong>{ultimo} {serie.unidad}</strong>{' '}
        {ultimo > serie.umbral ? <Insignia valor="critica" /> : <span className="sutil">dentro de rango</span>}
      </figcaption>
    </figure>
  );
}
