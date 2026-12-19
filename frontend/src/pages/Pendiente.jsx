import { Pagina, Tarjeta } from '../components/ui.jsx';

// Pantallas del menú que aún no están construidas: se muestran para revisar la navegación.
export default function Pendiente({ titulo, descripcion }) {
  return (
    <Pagina titulo={titulo} subtitulo={descripcion}>
      <Tarjeta>
        <p className="sutil">Esta pantalla está en diseño. Los datos se conectan en la siguiente etapa.</p>
      </Tarjeta>
    </Pagina>
  );
}
