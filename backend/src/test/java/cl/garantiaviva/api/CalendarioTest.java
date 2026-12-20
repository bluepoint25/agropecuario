package cl.garantiaviva.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

/** Una urgencia en fin de semana o feriado se agenda el siguiente día hábil. */
class CalendarioTest {
    private static final LocalDate SABADO = LocalDate.of(2026, 12, 19);
    private static final LocalDate NAVIDAD = LocalDate.of(2026, 12, 25);

    @Test
    void sabadoPasaAlLunes() {
        assertEquals(LocalDate.of(2026, 12, 21), Calendario.siguienteHabil(SABADO, Set.of()));
    }

    @Test
    void saltaLosFeriados() {
        // Jueves 24: el viernes 25 es feriado, así que el siguiente hábil es el lunes 28
        assertEquals(LocalDate.of(2026, 12, 28), Calendario.siguienteHabil(LocalDate.of(2026, 12, 24), Set.of(NAVIDAD)));
    }

    @Test
    void diaHabilNormalPasaAlDiaSiguiente() {
        assertEquals(LocalDate.of(2026, 12, 22), Calendario.siguienteHabil(LocalDate.of(2026, 12, 21), Set.of()));
    }

    @Test
    void reconoceElFinDeSemana() {
        assertTrue(Calendario.finDeSemana(SABADO));
        assertTrue(Calendario.finDeSemana(SABADO.plusDays(1)));
        assertFalse(Calendario.finDeSemana(SABADO.plusDays(2)));
    }

    @Test
    void cuatroBloquesDeUnaHoraConTraslado() {
        assertEquals(List.of(LocalTime.of(9, 0), LocalTime.of(11, 0), LocalTime.of(13, 0), LocalTime.of(15, 0)), Calendario.BLOQUES);
        assertEquals(60, Calendario.DURACION_MIN);
    }
}
