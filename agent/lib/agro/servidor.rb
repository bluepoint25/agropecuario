require 'webrick'
require 'openssl'

module Agro
  # Servidor HTTP del agente. En Vercel se expone en /agente/* (certificado
  # público, que la JVM sí valida) y solo responde a quien trae X-Agent-Token:
  #   POST /procesar  {"solicitudId": "..."}  -> decisión guardada
  #   POST /revision                          -> alertas generadas
  # Toda llamada debe traer X-Agent-Token.
  class Servidor
    def initialize(config:, procesador:, revision:, puerto:, conversacion: nil)
      @config = config
      @conversacion = conversacion
      @procesador = procesador
      @revision = revision
      @puerto = puerto
    end

    def ejecutar
      server = WEBrick::HTTPServer.new(Port: @puerto, BindAddress: '0.0.0.0', AccessLog: [],
                                       Logger: WEBrick::Log.new($stderr, WEBrick::Log::WARN))
      # En Vercel la ruta pública /agente/* llega con su prefijo; en local, sin él.
      ['', '/agente'].each do |base|
        server.mount_proc("#{base}/salud") { |_req, res| responder(res, 200, ok: true, modelo: @config.modelo, modeloCaro: @config.modelo_caro, langsmith: !ENV['LANGSMITH_API_KEY'].to_s.empty?, proveedor: @config.proveedor, claveAnthropic: !@config.anthropic_api_key.to_s.empty?) }
        server.mount_proc("#{base}/procesar") { |req, res| manejar(req, res) { procesar(req) } }
        server.mount_proc("#{base}/revision") { |req, res| manejar(req, res) { { alertas: @revision.ejecutar.size } } }
        server.mount_proc("#{base}/chat") { |req, res| manejar(req, res) { chatear(req) } }
      end
      %w[INT TERM].each { |s| trap(s) { server.shutdown } }
      Agro.logger.info("Agente escuchando en :#{@puerto} con modelo #{@config.modelo}")
      server.start
    end

    private

    def manejar(req, res)
      return responder(res, 405, error: 'Usa POST') unless req.request_method == 'POST'
      return responder(res, 401, error: 'Token de agente inválido') unless token_valido?(req['X-Agent-Token'])

      responder(res, 200, yield)
    rescue JSON::ParserError, KeyError => e
      responder(res, 400, error: e.message)
    rescue StandardError => e
      Agro.logger.error("#{req.path} falló: #{e.class}: #{e.message}")
      responder(res, 500, error: 'El agente falló al procesar')
    end

    def procesar(req)
      id = JSON.parse(req.body.to_s).fetch('solicitudId')
      decision = @procesador.procesar('solicitudId' => id)
      decision ? { procesada: true, decision: decision } : { procesada: false, motivo: 'La solicitud ya tenía decisión' }
    end

    # La API Java reenvía el token del usuario: las herramientas lo usan para
    # que la API aplique los permisos de su rol.
    def chatear(req)
      raise KeyError, 'el chat no está configurado' unless @conversacion
      if @config.anthropic_api_key.to_s.empty?
        return { texto: 'El chat del agente no está disponible: falta configurar ANTHROPIC_API_KEY, AI_GATEWAY_API_KEY o GEMINI_API_KEY en el servidor.',
                 herramientas: [], modelo: 'ninguno' }
      end

      b = JSON.parse(req.body.to_s)
      @conversacion.responder(usuario: b.fetch('usuario'), token: b.fetch('token'),
                              mensajes: b.fetch('mensajes'), instrucciones: b['instrucciones'])
    end

    def token_valido?(recibido)
      esperado = @config.agent_token.to_s
      !recibido.to_s.empty? && recibido.bytesize == esperado.bytesize && OpenSSL.fixed_length_secure_compare(recibido, esperado)
    end

    def responder(res, estado, cuerpo)
      res.status = estado
      res['Content-Type'] = 'application/json'
      res.body = JSON.generate(cuerpo)
    end
  end

  # Si falta ANTHROPIC_API_KEY el agente sigue funcionando: cada solicitud queda
  # en la bandeja de postventa para revisión manual (confianza 0).
  class ClasificadorSinClave
    def clasificar(_contexto)
      raise Clasificador::SinRespuesta, 'falta ANTHROPIC_API_KEY en el servidor'
    end
  end
end
