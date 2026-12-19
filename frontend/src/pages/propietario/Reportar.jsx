import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, subirFoto } from '../../api/client.js';
import { config } from '../../config.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { Pagina, Tarjeta } from '../../components/ui.jsx';

export default function Reportar() {
  const { usuario } = useAuth();
  const navegar = useNavigate();
  const [descripcion, setDescripcion] = useState('');
  const [disponibilidad, setDisponibilidad] = useState('');
  const [foto, setFoto] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  const enviar = async (e) => {
    e.preventDefault();
    setEnviando(true);
    setError(null);
    try {
      const fotoKey = foto ? await subirFoto(foto) : null;
      const sol = await api.crearSolicitud({ viviendaId: usuario.viviendaId, descripcion, disponibilidad, fotoKey });
      // El agente decide en segundo plano; "Mis solicitudes" se actualiza sola.
      // Si falla, la solicitud queda en la bandeja de postventa para revisión manual.
      if (config.apiMode !== 'mock') api.analizar(sol.id).catch(() => {});
      navegar('/mis-solicitudes');
    } catch (err) {
      setError(err.message);
      setEnviando(false);
    }
  };

  return (
    <Pagina titulo="Reportar un problema" subtitulo="Cuéntanos qué pasa. El agente revisa tu garantía y te propone una visita.">
      <Tarjeta>
        <form className="formulario" onSubmit={enviar}>
          <label>
            ¿Qué problema tienes?
            <textarea
              required
              minLength={10}
              rows={5}
              placeholder="Ej.: gotea la llave del lavamanos del baño principal desde ayer."
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
            />
          </label>
          <label>
            Foto (opcional)
            <input type="file" accept="image/*" onChange={(e) => setFoto(e.target.files?.[0] || null)} />
          </label>
          {foto && <img className="vista-previa" src={URL.createObjectURL(foto)} alt="Vista previa de la foto" />}
          <label>
            ¿Cuándo pueden visitarte?
            <input placeholder="Ej.: lunes a viernes después de las 18:00" value={disponibilidad} onChange={(e) => setDisponibilidad(e.target.value)} />
          </label>
          {error && <p className="error">{error}</p>}
          <button className="boton" disabled={enviando}>{enviando ? 'Enviando…' : 'Enviar'}</button>
        </form>
      </Tarjeta>
    </Pagina>
  );
}
