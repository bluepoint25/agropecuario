import { api } from '../../api/client.js';
import { useCarga } from '../../lib/useCarga.js';
import { Estado, Pagina } from '../../components/ui.jsx';

export default function Proveedores() {
  const { datos, error, cargando } = useCarga(() => api.proveedores());

  return (
    <Pagina titulo="Constructora y proveedores" subtitulo="Quién atiende qué y cómo le va cerrando órdenes.">
      <Estado cargando={cargando} error={error}>
        <table className="tabla">
          <thead>
            <tr><th>Empresa</th><th>Tipo</th><th>Especialidad</th><th>Órdenes abiertas</th><th>Días promedio de cierre</th><th>Reaperturas</th></tr>
          </thead>
          <tbody>
            {datos?.map((p) => (
              <tr key={p.id}>
                <td>{p.nombre} <span className="sutil">({p.id})</span></td>
                <td>{p.tipo}</td>
                <td>{p.especialidad}</td>
                <td>{p.ordenesAbiertas}</td>
                <td>{p.diasPromedioCierre}</td>
                <td className={p.reaperturas > 1 ? 'celda-aviso' : ''}>{p.reaperturas}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Estado>
    </Pagina>
  );
}
