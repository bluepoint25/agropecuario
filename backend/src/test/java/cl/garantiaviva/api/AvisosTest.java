package cl.garantiaviva.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.Test;

/** Teléfonos en formato internacional para Twilio, y la bitácora sin datos completos. */
class AvisosTest {

    @Test
    void normalizaCelularesChilenos() {
        assertEquals("+56912345678", Avisos.e164("9 1234 5678"));
        assertEquals("+56912345678", Avisos.e164("56912345678"));
        assertEquals("+56912345678", Avisos.e164("+56 9 1234 5678"));
        assertEquals("+56912345678", Avisos.e164("12345678"));
    }

    @Test
    void laBitacoraNoGuardaElDestinoCompleto() {
        assertEquals("*****5678", Avisos.enmascarar("+56912345678"));
        assertEquals("m***@demo.cl", Avisos.enmascarar("matias@demo.cl"));
        assertNull(Avisos.enmascarar(null));
    }

    @Test
    void lasCuentasDeDemostracionNoRecibenCorreoReal() {
        assertEquals(true, Avisos.correoDemo("carla@demo.cl"));
        assertEquals(false, Avisos.correoDemo("alguien@empresa.cl"));
        assertEquals(false, Avisos.correoDemo(null));
    }
}
