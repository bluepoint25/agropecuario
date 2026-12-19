# Guion de demo (2 minutos)

**Antes de empezar:** abre https://garantia-viva.vercel.app/entrar y pulsa **Reiniciar datos de demostración**. Ten dos pestañas: una como **Cliente (Matías Fuentes)** y otra como **Trabajador (Carla Rojas)**.

## 0:00 – 0:20 · El problema
"Una inmobiliaria responde por cada vivienda hasta 10 años. Cada reclamo es un correo, una visita y una discusión sobre si la garantía cubre y quién paga. Garantía Viva es un agente que hace ese trabajo y deja a postventa solo las decisiones que importan."

## 0:20 – 0:50 · El cliente reclama conversando (pestaña Cliente)
1. En el panel del agente escribe: *"Se filtra agua bajo el lavaplatos desde ayer, moja el mueble"*.
2. El agente registra el reclamo y responde con la clasificación: instalación, cubierta por garantía, visita propuesta y la cita del manual. Debajo se ve qué consultó.
3. Pregunta: *"¿Qué garantías tengo vigentes?"*. Responde con las fechas de su vivienda. "Solo ve su vivienda: el agente usa los permisos de Matías, no los suyos."

## 0:50 – 1:20 · Postventa decide solo lo que importa (pestaña Trabajador)
1. **Reclamos**: aparece el reclamo nuevo con su ID. Filtra por estado y abre uno para ver la evidencia: foto, decisión, cita y orden.
2. **Bandeja del agente**: la grieta diagonal es **estructura** y la decide una persona; la Casa 7 tiene la garantía de terminación **vencida** y el rechazo lo confirma una persona. Corrige uno: "esta corrección entra como ejemplo en las próximas decisiones".

## 1:20 – 1:40 · Mantenimiento predictivo
**Mantenimiento predictivo**: la humedad del baño de Torre A - 302 sube 7 días seguidos (84% con umbral de 70%). Alerta crítica antes de que haya daño visible.

## 1:40 – 2:00 · Finanzas y cierre
1. **Quién paga**: cada reclamo con su pagador y la regla que lo decidió.
2. **Resumen de costos**: cuánto asume la inmobiliaria y cuánto puede repetir contra constructora y subcontratistas.
3. Cierre: "El agente (Gemini) clasifica y cita el manual. Las reglas de garantía, quién paga y la aprobación humana están en código con tests. Corre en Vercel y Supabase."

**Si algo falla en vivo:** sin clave del modelo, el chat lo dice y los reclamos quedan en la bandeja para revisión manual. Usa el reclamo ya clasificado de la Torre A - 504 (sol-000) para mostrar una decisión completa.
