package cl.garantiaviva.api;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Días hábiles y bloques de visita. Los maestros trabajan de lunes a viernes,
 * 9:00 a 17:30, en visitas de una hora separadas por el traslado: 9, 11, 13 y 15 h.
 * Los feriados salen de la tabla feriados (API pública de feriados de Chile).
 */
final class Calendario {
    static final ZoneId CHILE = ZoneId.of("America/Santiago");
    static final List<LocalTime> BLOQUES = List.of(LocalTime.of(9, 0), LocalTime.of(11, 0), LocalTime.of(13, 0), LocalTime.of(15, 0));
    static final int DURACION_MIN = 60;

    private final Db db;

    Calendario(Db db) {
        this.db = db;
    }

    static LocalDateTime ahora() {
        return LocalDateTime.now(CHILE);
    }

    static LocalDate hoy() {
        return LocalDate.now(CHILE);
    }

    Set<LocalDate> feriados(LocalDate desde, LocalDate hasta) {
        Set<LocalDate> r = new HashSet<>();
        for (Map<String, Object> f : db.lista("select fecha from feriados where fecha between ?::date and ?::date",
                desde.toString(), hasta.toString())) {
            r.add(LocalDate.parse((String) f.get("fecha")));
        }
        return r;
    }

    String feriado(LocalDate dia) {
        Map<String, Object> f = db.uno("select nombre from feriados where fecha = ?::date", dia.toString());
        return f == null ? null : (String) f.get("nombre");
    }

    static boolean finDeSemana(LocalDate d) {
        return d.getDayOfWeek() == DayOfWeek.SATURDAY || d.getDayOfWeek() == DayOfWeek.SUNDAY;
    }

    boolean habil(LocalDate d) {
        return !finDeSemana(d) && feriado(d) == null;
    }

    /** Primer día hábil estrictamente después de {@code d}. */
    LocalDate siguienteHabil(LocalDate d) {
        return siguienteHabil(d, feriados(d, d.plusDays(30)));
    }

    /** Primer día después de {@code d} que no es sábado, domingo ni feriado. */
    static LocalDate siguienteHabil(LocalDate d, Set<LocalDate> feriados) {
        LocalDate x = d.plusDays(1);
        while (finDeSemana(x) || feriados.contains(x)) x = x.plusDays(1);
        return x;
    }

    /**
     * Bloques libres por maestro desde {@code desde}, durante {@code dias} días hábiles.
     * Respeta la disponibilidad que marcó cada maestro, los feriados y las visitas ya tomadas.
     */
    List<Map<String, Object>> bloquesLibres(String maestroId, LocalDateTime desde, int dias) {
        LocalDate inicio = desde.toLocalDate();
        LocalDate fin = inicio.plusDays(dias * 2L + 10);
        Set<LocalDate> fer = feriados(inicio, fin);

        Set<String> disponibles = new HashSet<>();
        for (Map<String, Object> d : db.lista("select maestro_id, dia_semana, to_char(hora, 'HH24:MI') as hora from disponibilidad_maestro"
                + " where (?::text is null or maestro_id = ?)", maestroId, maestroId)) {
            disponibles.add(d.get("maestroId") + "|" + d.get("diaSemana") + "|" + d.get("hora"));
        }
        Set<String> ocupados = new HashSet<>();
        for (Map<String, Object> v : db.lista("select maestro_id, fecha, to_char(hora, 'HH24:MI') as hora from visitas"
                + " where estado in ('propuesta','agendada','realizada') and fecha between ?::date and ?::date",
                inicio.toString(), fin.toString())) {
            ocupados.add(v.get("maestroId") + "|" + v.get("fecha") + "|" + v.get("hora"));
        }
        List<Map<String, Object>> maestros = db.lista("select id, nombre, especialidad from usuarios where rol = 'maestro' and activo"
                + " and (?::text is null or id = ?) order by id", maestroId, maestroId);

        List<Map<String, Object>> r = new ArrayList<>();
        int contados = 0;
        for (LocalDate d = inicio; contados < dias && !d.isAfter(fin); d = d.plusDays(1)) {
            if (finDeSemana(d) || fer.contains(d)) continue;
            contados++;
            for (LocalTime h : BLOQUES) {
                if (d.atTime(h).isBefore(desde)) continue;
                String hora = h.toString();
                for (Map<String, Object> m : maestros) {
                    String id = (String) m.get("id");
                    if (!disponibles.contains(id + "|" + d.getDayOfWeek().getValue() + "|" + hora)) continue;
                    if (ocupados.contains(id + "|" + d + "|" + hora)) continue;
                    Map<String, Object> b = new LinkedHashMap<>();
                    b.put("fecha", d.toString());
                    b.put("hora", hora);
                    b.put("maestroId", id);
                    b.put("maestro", m.get("nombre"));
                    b.put("especialidad", m.get("especialidad"));
                    r.add(b);
                }
            }
        }
        return r;
    }

    /** Primer bloque libre a partir de un momento, prefiriendo los maestros indicados (en orden). */
    Map<String, Object> primerBloque(LocalDateTime desde, List<String> preferidos) {
        List<Map<String, Object>> libres = bloquesLibres(null, desde, 10);
        for (Map<String, Object> b : libres) {
            // Mismo día y hora: gana el maestro con la especialidad que calza
            String clave = b.get("fecha") + " " + b.get("hora");
            for (String p : preferidos) {
                for (Map<String, Object> x : libres) {
                    if ((x.get("fecha") + " " + x.get("hora")).equals(clave) && p.equals(x.get("maestroId"))) return x;
                }
            }
            return b;
        }
        return null;
    }
}
