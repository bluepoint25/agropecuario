import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client.js';

const DESCRIPCION = {
  superadmin: 'Define cómo se comporta. Lo que escribas en sus instrucciones se suma a sus reglas.',
  admin: 'Clasifica los reclamos. El superadmin define su comportamiento; tú gestionas quién accede.',
  trabajador: 'Pregúntale qué priorizar: ve la bandeja, las órdenes y las alertas con tus permisos.',
  cliente: 'Cuéntale qué falla en tu vivienda: registra el reclamo, revisa tu garantía, agenda una visita y te dice cómo van tus arriendos.',
  arrendatario: 'Cuéntale qué falla en la casa: registra el reclamo y agenda la visita. También te dice qué cuentas tienes pendientes.',
  maestro: 'Pregúntale por tus visitas del día o por el manual de la vivienda antes de llegar.',
};

const SUGERENCIAS = {
  cliente: ['¿Qué garantías tengo vigentes?', '¿Mis arrendatarios están al día?', 'Se filtra agua bajo el lavaplatos'],
  trabajador: ['¿Qué espera mi aprobación?', '¿Qué visitas urgentes hay?', '¿Cuántos cobros atrasados tenemos?'],
  superadmin: ['¿Qué espera aprobación?', '¿Qué alertas hay hoy?', '¿Qué dice el manual sobre ventanas?'],
  admin: ['¿Cómo van los indicadores?', '¿Qué dice el manual sobre hongos?'],
  arrendatario: ['¿Qué cuentas tengo pendientes?', 'Se rompió la llave de la ducha', '¿Qué horas hay para una visita?'],
  maestro: ['¿Qué visitas tengo esta semana?', '¿Qué dice el manual sobre el calefont?'],
};

const NOMBRE_HERRAMIENTA = {
  buscar_manual: 'manual',
  ver_solicitudes: 'solicitudes',
  ver_solicitud: 'solicitud',
  ver_vivienda: 'vivienda y garantías',
  registrar_reclamo: 'registró un reclamo',
  ver_pendientes: 'bandeja',
  ver_alertas: 'alertas',
  ver_ordenes: 'órdenes',
  ver_kpis: 'indicadores',
  ver_bloques: 'horas disponibles',
  agendar_visita: 'agendó una visita',
  ver_visitas: 'visitas',
  ver_propiedades: 'propiedades',
  ver_cobros: 'cobros',
  marcar_urgente: 'marcó urgente',
};

// Panel lateral del agente: conversación con Claude y sus herramientas, que
// actúan con los permisos del rol de quien pregunta.
export default function AgentePanel({ usuario, onCerrar }) {
  const clave = `agro.chat.${usuario.id}`;
  const [mensajes, setMensajes] = useState(() => JSON.parse(sessionStorage.getItem(clave) || '[]'));
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const [error, setError] = useState('');
  const fin = useRef(null);

  useEffect(() => {
    sessionStorage.setItem(clave, JSON.stringify(mensajes));
    fin.current?.scrollIntoView({ block: 'end' });
  }, [clave, mensajes, pensando]);

  async function enviar(contenido) {
    const pregunta = contenido.trim();
    if (!pregunta || pensando) return;
    const historial = [...mensajes, { rol: 'usuario', texto: pregunta }];
    setMensajes(historial);
    setTexto('');
    setError('');
    setPensando(true);
    try {
      const r = await api.chatAgente(historial.map(({ rol, texto: t }) => ({ rol, texto: t })));
      setMensajes([...historial, { rol: 'agente', texto: r.texto, herramientas: r.herramientas || [] }]);
    } catch (e) {
      setError(e.message || 'El agente no respondió');
    } finally {
      setPensando(false);
    }
  }

  function alTeclear(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      enviar(texto);
    }
  }

  return (
    <aside className="agente-lateral" aria-label="Agente de postventa">
      <header className="agente-cabecera">
        <strong>Agente de postventa</strong>
        <span className="agente-estado"><span className="agente-punto" aria-hidden="true" />Activo</span>
        {mensajes.length > 0 && (
          <button className="agente-limpiar" onClick={() => setMensajes([])}>Nueva</button>
        )}
        {onCerrar && (
          <button className="agente-cerrar" onClick={onCerrar} aria-label="Cerrar agente">×</button>
        )}
      </header>

      <div className="agente-cuerpo" aria-live="polite">
        {mensajes.length === 0 && (
          <>
            <p className="agente-intro">{DESCRIPCION[usuario.rol]}</p>
            {usuario.rol === 'superadmin' && (
              <Link className="agente-enlace" to="/instrucciones">Editar instrucciones del agente →</Link>
            )}
            <div className="agente-sugerencias">
              {(SUGERENCIAS[usuario.rol] || []).map((s) => (
                <button key={s} onClick={() => enviar(s)}>{s}</button>
              ))}
            </div>
          </>
        )}

        {mensajes.map((m, i) => (
          <div key={i} className={`agente-msg ${m.rol}`}>
            <p>{m.texto}</p>
            {m.herramientas?.length > 0 && (
              <span className="agente-fuentes">
                Consultó: {m.herramientas.map((h) => NOMBRE_HERRAMIENTA[h] || h).join(', ')}
              </span>
            )}
          </div>
        ))}
        {pensando && <div className="agente-msg agente pensando"><p>Revisando…</p></div>}
        {error && <p className="error-texto">{error}</p>}
        <div ref={fin} />
      </div>

      <form className="agente-entrada" onSubmit={(e) => { e.preventDefault(); enviar(texto); }}>
        <textarea
          rows={2}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          onKeyDown={alTeclear}
          maxLength={4000}
          placeholder="Pregúntale al agente"
          aria-label="Mensaje para el agente"
          disabled={pensando}
        />
        <button className="boton" type="submit" disabled={pensando || !texto.trim()}>Enviar</button>
      </form>
    </aside>
  );
}
