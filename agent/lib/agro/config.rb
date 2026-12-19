module Agro
  # Configuración por variables de entorno. En Vercel llegan cifradas como
  # variables del proyecto; nunca van en el código ni en la imagen.
  Config = Struct.new(
    :api_url, :agent_token, :anthropic_api_key, :modelo, :esfuerzo,
    :fallback_servidor,
    keyword_init: true
  ) do
    def self.desde_env(env = ENV)
      new(
        api_url: env.fetch('AGRO_API_URL', 'http://localhost:4010').chomp('/'),
        agent_token: env.fetch('AGENT_API_TOKEN', 'token-local'),
        anthropic_api_key: env['ANTHROPIC_API_KEY'],
        modelo: env.fetch('AGRO_MODELO', 'claude-opus-5-5'),
        esfuerzo: env.fetch('AGRO_ESFUERZO', 'medium').to_sym,
        # Reintento del lado de Anthropic si el modelo rechaza la solicitud
        fallback_servidor: env.fetch('AGRO_FALLBACK', 'true') == 'true'
      )
    end

    def configurar_ruby_llm!
      require 'ruby_llm'
      key = anthropic_api_key
      RubyLLM.configure do |c|
        c.anthropic_api_key = key
      end
    end
  end
end
