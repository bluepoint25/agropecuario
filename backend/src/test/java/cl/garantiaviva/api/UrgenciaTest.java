package cl.garantiaviva.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;

import org.junit.jupiter.api.Test;

/** La urgencia se decide en código: no depende de que el modelo responda. */
class UrgenciaTest {

    @Test
    void detectaFallasQueNoPuedenEsperar() {
        assertNotNull(Urgencia.motivo("Hay una fuga de agua bajo el lavaplatos"));
        assertNotNull(Urgencia.motivo("Se rompió la llave del baño y es sábado"));
        assertNotNull(Urgencia.motivo("Quedamos SIN LUZ en todo el departamento"));
        assertNotNull(Urgencia.motivo("Huele a gas en la cocina"));
    }

    @Test
    void ignoraTildesYMayusculas() {
        assertNotNull(Urgencia.motivo("SE QUEBRÓ el vidrio"));
        assertEquals("se rompio la llave", Urgencia.normalizar("Se rompió la LLAVE"));
    }

    @Test
    void lasTerminacionesNoSonUrgentes() {
        assertNull(Urgencia.motivo("La pintura del living tiene una mancha"));
        assertNull(Urgencia.motivo("Una puerta de closet roza al cerrar"));
        assertNull(Urgencia.motivo(null));
    }

    @Test
    void eligeLaEspecialidadDelMaestro() {
        assertEquals("electric", Urgencia.especialidad("El enchufe del dormitorio echa chispas"));
        assertEquals("gasfit", Urgencia.especialidad("Gotea la ducha"));
        assertEquals("terminac", Urgencia.especialidad("Se despegó el guardapolvo"));
    }

    @Test
    void elMotivoExplicaLaSenal() {
        assertEquals("Contiene \"fuga\": falla que no puede esperar", Urgencia.motivo("fuga en el calefont"));
    }
}
