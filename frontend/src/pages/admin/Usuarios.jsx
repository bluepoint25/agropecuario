import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { ROLES } from '../../config.js';
import { ROLES_ASIGNABLES } from '../../api/usuarios-demo.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { Estado, Pagina, Tarjeta } from '../../components/ui.jsx';

// Admin y superadmin: crean cuentas (también el login de cada maestro, máximo 3),
// asignan roles y editan el teléfono al que llegan llamadas y WhatsApp.
export default function Usuarios() {
  const { usuario } = useAuth();
  const [lista, setLista] = useState(null);
  const [error, setError] = useState(null);
  const [mensaje, setMensaje] = useState(null);
  const [creando, setCreando] = useState(false);
  const [telefonos, setTelefonos] = useState({});

  const cargar = () => api.usuarios().then(setLista).catch((e) => setError(e.message));
  useEffect(() => { cargar(); }, []);

  const hacer = async (fn, ok) => {
    setMensaje(null);
    setError(null);
    try {
      await fn();
      setMensaje(ok);
      cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  const opciones = ROLES_ASIGNABLES.filter((r) => r !== 'superadmin' || usuario.rol === 'superadmin');
  const maestrosActivos = (lista || []).filter((u) => u.rol === 'maestro' && u.activo !== false).length;

  return (
    <Pagina
      titulo="Usuarios y roles"
      subtitulo="El rol define qué ve y qué puede hacer cada persona. El teléfono recibe la llamada de confirmación y los avisos por WhatsApp."
      acciones={<button className="boton" onClick={() => setCreando(!creando)}>{creando ? 'Cerrar' : 'Crear usuario'}</button>}
    >
      {mensaje && <p className="ok-texto" role="status">{mensaje}</p>}
      {error && <p className="error">{error}</p>}
      {creando && (
        <NuevoUsuario
          opciones={opciones.filter((r) => r !== 'superadmin')}
          maestrosActivos={maestrosActivos}
          onCrear={(datos) => hacer(() => api.crearUsuario(datos), `Cuenta creada para ${datos.nombre}`).then(() => setCreando(false))}
        />
      )}
      <Tarjeta>
        <Estado cargando={!lista && !error} error={!lista && error}>
          <table className="tabla">
            <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th><th>Teléfono</th><th>Estado</th></tr></thead>
            <tbody>
              {(lista || []).map((u) => (
                <tr key={u.id}>
                  <td>{u.nombre}{u.especialidad && <div className="sutil">{u.especialidad}</div>}</td>
                  <td className="sutil">{u.email}{u.conClave ? '' : <div>sin contraseña (solo demo)</div>}</td>
                  <td>
                    <select
                      value={u.rol}
                      disabled={u.id === usuario.id}
                      onChange={(e) => hacer(() => api.cambiarRol(u.id, e.target.value), 'Rol actualizado')}
                      aria-label={`Rol de ${u.nombre}`}
                    >
                      {(opciones.includes(u.rol) ? opciones : [u.rol, ...opciones]).map((r) => (
                        <option key={r} value={r}>{ROLES[r]?.etiqueta || r}</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    <span className="acciones">
                      <input
                        type="tel"
                        className="nota-corta"
                        placeholder="+56 9 ..."
                        aria-label={`Teléfono de ${u.nombre}`}
                        value={telefonos[u.id] ?? u.telefono ?? ''}
                        onChange={(e) => setTelefonos({ ...telefonos, [u.id]: e.target.value })}
                      />
                      {telefonos[u.id] !== undefined && telefonos[u.id] !== (u.telefono ?? '') && (
                        <button className="boton chico" onClick={() => hacer(() => api.editarUsuario(u.id, { telefono: telefonos[u.id] }), 'Teléfono guardado')}>
                          Guardar
                        </button>
                      )}
                    </span>
                  </td>
                  <td>
                    {u.id !== usuario.id && (
                      <button
                        className="boton chico secundario"
                        onClick={() => hacer(() => api.editarUsuario(u.id, { activo: u.activo === false }), u.activo === false ? 'Cuenta activada' : 'Cuenta desactivada')}
                      >
                        {u.activo === false ? 'Activar' : 'Desactivar'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Estado>
      </Tarjeta>
    </Pagina>
  );
}

const ESPECIALIDADES = ['Gasfitería y sanitarios', 'Electricidad', 'Terminaciones y carpintería', 'Gas y calefacción', 'Ventanas y cerrajería'];

function NuevoUsuario({ opciones, maestrosActivos, onCrear }) {
  const [form, setForm] = useState({ nombre: '', email: '', rol: 'maestro', telefono: '', especialidad: ESPECIALIDADES[0], clave: '' });
  const campo = (k) => ({ value: form[k], onChange: (e) => setForm({ ...form, [k]: e.target.value }) });
  const lleno = form.rol === 'maestro' && maestrosActivos >= 3;

  return (
    <Tarjeta titulo="Nuevo usuario">
      <form
        className="formulario"
        onSubmit={(e) => {
          e.preventDefault();
          onCrear({ ...form, especialidad: form.rol === 'maestro' ? form.especialidad : undefined, telefono: form.telefono || undefined });
        }}
      >
        <label>Rol
          <select {...campo('rol')}>
            {opciones.map((r) => <option key={r} value={r}>{ROLES[r]?.etiqueta || r}</option>)}
          </select>
        </label>
        {lleno && <p className="error">Ya hay 3 maestros activos. Desactiva uno para crear otro.</p>}
        <label>Nombre<input required {...campo('nombre')} /></label>
        <label>Correo<input type="email" required {...campo('email')} /></label>
        <label>Teléfono<input type="tel" placeholder="+56 9 ..." {...campo('telefono')} /></label>
        {form.rol === 'maestro' && (
          <label>Especialidad
            <select {...campo('especialidad')}>
              {ESPECIALIDADES.map((e) => <option key={e}>{e}</option>)}
            </select>
          </label>
        )}
        <label>Contraseña inicial (mínimo 8)<input type="password" required minLength={8} autoComplete="new-password" {...campo('clave')} /></label>
        <button className="boton" disabled={lleno}>Crear cuenta</button>
      </form>
    </Tarjeta>
  );
}
