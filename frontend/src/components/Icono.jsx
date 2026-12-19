// Íconos de https://cf-icons.pages.dev (SVG en src/assets/iconos).
// Se pintan con máscara CSS, así toman el color del texto (currentColor).
const ARCHIVOS = import.meta.glob('../assets/iconos/*.svg', { eager: true, query: '?url', import: 'default' });
const URLS = Object.fromEntries(
  Object.entries(ARCHIVOS).map(([ruta, url]) => [ruta.split('/').pop().replace('.svg', ''), url]),
);

export default function Icono({ nombre, tamano = 16, className = '' }) {
  const url = URLS[nombre];
  if (!url) return null;
  return (
    <span
      className={`icono ${className}`}
      aria-hidden="true"
      style={{ width: tamano, height: tamano, WebkitMaskImage: `url("${url}")`, maskImage: `url("${url}")` }}
    />
  );
}
