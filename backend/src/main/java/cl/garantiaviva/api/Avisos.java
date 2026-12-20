package cl.garantiaviva.api;

import com.fasterxml.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Avisos a personas: WhatsApp, SMS y llamada (Twilio) y correo (Resend).
 * Sin credenciales el aviso queda registrado como "simulada": la demo funciona
 * igual y se ve en la bitácora de notificaciones. Con credenciales sale de verdad.
 */
final class Avisos {
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private final Db db;
    private final ObjectMapper json;
    private final String twilioSid;
    private final String twilioToken;
    private final String twilioDesde;
    private final String twilioWhatsapp;
    private final String resendKey;
    private final String correoDesde;
    private final String urlPublica;

    Avisos(Db db, ObjectMapper json, Map<String, String> env) {
        this.db = db;
        this.json = json;
        this.twilioSid = env.get("TWILIO_ACCOUNT_SID");
        this.twilioToken = env.get("TWILIO_AUTH_TOKEN");
        this.twilioDesde = env.get("TWILIO_FROM_NUMBER");
        this.twilioWhatsapp = env.getOrDefault("TWILIO_WHATSAPP_FROM", "whatsapp:+14155238886");
        this.resendKey = env.get("RESEND_API_KEY");
        this.correoDesde = env.getOrDefault("CORREO_DESDE", "Garantía Viva <onboarding@resend.dev>");
        this.urlPublica = env.getOrDefault("URL_PUBLICA", "https://garantia-viva.vercel.app").replaceAll("/+$", "");
    }

    boolean twilioListo() {
        return lleno(twilioSid) && lleno(twilioToken);
    }

    boolean correoListo() {
        return lleno(resendKey);
    }

    Map<String, Object> estado() {
        Map<String, Object> r = new LinkedHashMap<>();
        r.put("whatsapp", twilioListo() ? "twilio" : "simulado");
        r.put("sms", twilioListo() && lleno(twilioDesde) ? "twilio" : "simulado");
        r.put("llamada", twilioListo() && lleno(twilioDesde) ? "twilio" : "simulado");
        r.put("email", correoListo() ? "resend" : "simulado");
        return r;
    }

    private static boolean lleno(String s) {
        return s != null && !s.isBlank();
    }

    /** Envía el mismo aviso por varios canales a un usuario. Nunca lanza: un aviso fallido no rompe la operación. */
    void aUsuario(String usuarioId, List<String> canales, String asunto, String mensaje, String visitaId, String cobroId) {
        if (usuarioId == null) return;
        Map<String, Object> u = db.uno("select id, email, telefono from usuarios where id = ?", usuarioId);
        if (u == null) return;
        for (String canal : canales) {
            String destino = "email".equals(canal) ? (String) u.get("email") : (String) u.get("telefono");
            enviar(canal, destino, usuarioId, asunto, mensaje, visitaId, cobroId);
        }
    }

    String enviar(String canal, String destino, String usuarioId, String asunto, String mensaje, String visitaId, String cobroId) {
        String estado = "simulada";
        String proveedor = null;
        String ref = null;
        String detalle = null;
        try {
            if (destino == null || destino.isBlank()) {
                detalle = "Sin " + ("email".equals(canal) ? "correo" : "teléfono") + " registrado: aviso simulado";
            } else if (("whatsapp".equals(canal) || "sms".equals(canal)) && twilioListo()
                    && ("whatsapp".equals(canal) || lleno(twilioDesde))) {
                proveedor = "twilio";
                String to = "whatsapp".equals(canal) ? "whatsapp:" + e164(destino) : e164(destino);
                String from = "whatsapp".equals(canal) ? twilioWhatsapp : twilioDesde;
                Map<?, ?> r = twilio("Messages.json", Map.of("To", to, "From", from, "Body", mensaje));
                ref = String.valueOf(r.get("sid"));
                estado = "enviada";
            } else if ("email".equals(canal) && correoDemo(destino)) {
                detalle = "Correo de una cuenta de demostración: aviso simulado";
            } else if ("email".equals(canal) && correoListo()) {
                proveedor = "resend";
                ref = correo(destino, asunto == null ? "PostLlave" : asunto, mensaje);
                estado = "enviada";
            }
        } catch (Exception e) {
            estado = "fallida";
            detalle = e.getMessage();
            System.err.println("aviso " + canal + " falló: " + e.getMessage());
        }
        Map<String, Object> n = db.uno("insert into notificaciones (canal, destino, usuario_id, asunto, mensaje, estado, proveedor,"
                + " ref_externa, detalle, visita_id, cobro_id) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) returning id",
                canal, enmascarar(destino), usuarioId, asunto, mensaje, estado, proveedor, ref, detalle, visitaId, cobroId);
        return (String) n.get("id");
    }

    /**
     * Correo con el enlace para crear una contraseña nueva. El registro de avisos guarda
     * un texto sin el enlace: quien vea "Mensajes enviados" no puede usarlo.
     */
    void enlaceRecuperacion(String usuarioId, String email, String token) {
        String enlace = urlPublica + "/restablecer?token=" + token;
        String texto = "Hola. Pediste crear una contraseña nueva para PostLlave.\n\nEntra a este enlace (vence en 30 minutos):\n"
                + enlace + "\n\nSi no fuiste tú, ignora este correo: tu contraseña actual sigue funcionando.";
        String estado = "simulada";
        String proveedor = null;
        String ref = null;
        String detalle = null;
        try {
            if (correoDemo(email)) {
                detalle = "Correo de una cuenta de demostración: aviso simulado";
            } else if (correoListo()) {
                proveedor = "resend";
                ref = correo(email, "Crea tu contraseña nueva de PostLlave", texto);
                estado = "enviada";
            }
        } catch (Exception e) {
            estado = "fallida";
            detalle = e.getMessage();
        }
        db.uno("insert into notificaciones (canal, destino, usuario_id, asunto, mensaje, estado, proveedor, ref_externa, detalle)"
                + " values ('email', ?, ?, 'Recuperar contraseña', 'Enlace para crear una contraseña nueva (oculto)', ?, ?, ?, ?) returning id",
                enmascarar(email), usuarioId, estado, proveedor, ref, detalle);
    }

    /**
     * Llamada de confirmación: "presione 1 para confirmar su visita". Twilio pide la
     * respuesta a /api/twilio/voz. Sin Twilio queda simulada y se confirma desde la app.
     */
    String llamarConfirmacion(Map<String, Object> visita, String telefono, String texto) {
        String visitaId = (String) visita.get("id");
        String usuarioId = (String) visita.get("clienteId");
        if (telefono == null || telefono.isBlank() || !twilioListo() || !lleno(twilioDesde)) {
            return enviar("llamada", telefono, usuarioId, "Confirmación de visita", texto + " (llamada simulada)", visitaId, null);
        }
        String accion = urlPublica + "/api/twilio/voz?visita=" + visitaId;
        String twiml = "<Response><Gather numDigits=\"1\" timeout=\"8\" action=\"" + xml(accion) + "\" method=\"POST\">"
                + "<Say language=\"es-MX\">" + xml(texto) + " Presione 1 para confirmar. Presione 2 si necesita cambiar la hora.</Say>"
                + "</Gather><Say language=\"es-MX\">No recibimos respuesta. Le enviaremos un mensaje. Adiós.</Say></Response>";
        try {
            Map<?, ?> r = twilio("Calls.json", Map.of("To", e164(telefono), "From", twilioDesde, "Twiml", twiml));
            Map<String, Object> n = db.uno("insert into notificaciones (canal, destino, usuario_id, asunto, mensaje, estado, proveedor,"
                    + " ref_externa, visita_id) values ('llamada', ?, ?, 'Confirmación de visita', ?, 'enviada', 'twilio', ?, ?) returning id",
                    enmascarar(telefono), usuarioId, texto, String.valueOf(r.get("sid")), visitaId);
            return (String) n.get("id");
        } catch (Exception e) {
            return enviar("llamada", null, usuarioId, "Confirmación de visita", texto + " (falló la llamada: " + e.getMessage() + ")",
                    visitaId, null);
        }
    }

    private Map<?, ?> twilio(String recurso, Map<String, String> campos) throws Exception {
        StringBuilder form = new StringBuilder();
        for (var e : campos.entrySet()) {
            if (form.length() > 0) form.append('&');
            form.append(URLEncoder.encode(e.getKey(), StandardCharsets.UTF_8)).append('=')
                .append(URLEncoder.encode(e.getValue(), StandardCharsets.UTF_8));
        }
        String auth = Base64.getEncoder().encodeToString((twilioSid + ":" + twilioToken).getBytes(StandardCharsets.UTF_8));
        HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.twilio.com/2010-04-01/Accounts/" + twilioSid + "/" + recurso))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Basic " + auth)
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form.toString()))
                .build();
        HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
        Map<?, ?> r = json.readValue(res.body(), Map.class);
        if (res.statusCode() / 100 != 2) throw new IllegalStateException("Twilio " + res.statusCode() + ": " + r.get("message"));
        return r;
    }

    private String correo(String para, String asunto, String texto) throws Exception {
        Map<String, Object> cuerpo = Map.of("from", correoDesde, "to", List.of(para), "subject", asunto, "text", texto);
        HttpRequest req = HttpRequest.newBuilder(URI.create("https://api.resend.com/emails"))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + resendKey)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(cuerpo)))
                .build();
        HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
        if (res.statusCode() / 100 != 2) throw new IllegalStateException("Resend " + res.statusCode());
        return String.valueOf(json.readValue(res.body(), Map.class).get("id"));
    }

    /** Valida la firma X-Twilio-Signature de una devolución de llamada (HMAC-SHA1 con el auth token). */
    boolean firmaTwilioValida(String url, Map<String, String> params, String firma) {
        if (!twilioListo() || firma == null) return false;
        try {
            StringBuilder datos = new StringBuilder(url);
            for (var e : new TreeMap<>(params).entrySet()) datos.append(e.getKey()).append(e.getValue());
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(twilioToken.getBytes(StandardCharsets.UTF_8), "HmacSHA1"));
            String esperada = Base64.getEncoder().encodeToString(mac.doFinal(datos.toString().getBytes(StandardCharsets.UTF_8)));
            return MessageDigest.isEqual(esperada.getBytes(StandardCharsets.UTF_8), firma.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            return false;
        }
    }

    String urlPublica() {
        return urlPublica;
    }

    /** Las cuentas de ejemplo (@demo.cl) no tienen buzón real: su correo queda simulado. */
    static boolean correoDemo(String destino) {
        return destino != null && destino.toLowerCase(java.util.Locale.ROOT).endsWith("@demo.cl");
    }

    /** Normaliza un celular chileno a E.164 (+569XXXXXXXX). */
    static String e164(String t) {
        String d = t.replaceAll("[^0-9+]", "");
        if (d.startsWith("+")) return d;
        if (d.startsWith("56")) return "+" + d;
        if (d.length() == 9 && d.startsWith("9")) return "+56" + d;
        if (d.length() == 8) return "+569" + d;
        return "+" + d;
    }

    /** En la bitácora solo quedan los últimos dígitos del destino. */
    static String enmascarar(String destino) {
        if (destino == null) return null;
        if (destino.contains("@")) {
            int at = destino.indexOf('@');
            return destino.charAt(0) + "***" + destino.substring(at);
        }
        String d = destino.replaceAll("[^0-9]", "");
        return d.length() <= 4 ? "****" : "*****" + d.substring(d.length() - 4);
    }

    private static String xml(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;").replace("\"", "&quot;");
    }
}
