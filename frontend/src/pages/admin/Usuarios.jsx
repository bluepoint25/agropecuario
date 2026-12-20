import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { ROLES } from '../../config.js';
import { ROLES_ASIGNABLES } from '../../api/usuarios-demo.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { reiniciarMock } from '../../api/mock.js';
import { Estado, Pagina, Tarjeta } from '../../components/ui.jsx';

// Admin y superadmin: dan acceso a las personas, eligen qué hace cada una y cargan
// su correo y teléfono reales, que es adonde llegan los avisos.
export default function Usuarios() {
  const { usuario, reiniciar } = useAuth();
  const [lista, setLista] = useState(null);
  const [error, setError] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const [creando, setCreando] = useState(false);
  const [editando, setEditando] = useState(null);

  const cargar = () => api.usuarios().then(setLista).catch((e) => setError(e.message));
  useEffect(() => { cargar(); }, []);

  const hacer = async (fn, ok) => {
    setMensaje(null);
    setError(null);
    try {
      await fn();
      setMensaje(ok);
      cargar();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    }
  };

  const opciones = ROLES_ASIGNABLES.filter((r) => r !== 'superadmin' || usuario.rol === 'superadmin');
  const maestrosActivos = (lista || []).filter((u) => u.rol === 'maestro' && u.activo !== false).length;

  return (
    <Pagina
      titulo="Personas y accesos"
      subtitulo="Carga el correo y el teléfono reales de cada persona: ahí le llegan los avisos de visitas, reclamos y pagos."
      acciones={(
        <>
          <button
            className="boton secundario"
            onClick={() => window.confirm('Se borran los reclamos, visitas y cobros de prueba. Los correos, teléfonos y contraseñas que cargaste se mantienen. ¿Seguir?')
              && hacer(async () => (reiniciar ? reiniciar() : reiniciarMock()), 'La demostración quedó como al inicio')}
          >
            Reiniciar la demostración
          </button>
          <button className="boton" onClick={() => setCreando(!creando)}>{creando ? 'Cerrar' : 'Agregar persona'}</button>
        </>
      )}
    >
      {mensaje && <p className="ok-texto" role="status">{mensaje}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      {creando && (
        <NuevoUsuario
          opciones={opciones.filter((r) => r !== 'superadmin')}
          maestrosActivos={maestrosActivos}
          onCrear={(datos) => hacer(() => api.crearUsuario(datos), `${datos.nombre} ya puede entrar con su correo`).then((ok) => ok && setCreando(false))}
        />
      )}
      <Tarjeta>
        <Estado cargando={!lista && !error} error={!lista && error}>
          <table className="tabla personas">
            <thead><tr><th>Persona</th><th>Qué hace</th><th>Teléfono</th><th><span className="solo-lector">Acciones</span></th></tr></thead>
            <tbody>
              {(lista || []).map((u) => (editando === u.id ? (
                <tr key={u.id} className="fila-edicion">
                  <td colSpan={4}>
                    <EditarPersona
                      persona={u}
                      onCancelar={() => setEditando(null)}
                      onGuardar={(cambios) => hacer(() => api.editarUsuario(u.id, cambios), `Datos de ${cambios.nombre || u.nombre} guardados`)
                        .then((ok) => ok && setEditando(null))}
                    />
                  </td>
                </tr>
              ) : (
                <tr key={u.id} className={u.activo === false ? 'apagada' : ''}>
                  <td>
                    <strong>{u.nombre}</strong>
                    <div className="sutil">{u.email}{esDemo(u.email) && ' · correo de prueba'}</div>
                    {u.especialidad && <div className="sutil">{u.especialidad}</div>}
                  </td>
                  <td>
                    <select
                      value={u.rol}
                      disabled={u.id === usuario.id}
                      onChange={(e) => hacer(() => api.cambiarRol(u.id, e.target.value), `${u.nombre} ahora es ${ROLES[e.target.value]?.etiqueta}`)}
                      aria-label={`Qué hace ${u.nombre}`}
                    >
                      {(opciones.includes(u.rol) ? opciones : [u.rol, ...opciones]).map((r) => (
                        <option key={r} value={r}>{ROLES[r]?.etiqueta || r}</option>
                      ))}
                    </select>
                  </td>
                  <td>{u.telefono || <span className="sutil">Sin teléfono</span>}</td>
                  <td>
                    <span className="acciones">
                      <button className="boton chico" onClick={() => setEditando(u.id)}>Editar datos</button>
                      {u.id !== usuario.id && (
                        <button
                          className="boton chico secundario"
                          onClick={() => hacer(() => api.editarUsuario(u.id, { activo: u.activo === false }), u.activo === false ? `${u.nombre} puede volver a entrar` : `${u.nombre} ya no puede entrar`)}
                        >
                          {u.activo === false ? 'Dar acceso' : 'Quitar acceso'}
                        </button>
                      )}
                    </span>
                  </td>
                </tr>
              )))}
            </tbody>
          </table>
        </Estado>
      </Tarjeta>
    </Pagina>
  );
}

const esDemo = (email) => /@demo\.cl$/i.test(email || '');

function EditarPersona({ persona, onGuardar, onCancelar }) {
  const [form, setForm] = useState({
    nombre: persona.nombre || '',
    email: esDemo(persona.email) ? '' : persona.email || '',
    telefono: persona.telefono || '',
    clave: '',
  });
  const campo = (k) => ({ name: k, value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });

  return (
    <form noValidate
      className="formulario editar-persona"
      onSubmit={(e) => {
        e.preventDefault();
        const cambios = { nombre: form.nombre.trim(), telefono: form.telefono.trim() || null };
        if (form.email.trim()) cambios.email = form.email.trim();
        if (form.clave) cambios.clave = form.clave;
        onGuardar(cambios);
      }}
    >
      <label>Nombre<input autoComplete="off" {...campo('nombre')} /></label>
      <label>
        Correo
        <input type="email" autoComplete="off" placeholder={esDemo(persona.email) ? `Hoy: ${persona.email}` : 'nombre@empresa.cl'} {...campo('email')} />
      </label>
      <label>Teléfono con WhatsApp<input type="tel" autoComplete="off" placeholder="+56 9 1234 5678" {...campo('telefono')} /></label>
      <label>Contraseña nueva (déjala vacía para no cambiarla)<input type="password" autoComplete="new-password" {...campo('clave')} /></label>
      <span className="acciones">
        <button className="boton">Guardar</button>
        <button type="button" className="boton secundario" onClick={onCancelar}>Cancelar</button>
      </span>
    </form>
  );
}

const ESPECIALIDADES = ['Gasfitería y sanitarios', 'Electricidad', 'Terminaciones y carpintería', 'Gas y calefacción', 'Ventanas y cerrajería'];

function NuevoUsuario({ opciones, maestrosActivos, onCrear }) {
  const [form, setForm] = useState({ nombre: '', email: '', rol: 'maestro', telefono: '', especialidad: ESPECIALIDADES[0], clave: '' });
  const campo = (k) => ({ name: k, value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });
  const lleno = form.rol === 'maestro' && maestrosActivos >= 3;

  return (
    <Tarjeta titulo="Agregar una persona">
      <form noValidate
        className="formulario"
        onSubmit={(e) => {
          e.preventDefault();
          onCrear({ ...form, especialidad: form.rol === 'maestro' ? form.especialidad : undefined, telefono: form.telefono || undefined });
        }}
      >
        <label>Qué hace
          <select {...campo('rol')}>
            {opciones.map((r) => <option key={r} value={r}>{ROLES[r]?.etiqueta || r}</option>)}
          </select>
        </label>
        {lleno && <p className="error">Ya hay 3 maestros activos. Desactiva uno para crear otro.</p>}
        <label>Nombre<input {...campo('nombre')} /></label>
        <label>Correo<input type="email" {...campo('email')} /></label>
        <label>Teléfono con WhatsApp<input type="tel" placeholder="+56 9 1234 5678" {...campo('telefono')} /></label>
        {form.rol === 'maestro' && (
          <label>Especialidad
            <select {...campo('especialidad')}>
              {ESPECIALIDADES.map((e) => <option key={e}>{e}</option>)}
            </select>
          </label>
        )}
        <label>Contraseña para entrar (mínimo 8 caracteres)<input type="password" autoComplete="new-password" {...campo('clave')} /></label>
        <button className="boton" disabled={lleno}>Agregar persona</button>
      </form>
    </Tarjeta>
  );
}
