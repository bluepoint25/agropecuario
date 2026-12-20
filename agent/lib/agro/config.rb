module Agro
  # Configuración por variables de entorno. En Vercel llegan cifradas como
  # variables del proyecto; nunca van en el código ni en la imagen.
  Config = Struct.new(
    :api_url, :agent_token, :anthropic_api_key, :modelo, :esfuerzo,
    :fallback_servidor, :gateway, :proveedor, :modelo_caro,
    keyword_init: true
  ) do
    GATEWAY_URL = 'https://ai-gateway.vercel.sh'

    # Credencial, en orden: Google Gemini (proveedor del despliegue); clave de
    # Anthropic; o Vercel AI Gateway (misma API de mensajes de Anthropic, modelos
    # "anthropic/..."). La primera que exista es la que se usa.
    def self.desde_env(env = ENV)
      presente = ->(k) { !env[k].to_s.empty? }
      proveedor =
        if presente.('GEMINI_API_KEY') then :gemini
        elsif presente.('ANTHROPIC_API_KEY') then :anthropic
        elsif presente.('AI_GATEWAY_API_KEY') then :gateway
        else :anthropic
        end
      clave = { anthropic: 'ANTHROPIC_API_KEY', gateway: 'AI_GATEWAY_API_KEY', gemini: 'GEMINI_API_KEY' }[proveedor]
      modelo =
        if proveedor == :gemini
          env.fetch('AGRO_MODELO_GEMINI', 'gemini-3.5-flash-lite')
        else
          m = env.fetch('AGRO_MODELO', 'claude-opus-5-5')
          proveedor == :gateway && !m.include?('/') ? "anthropic/#{m}" : m
        end
      # Modelo para lo complejo o urgente. Con Gemini, uno más capaz que el barato;
      # si falla, la conversación vuelve al barato (ver Conversacion).
      modelo_caro =
        if proveedor == :gemini
          env.fetch('AGRO_MODELO_GEMINI_CARO', 'gemini-3.5-flash')
        else
          modelo
        end
      new(
        api_url: env.fetch('AGRO_API_URL', 'http://localhost:8081').chomp('/'),
        agent_token: env.fetch('AGENT_API_TOKEN', 'token-local'),
        # Se mantiene el nombre del campo: indica si hay credencial del modelo.
        anthropic_api_key: env[clave],
        modelo: modelo,
        esfuerzo: env.fetch('AGRO_ESFUERZO', 'medium').to_sym,
        # Reintento del lado de Anthropic si el modelo rechaza la solicitud;
        # solo existe en la API directa de Anthropic.
        fallback_servidor: proveedor == :anthropic && env.fetch('AGRO_FALLBACK', 'true') == 'true',
        gateway: proveedor == :gateway,
        proveedor: proveedor,
        modelo_caro: modelo_caro
      )
    end

    # Argumentos para RubyLLM.chat. Con el gateway el id ("anthropic/...") no
    # está en el registro de RubyLLM, así que se confía en que existe.
    def opciones_chat(ruta = :barato)
      caro = ruta == :caro && modelo_caro && modelo_caro != modelo
      { model: caro ? modelo_caro : modelo, provider: proveedor == :gemini ? :gemini : :anthropic,
        assume_model_exists: gateway || caro ? true : false }
    end

    # El esfuerzo de razonamiento es un parámetro de Claude; con Gemini se usa
    # la configuración por defecto del modelo.
    def razonamiento?
      proveedor != :gemini
    end

    def configurar_ruby_llm!
      require 'ruby_llm'
      key = anthropic_api_key
      prov = proveedor
      RubyLLM.configure do |c|
        if prov == :gemini
          c.gemini_api_key = key
        else
          c.anthropic_api_key = key
          c.anthropic_api_base = GATEWAY_URL if prov == :gateway
        end
      end
    end
  end
end
