import { ETIQUETA_CATEGORIA, fechaCorta } from '../lib/garantia.js';

export function Pagina({ titulo, subtitulo, acciones, children }) {
  return (
    <section className="pagina">
      <header className="pagina-cabecera">
        <div>
          <h1>{titulo}</h1>
          {subtitulo && <p className="sutil">{subtitulo}</p>}
        </div>
        {acciones && <div className="acciones">{acciones}</div>}
      </header>
      {children}
    </section>
  );
}

export function Estado({ cargando, error, vacio, children }) {
  if (cargando) return <p className="sutil">Cargando…</p>;
  if (error) return <p className="error">No se pudo cargar: {error}</p>;
  if (vacio) return <p className="sutil">{vacio}</p>;
  return children;
}

const TONO = {
  recibida: 'neutro', en_analisis: 'info', pendiente_aprobacion: 'aviso', asignada: 'info', agendada: 'info',
  cerrada: 'ok', rechazada: 'mal', pendiente: 'aviso', aprobada: 'ok', corregida: 'ok', automatica: 'info',
  en_ejecucion: 'info', info: 'info', advertencia: 'aviso', critica: 'mal',
};
const TEXTO = {
  en_analisis: 'en análisis', pendiente_aprobacion: 'espera aprobación', automatica: 'automática', en_ejecucion: 'en ejecución',
  critica: 'crítica',
  garantia_por_vencer: 'garantía por vencer', mantencion_proxima: 'mantención próxima', sensor_fuera_de_rango: 'sensor fuera de rango', consumo_agua: 'consumo de agua',
};

// Texto legible para un valor de enumeración (con tildes)
export const texto = (valor) => TEXTO[valor] || valor?.replaceAll('_', ' ');

export function Insignia({ valor }) {
  return <span className={`insignia ${TONO[valor] || 'neutro'}`}>{texto(valor)}</span>;
}

export function Categoria({ valor }) {
  return <span className={`categoria cat-${valor}`}>{ETIQUETA_CATEGORIA[valor] || valor}</span>;
}

export function Confianza({ valor, umbral = 0.7 }) {
  const pct = Math.round(valor * 100);
  return (
    <span className={`confianza ${valor < umbral ? 'baja' : ''}`} title="Confianza del agente">
      <span className="barra"><span style={{ width: `${pct}%` }} /></span>
      {pct}%
    </span>
  );
}

export function Tarjeta({ titulo, children, className = '' }) {
  return (
    <div className={`tarjeta ${className}`}>
      {titulo && <h3>{titulo}</h3>}
      {children}
    </div>
  );
}

export function Kpi({ etiqueta, valor, nota }) {
  return (
    <div className="kpi">
      <span className="kpi-valor">{valor}</span>
      <span className="kpi-etiqueta">{etiqueta}</span>
      {nota && <span className="sutil">{nota}</span>}
    </div>
  );
}

export function Responsable({ valor }) {
  if (!valor) return '—';
  if (valor.startsWith('subcontratista:')) return `Subcontratista (${valor.split(':')[1]})`;
  return valor.charAt(0).toUpperCase() + valor.slice(1);
}

export { fechaCorta };
