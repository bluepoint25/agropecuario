require 'net/http'
require 'securerandom'

module Agro
  # Trazas en LangSmith (opcional): cada conversación queda registrada con el
  # modelo elegido, la ruta (barato/caro), las herramientas y el tiempo.
  # Sin LANGSMITH_API_KEY no hace nada. Nunca envía tokens ni contraseñas.
  # Se envía en un hilo aparte: si LangSmith falla, el chat sigue igual.
  class Trazas
    URL = 'https://api.smith.langchain.com/runs'.freeze

    def initialize(env = ENV)
      @clave = env['LANGSMITH_API_KEY'].to_s
      @proyecto = env.fetch('LANGSMITH_PROJECT', 'garantia-viva')
      @url = env.fetch('LANGSMITH_ENDPOINT', 'https://api.smith.langchain.com').chomp('/') + '/runs'
    end

    def activas? = !@clave.empty?

    # nombre: "chat" | "clasificar"; entrada/salida: Hash sin secretos
    def registrar(nombre:, entrada:, salida:, inicio:, fin:, metadatos: {}, error: nil)
      return unless activas?

      run = {
        id: SecureRandom.uuid, name: nombre, run_type: 'chain', session_name: @proyecto,
        inputs: entrada, outputs: salida, error: error,
        start_time: inicio.utc.iso8601(3), end_time: fin.utc.iso8601(3),
        extra: { metadata: metadatos }, tags: ['garantia-viva', metadatos[:ruta].to_s].reject(&:empty?)
      }.compact
      Thread.new { enviar(run) }
    end

    private

    def enviar(run)
      uri = URI(@url)
      req = Net::HTTP::Post.new(uri)
      req['x-api-key'] = @clave
      req['Content-Type'] = 'application/json'
      req.body = JSON.generate(run)
      res = Net::HTTP.start(uri.host, uri.port, use_ssl: true, open_timeout: 5, read_timeout: 10) { |h| h.request(req) }
      Agro.logger.warn("LangSmith respondió #{res.code}") unless res.is_a?(Net::HTTPSuccess)
    rescue StandardError => e
      Agro.logger.warn("No se pudo enviar la traza: #{e.message}")
    end
  end
end
