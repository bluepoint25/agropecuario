package cl.garantiaviva.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import cl.garantiaviva.api.App.Usuario;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Cada parte ve solo lo suyo: estas reglas deciden qué rutas y viviendas alcanza cada rol. */
class PermisosTest {
    private static Usuario con(String rol) {
        return new Usuario("u-" + rol, rol, null, rol, null, null);
    }

    @Test
    void elTrabajadorActuaPorLaInmobiliariaYLaConstructora() {
        assertTrue(con("trabajador").es("inmobiliaria"));
        assertTrue(con("trabajador").es("constructora"));
        assertFalse(con("trabajador").es("admin"));
    }

    @Test
    void elClienteEsPropietarioPeroNoPostventa() {
        assertTrue(con("cliente").es("propietario"));
        assertFalse(con("cliente").es("inmobiliaria"));
    }

    @Test
    void arrendatarioYMaestroNoTienenPermisosDeLaInmobiliaria() {
        for (String rol : List.of("arrendatario", "maestro")) {
            assertFalse(con(rol).es("inmobiliaria", "admin", "propietario"), rol);
        }
    }

    @Test
    void elSuperadminLoVeTodo() {
        assertTrue(con("superadmin").es("inmobiliaria"));
        assertTrue(con("superadmin").es("admin"));
    }

    @Test
    void losRolesExternosSoloVenSusViviendas() {
        for (String rol : List.of("cliente", "arrendatario", "maestro")) assertTrue(Acceso.restringido(con(rol)), rol);
        for (String rol : List.of("trabajador", "admin", "superadmin")) assertFalse(Acceso.restringido(con(rol)), rol);
    }

    @Test
    void elArregloDeIdsDescartaInyecciones() {
        assertEquals("{viv-504,viv-302}", Acceso.arreglo(List.of("viv-504", "x'); drop table viviendas;--", "viv-302")));
    }
}
