import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { Pagina, Tarjeta } from '../../components/ui.jsx';

// El superadmin escribe el prompt con el que se comporta el asistente.
export default function Instrucciones() {
  const [texto, setTexto] = useState('');
  const [guardado, setGuardado] = useState(null);
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    api.configAgente().then((c) => setTexto(c.instrucciones || '')).catch((e) => setError(e.message));
  }, []);

  const guardar = async (e) => {
    e.preventDefault();
    setGuardando(true);
    setError(null);
    try {
      const r = await api.guardarInstrucciones(texto);
      setTexto(r.instrucciones);
      setGuardado(new Date().toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit' }));
    } catch (err) {
      setError(err.message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <Pagina
      titulo="Instrucciones del asistente"
      subtitulo="Cómo debe comportarse el asistente al clasificar reclamos y redactar respuestas. Se suma a sus reglas de seguridad, que no se pueden desactivar desde aquí."
    >
      <Tarjeta>
        <form noValidate className="formulario" onSubmit={guardar}>
          <label>
            Prompt del asistente
            <textarea
              rows={14}
              maxLength={8000}
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Ej.: Responde en tono cercano. Si la falla pone en riesgo a personas (gas, electricidad, estructura), indícalo como urgente."
            />
          </label>
          <p className="sutil">{texto.length} / 8000 caracteres</p>
          {error && <p className="error">{error}</p>}
          {guardado && <p className="ok-texto">Guardado a las {guardado}</p>}
          <button className="boton" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar instrucciones'}</button>
        </form>
      </Tarjeta>
    </Pagina>
  );
}
