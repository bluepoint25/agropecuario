import { api } from '../../api/client.js';
import { useAuth } from '../../auth/AuthProvider.jsx';
import { useCarga } from '../../lib/useCarga.js';
import { Estado, Kpi, Pagina } from '../../components/ui.jsx';

export default function Desempeno() {
  const { usuario } = useAuth();
  const { datos, error, cargando } = useCarga(async () => {
    const [ordenes, proveedores] = await Promise.all([api.ordenes(), api.proveedores()]);
    return { ordenes, yo: proveedores.find((p) => p.id === usuario.empresaId) };
  }, [usuario.empresaId]);

  return (
    <Pagina titulo="Mi desempeño" subtitulo="Cómo te ve la inmobiliaria.">
      <Estado cargando={cargando} error={error}>
        {datos && (
          <div className="kpis">
            <Kpi etiqueta="Órdenes abiertas" valor={datos.ordenes.filter((o) => o.estado !== 'cerrada').length} />
            <Kpi etiqueta="Órdenes cerradas" valor={datos.ordenes.filter((o) => o.estado === 'cerrada').length} />
            <Kpi etiqueta="Días promedio de cierre" valor={datos.yo?.diasPromedioCierre ?? '—'} />
            <Kpi etiqueta="Reaperturas" valor={datos.yo?.reaperturas ?? '—'} nota="trabajos que volvieron a fallar" />
          </div>
        )}
      </Estado>
    </Pagina>
  );
}
