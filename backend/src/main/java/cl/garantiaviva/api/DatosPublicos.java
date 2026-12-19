package cl.garantiaviva.api;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.javalin.Javalin;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import static cl.garantiaviva.api.App.rol;

/**
 * Datos públicos de Chile que alimentan la plataforma:
 * <ul>
 *   <li>Feriados legales (api.boostr.cl): días hábiles de la agenda y urgencias.</li>
 *   <li>Valor UF del día (mindicador.cl, fuente Banco Central): arriendos en UF.</li>
 *   <li>Permisos de edificación de Coquimbo (datos.gob.cl, licencia PDDL): propiedades
 *       con su ROL SII, fecha y descripción. No se guardan nombres de personas.</li>
 *   <li>Licitaciones de Mercado Público (ChileCompra), si hay ticket.</li>
 * </ul>
 * Cada respuesta buena se guarda en datos_publicos: si una API se cae, se usa la copia.
 * Las personas (clientes, arrendatarios, maestros) son ficticias.
 */
final class DatosPublicos {
    static final String URL_FERIADOS = "https://api.boostr.cl/holidays/%d.json";
    static final String URL_UF = "https://mindicador.cl/api/uf";
    static final String URL_PERMISOS = "https://datos.gob.cl/dataset/08ae3a64-b888-4559-a257-b0698c1caa16/resource/"
            + "68f5df41-5910-4ac5-8a32-fc38e79284ca/download/permiso-edificacion-1-sem.-2019-csv.csv";
    static final String URL_MERCADO_PUBLICO = "https://api.mercadopublico.cl/servicios/v1/publico/licitaciones.json?estado=activas&ticket=";

    private static final String[] CLAVES_LICITACION = {"mantenci", "reparaci", "gasfit", "electric", "vivienda", "postventa"};

    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NORMAL).build();
    private final Db db;
    private final ObjectMapper json;
    private final Arriendos arriendos;
    private final String ticketMercadoPublico;
    private final String telefonoDemo;

    DatosPublicos(Db db, ObjectMapper json, Arriendos arriendos, Map<String, String> env) {
        this.db = db;
        this.json = json;
        this.arriendos = arriendos;
        this.ticketMercadoPublico = env.get("MERCADOPUBLICO_TICKET");
        this.telefonoDemo = env.get("DEMO_TELEFONO_CLIENTE");
    }

    void registrar(Javalin app) {
        app.post("/api/datos/importar", ctx -> {
            rol(ctx, "superadmin");
            Map<String, Object> r = importarTodo();
            ctx.json(r);
        });
        app.get("/api/datos/fuentes", ctx -> {
            rol(ctx, "admin", "inmobiliaria");
            Map<String, Object> r = new LinkedHashMap<>();
            r.put("fuentes", db.lista("select fuente, url, registros, obtenido_en from datos_publicos order by fuente"));
            r.put("uf", arriendos.uf());
            r.put("proximosFeriados", db.lista("select fecha, nombre, irrenunciable from feriados where fecha >= current_date"
                    + " order by fecha limit 6"));
            r.put("propiedadesPublicas", db.uno("select count(*) as total from viviendas where fuente = 'datos.gob.cl'"));
            Map<String, Object> lic = db.uno("select contenido from datos_publicos where fuente = 'mercadopublico'");
            r.put("licitaciones", lic == null ? List.of() : lic.get("contenido"));
            r.put("mercadoPublico", ticketMercadoPublico == null || ticketMercadoPublico.isBlank() ? "sin ticket" : "con ticket");
            ctx.json(r);
        });
    }

    // ---------------------------------------------------------------- importar

    /** Trae todas las fuentes. Una fuente caída no frena a las demás. */
    Map<String, Object> importarTodo() {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("feriados", intentar(this::importarFeriados));
        r.put("uf", intentar(this::importarUf));
        r.put("permisos", intentar(this::importarPermisos));
        if (ticketMercadoPublico != null && !ticketMercadoPublico.isBlank()) r.put("mercadopublico", intentar(this::importarLicitaciones));
        return r;
    }

    private interface Fuente {
        Object traer() throws Exception;
    }

    private static Object intentar(Fuente f) {
        try {
            return f.traer();
        } catch (Exception e) {
            return Map.of("error", String.valueOf(e.getMessage()), "usa", "copia guardada");
        }
    }

    private String get(String url) throws Exception {
        HttpRequest req = HttpRequest.newBuilder(URI.create(url)).timeout(Duration.ofSeconds(20))
                .header("User-Agent", "garantia-viva/1.0").header("Accept", "application/json, text/csv, */*").GET().build();
        HttpResponse<byte[]> res = http.send(req, HttpResponse.BodyHandlers.ofByteArray());
        if (res.statusCode() / 100 != 2) throw new IllegalStateException(url.replaceAll("ticket=.*", "ticket=…") + " respondió " + res.statusCode());
        String utf8 = new String(res.body(), StandardCharsets.UTF_8);
        return utf8.indexOf('\uFFFD') >= 0 ? new String(res.body(), StandardCharsets.ISO_8859_1) : utf8;
    }

    private void guardarCopia(String fuente, String url, Object contenido, int registros) {
        db.ejecutar("insert into datos_publicos (fuente, url, contenido, registros, obtenido_en) values (?, ?, ?::jsonb, ?, now())"
                + " on conflict (fuente) do update set url = excluded.url, contenido = excluded.contenido,"
                + " registros = excluded.registros, obtenido_en = now()", fuente, url, contenido, registros);
    }

    Object importarFeriados() throws Exception {
        int anio = Calendario.hoy().getYear();
        List<Map<String, Object>> todos = new ArrayList<>();
        for (int a = anio; a <= anio + 1; a++) {
            String url = String.format(URL_FERIADOS, a);
            JsonNode raiz = json.readTree(get(url));
            JsonNode data = raiz.has("data") ? raiz.get("data") : raiz;
            for (JsonNode f : data) {
                String fecha = f.path("date").asText(null);
                if (fecha == null || !fecha.matches("\\d{4}-\\d{2}-\\d{2}")) continue;
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("fecha", fecha);
                m.put("nombre", f.path("title").asText("Feriado"));
                m.put("irrenunciable", f.path("inalienable").asBoolean(false));
                todos.add(m);
            }
        }
        if (todos.isEmpty()) throw new IllegalStateException("La API de feriados no trajo datos");
        cargarFeriados(todos);
        guardarCopia("feriados", String.format(URL_FERIADOS, anio), todos, todos.size());
        return Map.of("registros", todos.size());
    }

    @SuppressWarnings("unchecked")
    private void cargarFeriados(List<Map<String, Object>> todos) {
        db.tx(() -> {
            for (Map<String, Object> f : todos) {
                db.ejecutar("insert into feriados (fecha, nombre, irrenunciable, fuente) values (?::date, ?, ?, 'api.boostr.cl')"
                        + " on conflict (fecha) do update set nombre = excluded.nombre, irrenunciable = excluded.irrenunciable",
                        f.get("fecha"), f.get("nombre"), f.get("irrenunciable"));
            }
            return null;
        });
    }

    Object importarUf() throws Exception {
        JsonNode raiz = json.readTree(get(URL_UF));
        List<Map<String, Object>> serie = new ArrayList<>();
        for (JsonNode p : raiz.path("serie")) {
            String fecha = p.path("fecha").asText("");
            if (fecha.length() < 10 || !p.has("valor")) continue;
            // mindicador entrega la fecha a medianoche de Chile expresada en UTC
            LocalDate dia = java.time.Instant.parse(fecha).atZone(Calendario.CHILE).toLocalDate();
            serie.add(Map.of("fecha", dia.toString(), "valor", p.get("valor").asDouble()));
            if (serie.size() >= 31) break;
        }
        if (serie.isEmpty()) throw new IllegalStateException("La API de la UF no trajo datos");
        cargarUf(serie);
        guardarCopia("uf", URL_UF, serie, serie.size());
        return Map.of("registros", serie.size(), "hoy", serie.get(0));
    }

    private void cargarUf(List<Map<String, Object>> serie) {
        db.tx(() -> {
            for (Map<String, Object> p : serie) {
                db.ejecutar("insert into indicadores (codigo, fecha, valor, fuente) values ('uf', ?::date, ?, 'mindicador.cl')"
                        + " on conflict (codigo, fecha) do update set valor = excluded.valor", p.get("fecha"), p.get("valor"));
            }
            return null;
        });
    }

    /** Permisos de edificación: solo ROL SII, fecha y descripción de la obra (sin nombres de personas). */
    Object importarPermisos() throws Exception {
        String csv = get(URL_PERMISOS);
        String[] lineas = csv.split("\\r?\\n");
        if (lineas.length < 2) throw new IllegalStateException("CSV de permisos vacío");
        String[] cab = lineas[0].split(";", -1);
        int iRol = columna(cab, "rol"), iFecha = columna(cab, "fecha"), iDesc = columna(cab, "descrip");
        if (iRol < 0 || iFecha < 0 || iDesc < 0) throw new IllegalStateException("El CSV cambió de columnas");
        List<Map<String, Object>> filas = new ArrayList<>();
        for (int i = 1; i < lineas.length; i++) {
            String[] c = lineas[i].split(";", -1);
            if (c.length <= Math.max(iRol, Math.max(iFecha, iDesc))) continue;
            String rolSii = c[iRol].trim(), desc = c[iDesc].trim().replaceAll("\\s+", " ");
            LocalDate fecha = fecha(c[iFecha].trim());
            if (rolSii.isEmpty() || desc.isEmpty() || fecha == null) continue;
            String d = desc.toLowerCase(Locale.ROOT);
            if (!(d.contains("vivienda") || d.contains("casa") || d.contains("departamento") || d.contains("habitacional"))) continue;
            Map<String, Object> f = new LinkedHashMap<>();
            f.put("rolSii", rolSii);
            f.put("fecha", fecha.toString());
            f.put("descripcion", desc.length() > 160 ? desc.substring(0, 160) : desc);
            f.put("m2", m2(desc));
            filas.add(f);
        }
        if (filas.isEmpty()) throw new IllegalStateException("El CSV no trajo permisos de vivienda");
        guardarCopia("permisos_coquimbo", URL_PERMISOS, filas, filas.size());
        return Map.of("registros", filas.size());
    }

    private static int columna(String[] cab, String parte) {
        for (int i = 0; i < cab.length; i++) {
            String n = cab[i].toLowerCase(Locale.ROOT).replace("\uFEFF", "");
            if (n.contains(parte) && !n.contains("nombre")) return i;
        }
        return -1;
    }

    private static LocalDate fecha(String s) {
        for (String p : new String[]{"dd-MM-yyyy", "dd/MM/yyyy", "yyyy-MM-dd", "d-M-yyyy", "d/M/yyyy"}) {
            try {
                return LocalDate.parse(s.length() > 10 ? s.substring(0, 10) : s, DateTimeFormatter.ofPattern(p));
            } catch (Exception ignorar) {
                // siguiente formato
            }
        }
        return null;
    }

    /** Si la descripción trae la superficie ("85,5 m2") se usa; si no, se estima. */
    private static Integer m2(String desc) {
        var m = java.util.regex.Pattern.compile("(\\d{2,4})(?:[.,]\\d+)?\\s*(m2|mt2|m²|mts)", java.util.regex.Pattern.CASE_INSENSITIVE).matcher(desc);
        if (m.find()) {
            int v = Integer.parseInt(m.group(1));
            if (v >= 25 && v <= 400) return v;
        }
        return null;
    }

    Object importarLicitaciones() throws Exception {
        String url = URL_MERCADO_PUBLICO + URLEncoder.encode(ticketMercadoPublico, StandardCharsets.UTF_8);
        JsonNode raiz = json.readTree(get(url));
        if (raiz.has("Codigo") && !raiz.has("Listado")) throw new IllegalStateException("Mercado Público: " + raiz.path("Mensaje").asText());
        List<Map<String, Object>> lic = new ArrayList<>();
        for (JsonNode l : raiz.path("Listado")) {
            String nombre = l.path("Nombre").asText("");
            String n = nombre.toLowerCase(Locale.ROOT);
            boolean sirve = false;
            for (String k : CLAVES_LICITACION) sirve |= n.contains(k);
            if (!sirve) continue;
            lic.add(Map.of("codigo", l.path("CodigoExterno").asText(""), "nombre", nombre, "cierre", l.path("FechaCierre").asText("")));
            if (lic.size() >= 25) break;
        }
        guardarCopia("mercadopublico", URL_MERCADO_PUBLICO.replace("&ticket=", ""), lic, lic.size());
        return Map.of("registros", lic.size());
    }

    // ------------------------------------------------------- armar la demo

    /**
     * Después del reinicio: carga feriados y UF (de la API o de la copia), crea propiedades
     * a partir de los permisos de edificación y les asigna arrendatarios, cobros y visitas.
     */
    @SuppressWarnings("unchecked")
    void armarDemo() {
        asegurarDatos();
        List<Map<String, Object>> permisos = copia("permisos_coquimbo");

        db.tx(() -> {
            if (telefonoDemo != null && !telefonoDemo.isBlank()) {
                db.ejecutar("update usuarios set telefono = ? where id = 'u-cliente'", telefonoDemo.trim());
            }
            // Personas ficticias: otro propietario y una arrendataria
            db.ejecutar("insert into usuarios (id, nombre, email, rol, telefono) values"
                    + " ('u-arrendataria-2', 'Javiera Muñoz', 'arrendataria2@demo.cl', 'arrendatario', null),"
                    + " ('u-cliente-2', 'Rodrigo Pizarro', 'cliente2@demo.cl', 'cliente', null) on conflict (id) do nothing");

            int n = 0;
            for (Map<String, Object> p : permisos) {
                if (n >= 6) break;
                n++;
                String id = "viv-pub-" + n;
                LocalDate permiso = LocalDate.parse((String) p.get("fecha"));
                // Recepción municipal estimada: ~18 meses después del permiso
                LocalDate recepcion = permiso.plusMonths(18);
                Integer m2 = (Integer) p.get("m2");
                int sup = m2 != null ? m2 : 55 + (Math.abs(((String) p.get("rolSii")).hashCode()) % 45);
                String propietario = n <= 2 ? "u-cliente" : (n <= 4 ? "u-cliente-2" : null);
                String nombreProp = n <= 2 ? "Matías Fuentes" : (n <= 4 ? "Rodrigo Pizarro" : null);
                db.ejecutar("insert into viviendas (id, proyecto_id, proyecto_nombre, codigo, direccion, fecha_recepcion, propietario,"
                        + " propietario_id, comuna, region, rol_sii, m2, fuente, equipos) values (?, 'proy-coquimbo',"
                        + " 'Permisos Coquimbo 2019', ?, ?, ?::date, ?, ?, 'Coquimbo', 'Coquimbo', ?, ?, 'datos.gob.cl', ?::jsonb)"
                        + " on conflict (id) do nothing", id, "Casa ROL " + p.get("rolSii"),
                        "Coquimbo · ROL SII " + p.get("rolSii") + " · " + p.get("descripcion"), recepcion.toString(), nombreProp,
                        propietario, p.get("rolSii"), sup, List.of(Map.of("tipo", "calefont", "marca", "Splendid", "instaladoEn",
                                recepcion.toString())));
            }
            return null;
        });

        // Arriendos en UF y cobros de los últimos meses
        YearMonth mes = YearMonth.now(Calendario.CHILE);
        arrendar("viv-pub-1", "u-arrendatario", "Diego Soto", 12.5, 5);
        arrendar("viv-pub-2", "u-arrendataria-2", "Javiera Muñoz", 14.0, 10);
        arrendar("viv-pub-3", null, null, 0, 0);
        for (String v : List.of("viv-504", "viv-pub-1", "viv-pub-2", "viv-pub-3")) {
            for (int i = 3; i >= 0; i--) {
                try {
                    arriendos.generarCobros(v, mes.minusMonths(i));
                } catch (RuntimeException e) {
                    System.err.println("cobros de " + v + ": " + e.getMessage());
                }
            }
        }
        // Meses anteriores pagados; el mes pasado Diego dejó el arriendo y la luz atrasados
        db.ejecutar("update cobros set pagado_en = (vence - 2)::timestamptz, medio_pago = 'transferencia', ref_pago = 'HIST-' || id"
                + " where periodo < ?::date and pagado_en is null"
                + " and not (vivienda_id = 'viv-pub-1' and tipo in ('arriendo','luz') and periodo = ?::date)",
                mes.atDay(1).toString(), mes.minusMonths(1).atDay(1).toString());

        visitasDemo();
    }

    private void arrendar(String vivienda, String arrendatarioId, String nombre, double uf, int dia) {
        if (arrendatarioId == null) return;
        if (db.uno("select 1 as ok from viviendas where id = ?", vivienda) == null) return;
        db.ejecutar("insert into arriendos (vivienda_id, arrendatario_id, monto_uf, dia_pago, inicio) values (?, ?, ?, ?, current_date - 120)"
                + " on conflict do nothing", vivienda, arrendatarioId, uf, dia);
        db.ejecutar("update viviendas set arrendatario = ? where id = ?", nombre, vivienda);
    }

    /** Una visita ya realizada (historial) y una próxima, para que la agenda no parta vacía. */
    private void visitasDemo() {
        Calendario cal = new Calendario(db);
        LocalDate hoy = Calendario.hoy();
        LocalDate antes = hoy.minusDays(7);
        while (!cal.habil(antes)) antes = antes.minusDays(1);
        LocalDate despues = cal.siguienteHabil(hoy.plusDays(1));
        db.ejecutar("insert into visitas (vivienda_id, maestro_id, cliente_id, fecha, hora, estado, direccion, unidad, telefono, notas,"
                + " creada_por, realizada_en, confirmacion_cliente) values ('viv-504', 'u-maestro-3', 'u-cliente', ?::date, '11:00',"
                + " 'realizada', 'Av. Los Aromos 1200, Ñuñoa', 'Torre A - 504', null, 'Ajuste de puerta de closet', 'u-cliente', now() - interval '7 days',"
                + " 'confirmada') on conflict do nothing", antes.toString());
        if (db.uno("select 1 as ok from viviendas where id = 'viv-pub-1'") == null) return;
        db.ejecutar("insert into visitas (vivienda_id, maestro_id, cliente_id, fecha, hora, estado, direccion, unidad, notas, creada_por)"
                + " values ('viv-pub-1', 'u-maestro-1', 'u-cliente', ?::date, ?::time, 'agendada', 'Coquimbo', 'Casa', 'Revisión de calefont',"
                + " 'u-cliente') on conflict do nothing", despues.toString(), LocalTime.of(9, 0).toString());
    }

    /** Si no hay feriados o UF cargados (o están viejos), los trae; si la API falla, usa la copia guardada. */
    @SuppressWarnings("unchecked")
    void asegurarDatos() {
        Map<String, Object> f = db.uno("select count(*) as n from feriados where fecha >= current_date");
        if (f == null || ((Number) f.get("n")).intValue() == 0) {
            if (intentar(this::importarFeriados) instanceof Map<?, ?> m && m.containsKey("error")) {
                List<Map<String, Object>> c = copia("feriados");
                if (!c.isEmpty()) cargarFeriados(c);
            }
        }
        Map<String, Object> uf = db.uno("select count(*) as n from indicadores where codigo = 'uf' and fecha >= current_date - 3");
        if (uf == null || ((Number) uf.get("n")).intValue() == 0) {
            if (intentar(this::importarUf) instanceof Map<?, ?> m && m.containsKey("error")) {
                List<Map<String, Object>> c = copia("uf");
                if (!c.isEmpty()) cargarUf(c);
            }
        }
        if (db.uno("select 1 as ok from datos_publicos where fuente = 'permisos_coquimbo'") == null) intentar(this::importarPermisos);
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> copia(String fuente) {
        Map<String, Object> r = db.uno("select contenido from datos_publicos where fuente = ?", fuente);
        if (r == null || !(r.get("contenido") instanceof List<?> l)) return List.of();
        return (List<Map<String, Object>>) l;
    }
}
