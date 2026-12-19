package cl.garantiaviva.api;

import com.fasterxml.jackson.databind.ObjectMapper;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;

/** Llamadas salientes: Supabase Storage (URLs firmadas) y el agente Ruby. */
final class Servicios {
    private static final String BUCKET = "archivos";
    private final HttpClient http = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1) // el proxy interno de bindings no acepta el upgrade h2c
            .connectTimeout(Duration.ofSeconds(10)).build();
    private final ObjectMapper json;
    private final String supabaseUrl;
    private final String serviceKey;
    private final String agenteUrl;
    private final String agenteToken;

    Servicios(ObjectMapper json, String supabaseUrl, String serviceKey, String agenteUrl, String agenteToken) {
        this.json = json;
        this.supabaseUrl = supabaseUrl == null ? null : supabaseUrl.replaceAll("/+$", "");
        this.serviceKey = serviceKey;
        this.agenteUrl = agenteUrl == null ? null : agenteUrl.replaceAll("/+$", "");
        this.agenteToken = agenteToken;
    }

    boolean almacenamientoListo() {
        return supabaseUrl != null && !supabaseUrl.isBlank() && serviceKey != null && !serviceKey.isBlank();
    }

    boolean agenteListo() {
        return agenteUrl != null && !agenteUrl.isBlank();
    }

    /** URL de subida firmada (PUT directo desde el navegador al bucket privado). */
    String urlSubida(String key) throws Exception {
        Map<?, ?> r = postSupabase("/storage/v1/object/upload/sign/" + BUCKET + "/" + ruta(key), "{}");
        return supabaseUrl + "/storage/v1" + r.get("url");
    }

    /** URL de lectura firmada por una hora. */
    String urlLectura(String key) {
        if (key == null || !almacenamientoListo()) return null;
        try {
            Map<?, ?> r = postSupabase("/storage/v1/object/sign/" + BUCKET + "/" + ruta(key), "{\"expiresIn\":3600}");
            Object firmada = r.get("signedURL");
            return firmada == null ? null : supabaseUrl + "/storage/v1" + firmada;
        } catch (Exception e) {
            return null;
        }
    }

    private Map<?, ?> postSupabase(String path, String cuerpo) throws Exception {
        HttpRequest req = HttpRequest.newBuilder(URI.create(supabaseUrl + path))
                .timeout(Duration.ofSeconds(15))
                .header("Authorization", "Bearer " + serviceKey)
                .header("apikey", serviceKey)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(cuerpo))
                .build();
        HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
        if (res.statusCode() / 100 != 2) {
            throw new IllegalStateException("Storage respondió " + res.statusCode());
        }
        return json.readValue(res.body(), Map.class);
    }

    private static String ruta(String key) {
        StringBuilder sb = new StringBuilder();
        for (String parte : key.split("/")) {
            if (sb.length() > 0) sb.append('/');
            sb.append(URLEncoder.encode(parte, StandardCharsets.UTF_8).replace("+", "%20"));
        }
        return sb.toString();
    }

    /** Llama al agente y espera su decisión. Devuelve el código HTTP y el cuerpo. */
    HttpResponse<String> agente(String path, Object cuerpo, Duration espera) throws Exception {
        HttpRequest req = HttpRequest.newBuilder(URI.create(agenteUrl + path))
                .timeout(espera)
                .header("Content-Type", "application/json")
                .header("X-Agent-Token", agenteToken)
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(cuerpo)))
                .build();
        return http.send(req, HttpResponse.BodyHandlers.ofString());
    }
}
