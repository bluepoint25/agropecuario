require_relative 'test_helper'

# Elección de credencial: clave de Anthropic directa o Vercel AI Gateway.
class ConfigTest < Minitest::Test
  def test_con_clave_de_anthropic_usa_la_api_directa
    c = Agro::Config.desde_env('ANTHROPIC_API_KEY' => 'a', 'AI_GATEWAY_API_KEY' => 'g')
    refute c.gateway
    assert_equal 'a', c.anthropic_api_key
    assert_equal 'claude-opus-5-5', c.modelo
    assert_equal({ model: 'claude-opus-5-5', provider: :anthropic, assume_model_exists: false }, c.opciones_chat)
  end

  def test_solo_con_clave_del_gateway_usa_el_gateway
    c = Agro::Config.desde_env('AI_GATEWAY_API_KEY' => 'g')
    assert c.gateway
    assert_equal 'g', c.anthropic_api_key
    assert_equal 'anthropic/claude-opus-5-5', c.modelo
    refute c.fallback_servidor
    assert c.opciones_chat[:assume_model_exists]
  end

  def test_sin_claves_no_hay_credencial
    c = Agro::Config.desde_env({})
    refute c.gateway
    assert_nil c.anthropic_api_key
  end

  def test_solo_con_clave_de_gemini_usa_gemini_sin_razonamiento
    c = Agro::Config.desde_env('GEMINI_API_KEY' => 'm')
    assert_equal :gemini, c.proveedor
    assert_equal 'm', c.anthropic_api_key
    assert_equal 'gemini-3.5-flash-lite', c.modelo
    refute c.razonamiento?
    refute c.fallback_servidor
    assert_equal :gemini, c.opciones_chat[:provider]
  end

  def test_gemini_tiene_prioridad_sobre_las_demas_claves
    c = Agro::Config.desde_env('ANTHROPIC_API_KEY' => 'a', 'AI_GATEWAY_API_KEY' => 'g', 'GEMINI_API_KEY' => 'm')
    assert_equal :gemini, c.proveedor
    assert_equal 'm', c.anthropic_api_key
  end
end
