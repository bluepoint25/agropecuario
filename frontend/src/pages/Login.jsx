import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, USUARIOS_DEMO } from '../auth/AuthProvider.jsx';
import { ROLES } from '../config.js';
import { reiniciarMock } from '../api/mock.js';

// Login real (correo + contraseña) y, para el jurado, accesos de demostración por rol.
export default function Login() {
  const { modo, entrar, entrarConClave, registrar, error, reiniciar } = useAuth();
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState(null);
  const [registro, setRegistro] = useState(false);
  const [form, setForm] = useState({ nombre: '', email: '', telefono: '', clave: '' });
  const campo = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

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

  const enviar = (e) => {
    e.preventDefault();
    intentar(() => (registro ? registrar(form) : entrarConClave(form.email, form.clave)));
  };

  if (modo === 'cognito') {
    return (
      <div className="login">
        <div className="login-caja">
          <h1>Entrar a Garantía Viva</h1>
          {error && <p className="error">{error.message}</p>}
          <button className="boton" onClick={() => entrar()}>Ingresar</button>
        </div>
      </div>
    );
  }

  return (
    <div className="login">
      <div className="login-caja">
        <Link className="volver" to="/">← Volver a la portada</Link>
        <h1>{registro ? 'Crear cuenta de cliente' : 'Entrar a Garantía Viva'}</h1>
        <p className="sutil">Postventa, agenda de maestros y arriendos para inmobiliarias y propietarios.</p>

        {entrarConClave && (
          <form className="formulario login-form" onSubmit={enviar}>
            {registro && (
              <label>Nombre<input required autoComplete="name" {...campo('nombre')} /></label>
            )}
            <label>Correo<input type="email" required autoComplete="email" {...campo('email')} /></label>
            {registro && (
              <label>Teléfono (para avisos por WhatsApp)<input type="tel" autoComplete="tel" placeholder="+56 9 ..." {...campo('telefono')} /></label>
            )}
            <label>
              Contraseña
              <input type="password" required minLength={8} autoComplete={registro ? 'new-password' : 'current-password'} {...campo('clave')} />
            </label>
            <button className="boton" disabled={ocupado}>{registro ? 'Crear cuenta' : 'Entrar'}</button>
            <button type="button" className="enlace" onClick={() => { setRegistro(!registro); setFallo(null); }}>
              {registro ? '¿Ya tienes cuenta? Entra' : '¿Eres propietario y no tienes cuenta? Créala'}
            </button>
          </form>
        )}
        {fallo && <p className="error">{fallo}</p>}

        <div className="login-separador"><span>o prueba la demostración con un rol</span></div>
        <div className="login-roles">
          {USUARIOS_DEMO.map((u) => (
            <button key={u.id} className="boton secundario" disabled={ocupado} onClick={() => intentar(() => entrar(u))}>
              <strong>{ROLES[u.rol].etiqueta}</strong>
              <span className="sutil">{u.nombre}</span>
            </button>
          ))}
        </div>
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
      </div>
    </div>
  );
}
