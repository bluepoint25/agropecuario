import { useAuth, USUARIOS_DEMO } from '../auth/AuthProvider.jsx';
import { ROLES } from '../config.js';
import { reiniciarMock } from '../api/mock.js';

export default function Login() {
  const { modo, entrar, error } = useAuth();

  return (
    <div className="login">
      <div className="login-caja">
        <span className="marca-logo grande">GV</span>
        <h1>Garantía Viva</h1>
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
                <button key={u.id} className="boton secundario" onClick={() => entrar(u)}>
                  <strong>{ROLES[u.rol].etiqueta}</strong>
                  <span className="sutil">{u.nombre}</span>
                </button>
              ))}
            </div>
            <button
              className="enlace"
              onClick={() => {
                reiniciarMock();
                window.location.reload();
              }}
            >
              Reiniciar datos de demostración
            </button>
          </>
        )}
      </div>
    </div>
  );
}
