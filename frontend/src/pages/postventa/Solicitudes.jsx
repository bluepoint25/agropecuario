import { useState } from 'react';
import { api } from '../../api/client.js';
import { useCarga } from '../../lib/useCarga.js';
import { Estado, Insignia, Pagina, fechaCorta } from '../../components/ui.jsx';

const ESTADOS = ['', 'recibida', 'en_analisis', 'pendiente_aprobacion', 'asignada', 'agendada', 'cerrada', 'rechazada'];

export default function Solicitudes() {
  const [estado, setEstado] = useState('');
  const { datos, error, cargando } = useCarga(() => api.solicitudes({ estado }), [estado], 5000);

  return (
    <Pagina
      titulo="Solicitudes"
      subtitulo="Todo lo que reportan propietarios y arrendatarios."
      acciones={
        <select value={estado} onChange={(e) => setEstado(e.target.value)}>
          {ESTADOS.map((e) => <option key={e} value={e}>{e ? e.replaceAll('_', ' ') : 'Todos los estados'}</option>)}
        </select>
      }
    >
      <Estado cargando={cargando} error={error} vacio={datos?.length === 0 && 'Sin solicitudes.'}>
        <table className="tabla">
          <thead>
            <tr><th>Fecha</th><th>Vivienda</th><th>Descripción</th><th>Estado</th></tr>
          </thead>
          <tbody>
            {datos?.map((s) => (
              <tr key={s.id}>
                <td>{fechaCorta(s.creadaEn)}</td>
                <td>{s.viviendaCodigo}</td>
                <td>{s.descripcion}</td>
                <td><Insignia valor={s.estado} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </Estado>
    </Pagina>
  );
}
