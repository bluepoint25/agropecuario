module Agro
  # Límites del agente, en código (no solo en el prompt):
  #   - Temas: solo inmobiliaria (viviendas, reclamos, garantías, agenda, arriendos,
  #     pagos, métricas). Nada de recetas médicas, código de programación ni
  #     opiniones ajenas al negocio. Se filtra ANTES de llamar al modelo.
  #   - Urgencia: palabras que obligan a tratar el caso como urgente.
  #   - Enrutamiento: modelo barato para lo simple, modelo caro para lo complejo o urgente.
  module Limites
    RESPUESTA_FUERA_DE_TEMA = 'Solo puedo ayudarte con temas de tu vivienda y la inmobiliaria: reclamos, garantías, ' \
                              'visitas de maestros, arriendos, pagos y métricas. ¿Te ayudo con algo de eso?'.freeze

    # [motivo, patrones]. Se comparan sin tildes y en minúsculas.
    FUERA_DE_TEMA = [
      ['salud', [/\breceta(s)? (medica|de (remedio|medicamento|pastilla))/, /\b(medicamento|remedio|pastilla|antibiotico|ibuprofeno|paracetamol)s?\b/,
                 /\bdosis\b/, /\b(diagnostico medico|sintomas? de|me duele (la|el) (cabeza|estomago|garganta|pecho))/,
                 /\b(enfermedad|covid|gripe|embarazo|presion arterial)\b/]],
      ['programacion', [/\b(python|javascript|typescript|java|ruby|php|html|css|sql|c\+\+|golang|rust)\b.*\b(codigo|script|funcion|programa|clase)\b/,
                        /\b(escribe|hazme|genera|dame|crea)\b.*\b(codigo|script|programa|funcion|algoritmo|regex)\b/,
                        /\b(codigo|script) (en|de) (python|javascript|java|ruby|sql)\b/, /```/]],
      ['opinion', [/\b(que opinas|tu opinion|por quien votar|votar por)\b/, /\b(elecciones|partido politico|presidente de chile|kast|boric|jara)\b/,
                   /\b(religion|dios existe|aborto)\b/, /\b(futbol|colo colo|la u\b|partido de hoy)\b/]],
      ['otros', [/\b(chiste|poema|cancion|letra de)\b/, /\b(tarea de|ensayo sobre|resumen del libro)\b/,
                 /\b(criptomoneda|bitcoin|acciones de|invertir en bolsa)\b/, /\b(receta de cocina|como cocinar|receta de (torta|pan|empanadas|pollo))\b/]]
    ].freeze

    # Palabras de negocio que evitan falsos positivos ("el remedio para la humedad", "receta" de mantención).
    DEL_NEGOCIO = /\b(vivienda|departamento|depto|casa|reclamo|garantia|filtracion|humedad|hongo|gasfiter|maestro|visita|arriendo|
                   arrendatario|cobro|pago|gastos comunes|luz|agua|gas|calefont|ventana|puerta|muro|grieta|inmobiliaria|postventa|
                   kpi|metrica|indicador|dashboard|agenda|propiedad|manual|mantencion)\b/x

    URGENTE = [
      ['se rompio', 'algo se rompió'], ['se quebro', 'algo se quebró'], ['fuga', 'hay una fuga'], ['sin agua', 'está sin agua'],
      ['sin luz', 'está sin luz'], ['inunda', 'hay inundación'], ['olor a gas', 'huele a gas'], ['cortocircuito', 'hay un cortocircuito'],
      ['chispa', 'saltan chispas'], ['se cayo', 'algo se cayó'], ['revento', 'reventó una cañería'], ['no hay agua caliente', 'no hay agua caliente']
    ].freeze

    COMPLEJO = /\b(analiza|compara|explica por que|resumen ejecutivo|informe|reporte|tendencia|proyecta|kpi|metricas?|dashboard|
                indicadores|prioriza|estrategia|rentabilidad|morosidad)\b/x

    module_function

    def normalizar(texto)
      texto.to_s.unicode_normalize(:nfd).gsub(/\p{Mn}/, '').downcase
    end

    # => nil si el mensaje es del negocio; si no, el motivo ('salud', 'programacion', ...)
    def fuera_de_tema(texto)
      t = normalizar(texto)
      FUERA_DE_TEMA.each do |motivo, patrones|
        next unless patrones.any? { |p| t.match?(p) }
        # "programacion" y "opinion" se bloquean siempre; salud/otros solo si no hablan del negocio
        return motivo if %w[programacion opinion].include?(motivo) || !t.match?(DEL_NEGOCIO)
      end
      nil
    end

    # => texto del motivo de urgencia o nil
    def urgencia(texto)
      t = normalizar(texto)
      URGENTE.each { |clave, motivo| return motivo if t.include?(clave) }
      nil
    end

    # :caro para urgencias, análisis y mensajes largos; :barato para el resto.
    def ruta(texto, rol: nil)
      return :caro if urgencia(texto)
      t = normalizar(texto)
      return :caro if t.length > 700 || t.match?(COMPLEJO)
      return :caro if %w[trabajador superadmin admin].include?(rol) && t.match?(/\b(cuantos|cuanto|porcentaje|promedio|total)\b/)

      :barato
    end
  end
end
