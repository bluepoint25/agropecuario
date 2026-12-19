package cl.garantiaviva.api;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;

/**
 * Regla en código para urgencias: no depende del modelo. "Se rompió la llave y es
 * sábado" queda urgente aunque el agente esté caído. El agente puede además marcarla.
 */
final class Urgencia {
    private Urgencia() {
    }

    private static final List<String> SENALES = List.of(
            "se rompio", "se quebro", "rompio", "quebro", "reventó", "revento", "fuga", "sin agua", "no hay agua",
            "sin luz", "no hay luz", "inunda", "olor a gas", "huele a gas", "cortocircuito", "corto circuito", "chispa",
            "se cayo", "derrumb", "no corta el agua", "sale mucha agua", "chorro", "incendio", "humo");

    private static final List<String> AGUA = List.of("agua", "llave", "caneria", "fuga", "bano", "wc", "lavaplatos",
            "lavamanos", "ducha", "calefont", "gas", "desague", "inunda", "chorro", "termo");
    private static final List<String> ELECTRICIDAD = List.of("luz", "enchufe", "electric", "corto", "tablero", "chispa",
            "automatico", "ampolleta", "humo");

    static String normalizar(String s) {
        String n = Normalizer.normalize(s == null ? "" : s, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return n.toLowerCase(Locale.ROOT);
    }

    /** Motivo de la urgencia, o null si el reclamo no es urgente. */
    static String motivo(String descripcion) {
        String t = normalizar(descripcion);
        for (String s : SENALES) {
            if (t.contains(normalizar(s))) return "Contiene \"" + s + "\": falla que no puede esperar";
        }
        return null;
    }

    /** Palabra con que se busca la especialidad del maestro adecuado. */
    static String especialidad(String descripcion) {
        String t = normalizar(descripcion);
        for (String s : ELECTRICIDAD) if (t.contains(s)) return "electric";
        for (String s : AGUA) if (t.contains(s)) return "gasfit";
        return "terminac";
    }
}
