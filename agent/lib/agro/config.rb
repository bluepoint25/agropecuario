module Agro
  # Configuración por variables de entorno. En AWS, ECS inyecta ANTHROPIC_API_KEY
  # y AGENT_API_TOKEN desde Secrets Manager; nunca van en el código ni en la imagen.
  Config = Struct.new(
    :api_url, :agent_token, :anthropic_api_key, :modelo, :esfuerzo,
    :sqs_url, :aws_region, :fallback_servidor,
    keyword_init: true
  ) do
    def self.desde_env(env = ENV)
      new(
        api_url: env.fetch('AGRO_API_URL', 'http://localhost:4010').chomp('/'),
        agent_token: env.fetch('AGENT_API_TOKEN', 'token-local'),
        anthropic_api_key: env['ANTHROPIC_API_KEY'],
        modelo: env.fetch('AGRO_MODELO', 'claude-opus-5-5'),
        esfuerzo: env.fetch('AGRO_ESFUERZO', 'medium').to_sym,
        sqs_url: env['AGRO_SQS_URL'],
        aws_region: env.fetch('AWS_REGION', 'us-east-1'),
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
