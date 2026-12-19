import { api } from '../../api/client.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { useCarga } from '../../lib/useCarga.js';
import { Estado, Pagina, fechaCorta } from '../../components/ui.jsx';

export default function Calendario() {
  const { usuario } = useAuth();
  const { datos, error, cargando } = useCarga(() => api.mantenciones(usuario.viviendaId), [usuario.viviendaId]);
  const ordenadas = [...(datos || [])].sort((a, b) => a.fecha.localeCompare(b.fecha));

  return (
    <Pagina
      titulo="Calendario de mantención"
      subtitulo="Lo que te toca hacer para cuidar tu vivienda y no perder la garantía."
    >
      <Estado cargando={cargando} error={error} vacio={ordenadas.length === 0 && 'Sin tareas programadas.'}>
        <ul className="calendario">
          {ordenadas.map((m) => (
            <li key={m.id} className={m.hecha ? 'hecha' : ''}>
              <span className="fecha">{fechaCorta(m.fecha)}</span>
              <span>{m.tarea}</span>
              <span className="sutil">{m.hecha ? 'Hecha' : m.responsable === 'propietario' ? 'Te toca' : 'La hace la inmobiliaria'}</span>
            </li>
          ))}
        </ul>
      </Estado>
    </Pagina>
  );
}
