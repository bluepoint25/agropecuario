require 'ruby_llm'

module Agro
  # Chat con el agente. Claude decide qué herramientas usar; cada herramienta
  # llama a la API Java con el token del propio usuario, así que el agente ve y
  # hace exactamente lo que el rol de esa persona permite (la API lo valida).
  class Conversacion
    INSTRUCCIONES = <<~TXT.freeze
      Eres el agente de postventa de Garantía Viva, para una inmobiliaria chilena.
      Hablas con una persona autenticada; su rol y nombre vienen abajo.

      - Responde en español de Chile, claro y breve (máximo 6 líneas salvo que pidan detalle).
      - Usa las herramientas para cualquier dato: nunca inventes estados, fechas, plazos ni montos.
      - Cuando cites el manual del propietario, indica documento y página.
      - La cobertura de garantía la calculan las reglas (LGUC art. 18: 3 años terminaciones,
        5 instalaciones, 10 estructura desde la recepción definitiva). No la decidas por tu cuenta.
      - Si una herramienta responde que el rol no tiene acceso, explícalo sin insistir.
      - Cliente: si describe una falla nueva, confirma en una frase lo que vas a registrar y usa
        registrar_reclamo. Luego cuéntale la decisión (categoría, cobertura, responsable, fecha).
      - Trabajador o superadmin: ayuda a priorizar; menciona primero lo que espera aprobación humana.
    TXT

    LIMITE_MENSAJES = 20

    def initialize(config:, api_url:, procesador:)
      @config = config
      @api_url = api_url
      @procesador = procesador
    end

    # usuario: {"id","nombre","rol","viviendaId"}; mensajes: [{"rol"=>"usuario"|"agente","texto"=>...}]
    def responder(usuario:, token:, mensajes:, instrucciones: '')
      api = ApiClient.new(base_url: @api_url, bearer: token)
      chat = nuevo_chat(usuario, instrucciones)
      usadas = []
      chat.with_tools(*herramientas(api, usuario).each { |h| h.registro = usadas })

      historial = mensajes.last(LIMITE_MENSAJES)
      ultimo = historial.pop
      raise KeyError, 'falta el mensaje del usuario' unless ultimo && ultimo['rol'] == 'usuario'

      historial.each do |m|
        chat.add_message(role: m['rol'] == 'usuario' ? :user : :assistant, content: m['texto'].to_s[0, 4000])
      end

      respuesta = chat.ask(ultimo['texto'].to_s[0, 4000])
      raise Clasificador::SinRespuesta, 'el modelo rechazó la conversación' if respuesta.content_filtered?

      { texto: respuesta.content.to_s, herramientas: usadas.uniq, modelo: respuesta.model_id || @config.modelo }
    end

    private

    def nuevo_chat(usuario, instrucciones)
      extra = instrucciones.to_s.strip
      texto = INSTRUCCIONES.dup
      texto << "\n\nInstrucciones de la inmobiliaria:\n#{extra}" unless extra.empty?
      texto << "\n\nPersona: #{usuario['nombre']} · rol #{usuario['rol']}"
      texto << " · vivienda #{usuario['viviendaId']}" if usuario['viviendaId']
      texto << "\nHoy es #{Date.today.iso8601}."

      chat = RubyLLM.chat(**@config.opciones_chat)
                    .with_instructions(texto)
                    .with_max_output_tokens(4_000)
                    .with_tool_options(rounds: 6)
      chat = chat.with_thinking(effort: :low) if @config.razonamiento?
      if @config.fallback_servidor
        chat = chat.with_headers('anthropic-beta' => 'server-side-fallback-2026-07-01')
                   .with_provider_options(fallbacks: 'default')
      end
      chat
    end

    def herramientas(api, usuario)
      comunes = [Herramientas::BuscarManual.new(api), Herramientas::VerSolicitudes.new(api),
                 Herramientas::VerSolicitud.new(api), Herramientas::VerVivienda.new(api, usuario)]
      case usuario['rol']
      when 'cliente'
        comunes + [Herramientas::RegistrarReclamo.new(api, @procesador)]
      when 'trabajador', 'superadmin'
        comunes + [Herramientas::VerPendientes.new(api), Herramientas::VerAlertas.new(api), Herramientas::VerOrdenes.new(api)]
      else
        [Herramientas::BuscarManual.new(api)]
      end
    end
  end

  module Herramientas
    # Base: la API responde 403/404 como texto para que el modelo lo explique.
    class Base < RubyLLM::Tool
      attr_writer :registro

      def initialize(api)
        super()
        @api = api
      end

      # ver_solicitudes, registrar_reclamo, ...
      def name = self.class.name.split('::').last.gsub(/([a-z])([A-Z])/, '\\1_\\2').downcase

      private

      def seguro
        @registro&.push(name.to_s)
        yield
      rescue ApiClient::Error => e
        cuerpo = e.message.split(': ', 2).last
        { error: (JSON.parse(cuerpo)['error'] rescue cuerpo) }
      end

      def recortar(lista, campos, max = 15)
        Array(lista).first(max).map { |x| x.slice(*campos) }
      end
    end

    class BuscarManual < Base
      description 'Busca en el manual del propietario los fragmentos más relevantes (documento, página y texto).'
      parameter :consulta, description: 'Palabras clave de la duda, por ejemplo "hongos en el baño" o "garantía ventanas"'

      def execute(consulta:)
        seguro { @api.buscar_manual(consulta, limite: 4) }
      end
    end

    class VerSolicitudes < Base
      description 'Lista solicitudes de postventa (reclamos) con su estado y, si ya hay decisión, su resumen. ' \
                  'Un cliente solo ve las de su vivienda.'
      parameter :estado, required: false,
                         description: 'Filtra por estado: recibida, en_analisis, pendiente_aprobacion, asignada, agendada, cerrada'

      def execute(estado: nil)
        seguro do
          recortar(@api.solicitudes(estado: estado),
                   %w[id viviendaCodigo descripcion estado creadaEn resumen])
        end
      end
    end

    class VerSolicitud < Base
      description 'Muestra el detalle de una solicitud por su id (por ejemplo sol-001).'
      parameter :id, description: 'Id de la solicitud'

      def execute(id:)
        seguro { @api.solicitud(id) }
      end
    end

    class VerVivienda < Base
      description 'Datos de una vivienda: equipos, garantías calculadas por tipo y próximas mantenciones. ' \
                  'Para un cliente, usa su propia vivienda.'
      parameter :vivienda_id, required: false, description: 'Id de la vivienda, por ejemplo viv-504'

      def initialize(api, usuario)
        super(api)
        @propia = usuario['viviendaId']
      end

      def execute(vivienda_id: nil)
        id = @propia || vivienda_id
        return { error: 'Indica el id de la vivienda' } if id.to_s.empty?

        seguro do
          { vivienda: @api.vivienda(id).slice('id', 'codigo', 'proyectoNombre', 'direccion', 'fechaRecepcion', 'equipos'),
            garantias: @api.garantias(id), mantenciones: @api.mantenciones(id) }
        end
      end
    end

    class RegistrarReclamo < Base
      description 'Registra un reclamo nuevo de postventa para la vivienda del cliente y lo hace clasificar ' \
                  'por el agente al instante. Úsalo solo cuando el cliente describió una falla concreta.'
      parameter :descripcion, description: 'La falla con las palabras del cliente: qué, dónde y desde cuándo (mínimo 10 caracteres)'
      parameter :disponibilidad, required: false, description: 'Días u horarios en que puede recibir la visita'

      def initialize(api, procesador)
        super(api)
        @procesador = procesador
      end

      def execute(descripcion:, disponibilidad: nil)
        seguro do
          s = @api.crear_solicitud(descripcion: descripcion, disponibilidad: disponibilidad)
          decision = begin
            @procesador.procesar('solicitudId' => s['id'])
          rescue StandardError => e
            Agro.logger.warn("Clasificación desde el chat falló: #{e.message}")
            nil
          end
          { solicitud: s['id'], decision: decision&.slice('categoria', 'cubierta', 'venceGarantia', 'responsable',
                                                           'fechaPropuesta', 'requiereAprobacion', 'motivo', 'cita'),
            nota: decision ? nil : 'Quedó registrada; postventa la revisará manualmente.' }.compact
        end
      end
    end

    class VerPendientes < Base
      description 'Decisiones del agente que esperan aprobación humana, con su motivo.'

      def execute
        seguro do
          recortar(@api.decisiones(estado: 'pendiente'),
                   %w[id solicitudId categoria cubierta responsable motivosAprobacion motivo costoEstimado confianza])
        end
      end
    end

    class VerAlertas < Base
      description 'Alertas de mantenimiento predictivo (sensores, garantías por vencer, mantenciones atrasadas).'

      def execute
        seguro { recortar(@api.alertas, %w[id viviendaCodigo tipo severidad mensaje fecha]) }
      end
    end

    class VerOrdenes < Base
      description 'Órdenes de trabajo con responsable, estado y fecha.'
      parameter :estado, required: false, description: 'asignada, agendada, en_ejecucion o cerrada'

      def execute(estado: nil)
        seguro { recortar(@api.ordenes(estado: estado), %w[id solicitudId viviendaCodigo descripcion categoria responsable estado fecha]) }
      end
    end
  end
end
