import { useEffect, useRef, useState } from 'react';

const NOMBRES = {
  email: 'Correo', clave: 'Contraseña', nombre: 'Nombre', telefono: 'Teléfono', descripcion: 'Descripción del problema',
  rol: 'Qué hace', direccion: 'Dirección', unidad: 'Casa o departamento', fecha: 'Fecha', hora: 'Hora', maestroId: 'Maestro',
  motivo: 'Motivo', montoUf: 'Monto en UF', token: 'Enlace de recuperación', categoria: 'Categoría', responsable: 'Responsable',
  viviendaId: 'Vivienda',
};

// Pop-up único de la plataforma: muestra lo que la API rechazó y qué falta completar.
export default function Aviso() {
  const [aviso, setAviso] = useState(null);
  const boton = useRef(null);

  useEffect(() => {
    const mostrar = (e) => setAviso(e.detail);
    const corregido = (e) => e.target.removeAttribute?.('aria-invalid');
    window.addEventListener('postllave:aviso', mostrar);
    document.addEventListener('input', corregido);
    return () => {
      window.removeEventListener('postllave:aviso', mostrar);
      document.removeEventListener('input', corregido);
    };
  }, []);

  useEffect(() => {
    if (!aviso) return undefined;
    boton.current?.focus();
    const tecla = (e) => e.key === 'Escape' && setAviso(null);
    window.addEventListener('keydown', tecla);
    // Marca los campos que faltan, si el formulario usa esos nombres
    const marcados = (aviso.campos || []).flatMap((c) => [...document.querySelectorAll(`[name="${c}"]`)]);
    marcados.forEach((el) => el.setAttribute('aria-invalid', 'true'));
    return () => window.removeEventListener('keydown', tecla);
  }, [aviso]);

  if (!aviso) return null;
  const faltan = aviso.campos || [];
  const cerrar = () => {
    const primero = faltan.length && document.querySelector(`[name="${faltan[0]}"]`);
    setAviso(null);
    if (primero) setTimeout(() => primero.focus(), 0);
  };

  return (
    <div className="aviso-velo" role="presentation" onClick={cerrar}>
      <div className="aviso" role="alertdialog" aria-modal="true" aria-labelledby="aviso-titulo" onClick={(e) => e.stopPropagation()}>
        <img src="/llavi-cara.png" alt="" width="56" height="56" />
        <h2 id="aviso-titulo">{faltan.length ? 'Te falta un dato' : 'Revisa esto'}</h2>
        <p>{aviso.mensaje}</p>
        {faltan.length > 1 && (
          <ul>{faltan.map((c) => <li key={c}>{NOMBRES[c] || c}</li>)}</ul>
        )}
        <button ref={boton} className="boton" onClick={cerrar}>Entendido</button>
      </div>
    </div>
  );
}
