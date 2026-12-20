import { useCallback, useEffect, useState } from 'react';

// Carga datos de la API con estado de carga/error y una función para recargar.
// `cadaMs` refresca solo (útil para ver aparecer la decisión del asistente).
export function useCarga(fn, deps = [], cadaMs = 0) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(null);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    try {
      setError(null);
      setDatos(await fn());
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    recargar();
    if (!cadaMs) return undefined;
    const t = setInterval(recargar, cadaMs);
    return () => clearInterval(t);
  }, [recargar, cadaMs]);

  return { datos, error, cargando, recargar };
}
