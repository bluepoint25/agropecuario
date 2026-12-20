// Cuatro usuarios de demostración, uno por rol. Sin contraseñas: el modo demo
// no tiene login real (ver AuthProvider).
export const USUARIOS_DEMO = [
  { id: 'u-superadmin', nombre: 'Superadmin Demo', rol: 'superadmin' },
  { id: 'u-admin', nombre: 'Admin Demo', rol: 'admin' },
  { id: 'u-trabajador', nombre: 'Carla Rojas', rol: 'trabajador', empresaId: 'inm-1' },
  { id: 'u-cliente', nombre: 'Matías Fuentes', rol: 'cliente', viviendaId: 'viv-504' },
  { id: 'u-maestro-1', nombre: 'Luis Araya', rol: 'maestro', especialidad: 'Gasfitería' },
  { id: 'u-arrendatario', nombre: 'Diego Soto', rol: 'arrendatario' },
];

export const ROLES_ASIGNABLES = ['superadmin', 'admin', 'trabajador', 'cliente', 'maestro', 'arrendatario'];
