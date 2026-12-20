require 'tempfile'
require 'net/http'

module Agro
  # Única llamada al modelo: con el contexto que reunió el Procesador, Claude
  # clasifica la falla, propone responsable y urgencia, y cita el manual.
  # Lo que decide cobertura y aprobación NO pasa por aquí (ver Reglas).
  class Clasificador
    INSTRUCCIONES = <<~TXT.freeze
      Eres el agente de postventa de una inmobiliaria chilena. Recibes una solicitud
      de un propietario o arrendatario sobre una falla en su vivienda y debes
      clasificarla para que el equipo de postventa actúe.

      Categorías:
      - terminacion: pinturas, guardapolvos, cerámicas, pisos, puertas, quincallería.
      - instalacion: agua potable, alcantarillado, gas, electricidad, grifería, artefactos, ventanas y su cierre.
      - estructura: grietas o fisuras diagonales en muros, losas, vigas o pilares; asentamientos.
      - mantencion_propietario: lo que el manual asigna al propietario (sellos de silicona,
        ventilación, hongos por condensación, mantención de equipos).
      - mal_uso: daño causado por uso indebido, golpes o intervenciones del ocupante.

      Cómo trabajar:
      - Básate en la descripción, la foto si viene, y los fragmentos del manual entregados.
        Cita el fragmento que respalda tu clasificación; si ninguno aplica, deja la cita en null.
      - Si la descripción es ambigua, elige la categoría más probable y baja la confianza.
        La confianza es tu probabilidad de que la categoría sea correcta.
      - No decidas si la garantía cubre: eso se calcula aparte con la fecha de recepción.
      - Para el responsable sugerido, usa "constructora" para obra gruesa y terminaciones,
        "subcontratista:<id>" cuando un subcontratista de la lista tiene la especialidad, o
        "propietario" para mantención del propietario y mal uso.
      - Urgencia en días hábiles hasta la visita: 1 si hay riesgo (agua activa, gas,
        electricidad, estructura), 3 lo normal, 7 si es estético.
      - Las correcciones previas del equipo de postventa muestran cómo prefieren
        clasificar casos parecidos: síguelas cuando apliquen.
      - El motivo es para el jefe de postventa: una o dos frases claras, en español. Si es de
        garantía, nombra cuál (terminaciones 3 años, instalaciones 5 años, estructura 10 años);
        si no, di si es mal uso o mantención del propietario y por qué.
      - Usa la ficha técnica de la vivienda (materiales e instalaciones según planos) para
        distinguir una falla de construcción de un desgaste o mal uso.
      - Triaje para ahorrar recursos de la inmobiliaria:
        prioridad "urgente" si hay riesgo para personas o daño que avanza (agua activa, gas,
        electricidad, estructura); "alta" si impide usar un recinto; "media" si es una falla
        cubierta que puede esperar unos días; "baja" si es estética, consulta o mantención.
        requiereVisita = false cuando el propietario lo puede resolver con instrucciones del
        manual (mantención, condensación, purgar, reponer sellos) o cuando es mal uso evidente:
        así no se envía un maestro. En respuestaCliente escribe, de usted y en lenguaje simple,
        qué debe hacer el propietario o por qué no aplica la garantía; si requiere visita,
        di que postventa lo contactará para agendarla.
    TXT

    ESQUEMA = {
      name: 'decision_postventa',
      schema: {
        type: 'object',
        additionalProperties: false,
        required: %w[categoria responsableSugerido urgenciaDias motivo cita costoEstimado confianza
                     prioridad requiereVisita respuestaCliente],
        properties: {
          categoria: { type: 'string', enum: Reglas::CATEGORIAS },
          responsableSugerido: { type: 'string' },
          urgenciaDias: { type: 'integer' },
          motivo: { type: 'string' },
          cita: {
            anyOf: [
              {
                type: 'object',
                additionalProperties: false,
                required: %w[documento pagina texto],
                properties: { documento: { type: 'string' }, pagina: { type: 'integer' }, texto: { type: 'string' } }
              },
              { type: 'null' }
            ]
          },
          costoEstimado: { anyOf: [{ type: 'integer' }, { type: 'null' }] },
          confianza: { type: 'number' },
          prioridad: { type: 'string', enum: %w[urgente alta media baja] },
          requiereVisita: { type: 'boolean' },
          respuestaCliente: { type: 'string' }
        }
      }
    }.freeze

    class SinRespuesta < StandardError; end

    def initialize(config)
      @config = config
    end

    # contexto: { solicitud:, vivienda:, garantias:, manual:, proveedores:, correcciones: }
    # => Hash con las claves de ESQUEMA
    def clasificar(contexto)
      chat = nuevo_chat(contexto[:instrucciones])
      foto = descargar_foto(contexto[:solicitud]['fotoUrl'])
      respuesta = chat.ask(mensaje(contexto), with: foto&.path)

      raise SinRespuesta, 'el modelo rechazó la solicitud' if respuesta.content_filtered?
      raise SinRespuesta, 'respuesta cortada por límite de tokens' if respuesta.max_tokens?

      resultado = respuesta.parsed
      raise SinRespuesta, 'respuesta sin JSON válido' unless resultado.is_a?(Hash) && Reglas::CATEGORIAS.include?(resultado['categoria'])

      resultado.merge('modelo' => respuesta.model_id || @config.modelo)
    ensure
      foto&.close!
    end

    private

    # Las instrucciones del superadmin se suman a las de respaldo del código.
    def nuevo_chat(instrucciones = '')
      extra = instrucciones.to_s.strip
      texto = extra.empty? ? INSTRUCCIONES : "#{INSTRUCCIONES}\n\nInstrucciones de la inmobiliaria:\n#{extra}"
      chat = RubyLLM.chat(**@config.opciones_chat)
                    .with_instructions(texto)
                    .with_max_output_tokens(16_000)
                    .with_schema(ESQUEMA)
      chat = chat.with_thinking(effort: @config.esfuerzo) if @config.razonamiento?
      if @config.fallback_servidor
        # Si el clasificador de seguridad rechaza, Anthropic reintenta con otro modelo
        chat = chat.with_headers('anthropic-beta' => 'server-side-fallback-2026-07-01')
                   .with_provider_options(fallbacks: 'default')
      end
      chat
    end

    def mensaje(ctx)
      v = ctx[:vivienda]
      <<~TXT
        ## Solicitud
        #{ctx[:solicitud]['descripcion']}
        Disponibilidad del ocupante: #{ctx[:solicitud]['disponibilidad'] || 'no indicada'}
        #{ctx[:solicitud]['fotoUrl'] ? 'Se adjunta foto.' : 'Sin foto.'}

        ## Vivienda
        #{v['proyectoNombre']} · #{v['codigo']}. Recepción definitiva: #{v['fechaRecepcion']}.
        Equipos: #{(v['equipos'] || []).map { |e| "#{e['tipo']} #{e['marca']}" }.join(', ').then { |s| s.empty? ? 'sin registro' : s }}

        ## Ficha técnica (planos y especificaciones)
        #{(v['ficha'] || {}).map { |k, val| "- #{k}: #{val.is_a?(Array) ? val.join(', ') : val}" }.join("\n").then { |s| s.empty? ? 'Sin ficha registrada.' : s }}

        ## Garantías (calculadas)
        #{ctx[:garantias].map { |g| "- #{g['tipo']}: vence #{g['vence']} (#{g['vigente'] ? 'vigente' : 'vencida'})" }.join("\n")}

        ## Fragmentos del manual del propietario
        #{ctx[:manual].map { |m| "- [#{m['documento']}, pág. #{m['pagina']}] #{m['texto']}" }.join("\n").then { |s| s.empty? ? 'Ninguno relevante.' : s }}

        ## Subcontratistas disponibles
        #{ctx[:proveedores].select { |p| p['tipo'] == 'subcontratista' }.map { |p| "- #{p['id']}: #{p['nombre']} (#{p['especialidad']})" }.join("\n")}

        ## Correcciones previas del equipo de postventa
        #{formatear_correcciones(ctx[:correcciones])}
      TXT
    end

    def formatear_correcciones(lista)
      return 'Ninguna todavía.' if lista.nil? || lista.empty?

      lista.map do |c|
        original = c['decisionOriginal'] || {}
        "- \"#{c['descripcionSolicitud']}\": el agente dijo #{original['categoria']}, postventa corrigió a " \
          "#{c['categoria'] || original['categoria']}#{c['cubierta'].nil? ? '' : " (cubierta: #{c['cubierta']})"}. Motivo: #{c['motivo']}"
      end.join("\n")
    end

    def descargar_foto(url)
      return nil if url.nil? || url.empty?

      uri = URI(url)
      res = Net::HTTP.get_response(uri)
      return nil unless res.is_a?(Net::HTTPSuccess)

      ext = File.extname(uri.path).then { |e| e.empty? ? '.jpg' : e }
      Tempfile.new(['foto', ext], binmode: true).tap do |f|
        f.write(res.body)
        f.flush
      end
    rescue StandardError => e
      Agro.logger.warn("No se pudo descargar la foto: #{e.message}")
      nil
    end
  end
end
