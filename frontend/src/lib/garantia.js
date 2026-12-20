// Plazos de garantía desde la recepción definitiva. Los mismos valores usa el
// agente (agent/lib/agro/reglas.rb). Estructura queda en 10 años por confirmar
// contra la LGUC art. 18; se cambia en Configuración del asistente.
export const PLAZOS_DEFAULT = { terminacion: 3, instalacion: 5, estructura: 10 };

export function sumarAnios(fechaIso, anios) {
  const d = new Date(`${fechaIso}T00:00:00`);
  d.setFullYear(d.getFullYear() + anios);
  return d.toISOString().slice(0, 10);
}

export function diasEntre(desdeIso, hastaIso) {
  const ms = new Date(`${hastaIso}T00:00:00`) - new Date(`${desdeIso}T00:00:00`);
  return Math.round(ms / 86400000);
}

export function hoyIso() {
  return new Date().toISOString().slice(0, 10);
}

export function calcularGarantias(fechaRecepcion, plazos = PLAZOS_DEFAULT, hoy = hoyIso()) {
  return Object.entries(plazos).map(([tipo, anios]) => {
    const vence = sumarAnios(fechaRecepcion, anios);
    const diasRestantes = diasEntre(hoy, vence);
    return { tipo, vence, vigente: diasRestantes >= 0, diasRestantes };
  });
}

export const ETIQUETA_CATEGORIA = {
  terminacion: 'Terminación',
  instalacion: 'Instalación',
  estructura: 'Estructura',
  mantencion_propietario: 'Mantención del propietario',
  mal_uso: 'Mal uso',
};

export const fechaCorta = (iso) =>
  iso ? new Date(iso.length === 10 ? `${iso}T00:00:00` : iso).toLocaleDateString('es-CL') : '—';
