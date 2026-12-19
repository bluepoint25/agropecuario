import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, USUARIOS_DEMO } from '../auth/AuthProvider.jsx';
import { ROLES } from '../config.js';
import { reiniciarMock } from '../api/mock.js';

export default function Login() {
  const { modo, entrar, error, reiniciar } = useAuth();
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState(null);
  const intentar = async (accion) => {
    setOcupado(true);
    setFallo(null);
    try {
      await accion();
    } catch (e) {
      setFallo(e.message);
      setOcupado(false);
    }
  };

  return (
    <div className="login">
      <div className="login-caja">
        <Link className="volver" to="/">← Volver a la portada</Link>
        <h1>Entrar a Garantía Viva</h1>
        <p className="sutil">
          Postventa y mantenimiento predictivo para inmobiliarias, constructoras y propietarios.
        </p>

        {modo === 'cognito' ? (
          <>
            {error && <p className="error">{error.message}</p>}
            <button className="boton" onClick={() => entrar()}>Ingresar</button>
          </>
        ) : (
          <>
            <p className="sutil">Modo demostración: elige con qué rol entrar.</p>
            <div className="login-roles">
              {USUARIOS_DEMO.map((u) => (
                <button key={u.id} className="boton secundario" disabled={ocupado} onClick={() => intentar(() => entrar(u))}>
                  <strong>{ROLES[u.rol].etiqueta}</strong>
                  <span className="sutil">{u.nombre}</span>
                </button>
              ))}
            </div>
            {fallo && <p className="error">{fallo}</p>}
            <button
              className="enlace"
              disabled={ocupado}
              onClick={() =>
                intentar(async () => {
                  if (reiniciar) await reiniciar();
                  else reiniciarMock();
                  window.location.reload();
                })
              }
            >
              Reiniciar datos de demostración
            </button>
          </>
        )}
      </div>
    </div>
  );
}
