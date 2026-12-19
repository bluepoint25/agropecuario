import { useEffect, useState } from 'react';
import { api } from '../../api/client.js';
import { ROLES, } from '../../config.js';
import { ROLES_ASIGNABLES } from '../../api/usuarios-demo.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { Estado, Pagina, Tarjeta } from '../../components/ui.jsx';

// Admin y superadmin asignan roles. Solo el superadmin puede crear otro superadmin.
export default function Usuarios() {
  const { usuario } = useAuth();
  const [lista, setLista] = useState(null);
  const [error, setError] = useState(null);
  const [mensaje, setMensaje] = useState(null);

  const cargar = () => api.usuarios().then(setLista).catch((e) => setError(e.message));
  useEffect(() => { cargar(); }, []);

  const cambiar = async (id, rol) => {
    setMensaje(null);
    try {
      await api.cambiarRol(id, rol);
      setMensaje('Rol actualizado');
      cargar();
    } catch (e) {
      setError(e.message);
    }
  };

  const opciones = ROLES_ASIGNABLES.filter((r) => r !== 'superadmin' || usuario.rol === 'superadmin');

  return (
    <Pagina titulo="Usuarios y roles" subtitulo="Asigna el rol de cada persona. El rol define qué ve y qué puede hacer.">
      {mensaje && <p className="ok-texto">{mensaje}</p>}
      <Tarjeta>
        <Estado cargando={!lista && !error} error={error}>
          <table className="tabla">
            <thead><tr><th>Nombre</th><th>Correo</th><th>Rol</th></tr></thead>
            <tbody>
              {(lista || []).map((u) => (
                <tr key={u.id}>
                  <td>{u.nombre}</td>
                  <td className="sutil">{u.email}</td>
                  <td>
                    <select
                      value={u.rol}
                      disabled={u.id === usuario.id}
                      onChange={(e) => cambiar(u.id, e.target.value)}
                      aria-label={`Rol de ${u.nombre}`}
                    >
                      {opciones.map((r) => <option key={r} value={r}>{ROLES[r].etiqueta}</option>)}
                    </select>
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
