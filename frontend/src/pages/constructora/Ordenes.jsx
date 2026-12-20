import { useState } from 'react';
import { api } from '../../api/client.js';
import { useCarga } from '../../lib/useCarga.js';
import { Categoria, Estado, Insignia, Pagina, Tarjeta, fechaCorta } from '../../components/ui.jsx';

export default function Ordenes() {
  const { datos, error, cargando, recargar } = useCarga(() => api.ordenes(), [], 5000);
  const abiertas = (datos || []).filter((o) => o.estado !== 'cerrada');

  return (
    <Pagina titulo="Órdenes de trabajo" subtitulo="Cada orden trae el diagnóstico del asistente. Confirma o propone otra fecha.">
      <Estado cargando={cargando} error={error} vacio={abiertas.length === 0 && 'No tienes órdenes abiertas.'}>
        <div className="pila">
          {abiertas.map((o) => <TarjetaOrden key={o.id} o={o} alCambiar={recargar} />)}
        </div>
      </Estado>
    </Pagina>
  );
}

function TarjetaOrden({ o, alCambiar }) {
  const [fecha, setFecha] = useState(o.fechaVisita || o.fechaPropuesta || '');

  const agendar = async () => {
    await api.actualizarOrden(o.id, { estado: 'agendada', fechaVisita: fecha });
    alCambiar();
  };

  return (
    <Tarjeta>
      <div className="fila-espaciada">
        <strong>{o.viviendaCodigo}</strong>
        <span><Categoria valor={o.categoria} /> <Insignia valor={o.estado} /></span>
      </div>
      <p>{o.descripcion}</p>
      <p className="motivo">Diagnóstico: {o.diagnostico}</p>
      <p className="sutil">Fecha propuesta por el asistente: {fechaCorta(o.fechaPropuesta)}</p>
      <div className="acciones">
        <input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        <button className="boton" onClick={agendar} disabled={!fecha}>
          {o.estado === 'agendada' ? 'Reprogramar' : 'Confirmar visita'}
        </button>
      </div>
    </Tarjeta>
  );
}
