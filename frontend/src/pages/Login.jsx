import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth/AuthProvider.jsx';

// Login limpio: correo y contraseña. Los datos que faltan los revisa la API y salen en un pop-up.
export default function Login() {
  const { entrarConClave, registrar, recuperar } = useAuth();
  const [modo, setModo] = useState('entrar'); // entrar | registro | recuperar
  const [ocupado, setOcupado] = useState(false);
  const [listo, setListo] = useState(null);
  const [form, setForm] = useState({ nombre: '', email: '', telefono: '', clave: '' });
  const campo = (k) => ({ name: k, value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  const cambiar = (m) => { setModo(m); setListo(null); };

  const enviar = async (e) => {
    e.preventDefault();
    setOcupado(true);
    try {
      if (modo === 'registro') await registrar(form);
      else if (modo === 'recuperar') setListo((await recuperar(form.email)).mensaje);
      else await entrarConClave(form.email, form.clave);
    } catch {
      /* el pop-up ya avisó qué corregir */
    } finally {
      setOcupado(false);
    }
  };

  const titulo = { entrar: 'Entra a PostLlave', registro: 'Crea tu cuenta de propietario', recuperar: 'Recupera tu contraseña' }[modo];

  return (
    <div className="login">
      <div className="login-caja">
        <Link className="volver" to="/">Volver a la portada</Link>
        <img className="login-logo" src="/llavi-cara.png" alt="" width="72" height="72" />
        <h1>{titulo}</h1>
        {modo === 'recuperar' && (
          <p className="sutil">Escribe tu correo y te mandamos un enlace para crear una contraseña nueva. Vence en 30 minutos.</p>
        )}

        {listo ? (
          <div className="login-listo">
            <p>{listo}</p>
            <button type="button" className="boton" onClick={() => cambiar('entrar')}>Volver a entrar</button>
          </div>
        ) : (
          <form noValidate className="formulario login-form" onSubmit={enviar}>
            {modo === 'registro' && <label>Nombre<input autoComplete="name" {...campo('nombre')} /></label>}
            <label>Correo<input type="email" autoComplete="email" {...campo('email')} /></label>
            {modo === 'registro' && (
              <label>Teléfono para avisos por WhatsApp<input type="tel" autoComplete="tel" placeholder="+56 9 1234 5678" {...campo('telefono')} /></label>
            )}
            {modo !== 'recuperar' && (
              <label>
                Contraseña
                <input type="password" autoComplete={modo === 'registro' ? 'new-password' : 'current-password'} {...campo('clave')} />
              </label>
            )}
            {modo === 'entrar' && (
              <button type="button" className="enlace login-olvido" onClick={() => cambiar('recuperar')}>¿Olvidaste tu contraseña?</button>
            )}
            <button className="boton" disabled={ocupado}>
              {{ entrar: 'Entrar', registro: 'Crear cuenta', recuperar: 'Enviar enlace' }[modo]}
            </button>
          </form>
        )}

        <p className="login-pie">
          {modo === 'entrar' ? (
            <>¿Compraste una casa y no tienes cuenta? <button type="button" className="enlace" onClick={() => cambiar('registro')}>Créala</button></>
          ) : (
            <button type="button" className="enlace" onClick={() => cambiar('entrar')}>Ya tengo cuenta, quiero entrar</button>
          )}
        </p>
      </div>
    </div>
  );
}
