require 'webrick'
require 'openssl'

module Agro
  # Servidor HTTP interno del agente. La API Java lo llama por el binding privado
  # de Vercel Services (no tiene ruta pública) y espera la respuesta:
  #   POST /procesar  {"solicitudId": "..."}  -> decisión guardada
  #   POST /revision                          -> alertas generadas
  # Toda llamada debe traer X-Agent-Token.
  class Servidor
    def initialize(config:, procesador:, revision:, puerto:)
      @config = config
      @procesador = procesador
      @revision = revision
      @puerto = puerto
    end

    def ejecutar
      server = WEBrick::HTTPServer.new(Port: @puerto, BindAddress: '0.0.0.0', AccessLog: [],
                                       Logger: WEBrick::Log.new($stderr, WEBrick::Log::WARN))
      server.mount_proc('/salud') { |_req, res| responder(res, 200, ok: true, modelo: @config.modelo) }
      server.mount_proc('/procesar') { |req, res| manejar(req, res) { procesar(req) } }
      server.mount_proc('/revision') { |req, res| manejar(req, res) { { alertas: @revision.ejecutar.size } } }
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
