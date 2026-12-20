import { useState } from 'react';
import { api } from '../../api/client.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { Pagina, Tarjeta } from '../../components/ui.jsx';

export default function Manual() {
  const { usuario } = useAuth();
  const [q, setQ] = useState('');
  const [resultados, setResultados] = useState(null);
  const [error, setError] = useState(null);

  const buscar = async (e) => {
    e.preventDefault();
    setError(null);
    try {
      setResultados(await api.buscarManual(q, usuario.viviendaId));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <Pagina titulo="Manual y garantías" subtitulo="Busca en el manual del propietario de tu proyecto.">
      <form noValidate className="buscador" onSubmit={buscar}>
        <input placeholder="Ej.: hongos en el baño, calefont, sellos de silicona" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="boton">Buscar</button>
      </form>
      {error && <p className="error">{error}</p>}
      {resultados && resultados.length === 0 && <p className="sutil">Sin resultados.</p>}
      <div className="pila">
        {resultados?.map((r) => (
          <Tarjeta key={`${r.documento}-${r.pagina}`}>
            <p>{r.texto}</p>
            <p className="sutil">{r.documento}, página {r.pagina}</p>
          </Tarjeta>
        ))}
      </div>
    </Pagina>
  );
}
