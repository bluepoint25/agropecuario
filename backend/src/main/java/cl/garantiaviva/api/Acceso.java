package cl.garantiaviva.api;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import static cl.garantiaviva.api.App.Usuario;

/** Qué viviendas ve cada persona: el cliente las suyas, el arrendatario la que arrienda, el maestro las de sus visitas. */
final class Acceso {
    private Acceso() {
    }

    static List<String> viviendas(Db db, Usuario u) {
        String sql = switch (u.rol()) {
            case "cliente", "propietario" -> "select id from viviendas where id = ? or propietario_id = ? order by id";
            case "arrendatario" -> "select vivienda_id as id from arriendos where arrendatario_id = ? and activo";
            case "maestro" -> "select distinct vivienda_id as id from visitas where maestro_id = ? and vivienda_id is not null";
            default -> null;
        };
        List<String> r = new ArrayList<>();
        if (sql == null) return r;
        Object[] p = "cliente".equals(u.rol()) || "propietario".equals(u.rol())
                ? new Object[]{u.viviendaId(), u.id()} : new Object[]{u.id()};
        for (Map<String, Object> f : db.lista(sql, p)) r.add((String) f.get("id"));
        return r;
    }

    /** Literal de arreglo de Postgres para usar con ?::text[] (los ids solo tienen letras, números y guiones). */
    static String arreglo(List<String> ids) {
        StringBuilder sb = new StringBuilder("{");
        for (String id : ids) {
            if (!id.matches("[A-Za-z0-9_-]+")) continue;
            if (sb.length() > 1) sb.append(',');
            sb.append(id);
        }
        return sb.append('}').toString();
    }

    /** Roles que solo ven sus propias viviendas. */
    static boolean restringido(Usuario u) {
        return List.of("cliente", "propietario", "arrendatario", "maestro").contains(u.rol());
    }
}
