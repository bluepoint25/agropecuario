import { api } from '../../api/client.js';
import { useCarga } from '../../lib/useCarga.js';
import { calcularGarantias, ETIQUETA_CATEGORIA } from '../../lib/garantia.js';
import { Estado, Pagina, Tarjeta, fechaCorta } from '../../components/ui.jsx';

export default function Viviendas() {
  const { datos, error, cargando } = useCarga(() => api.viviendas());

  const porProyecto = (datos || []).reduce((acc, v) => {
    (acc[v.proyectoNombre] ||= []).push(v);
    return acc;
  }, {});

  return (
    <Pagina titulo="Proyectos y viviendas" subtitulo="Ficha de cada vivienda: recepción, ocupantes y equipos.">
      <Estado cargando={cargando} error={error}>
        {Object.entries(porProyecto).map(([proyecto, viviendas]) => (
          <Tarjeta key={proyecto} titulo={proyecto}>
            <table className="tabla">
              <thead>
                <tr><th>Unidad</th><th>Recepción</th><th>Propietario</th><th>Arrendatario</th><th>Equipos</th><th>Garantías vigentes</th></tr>
              </thead>
              <tbody>
                {viviendas.map((v) => (
                  <tr key={v.id}>
                    <td>{v.codigo}</td>
                    <td>{fechaCorta(v.fechaRecepcion)}</td>
                    <td>{v.propietario}</td>
                    <td>{v.arrendatario || '—'}</td>
                    <td>{v.equipos?.map((e) => e.tipo).join(', ') || '—'}</td>
                    <td>{calcularGarantias(v.fechaRecepcion).filter((g) => g.vigente).map((g) => ETIQUETA_CATEGORIA[g.tipo].toLowerCase()).join(', ') || 'ninguna'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Tarjeta>
        ))}
      </Estado>
    </Pagina>
  );
}
