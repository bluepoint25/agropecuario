require_relative 'test_helper'

# Si el modelo caro no responde a tiempo, contesta el barato sin repetir lo que ya se hizo.
class RespaldoTest < Minitest::Test
  Config = Struct.new(:modelo, :fallback_servidor, keyword_init: true) do
    def opciones_chat(ruta = :barato) = { model: ruta == :caro ? 'caro' : 'barato' }
  end

  class TrazasNulas
    def registrar(**) = nil
  end

  # Conversación con el modelo reemplazado: el caro tarda o falla, el barato responde.
  class ConversacionFalsa < Agro::Conversacion
    attr_reader :llamadas

    def initialize(caro:)
      super(config: Config.new(modelo: 'barato'), api_url: 'http://api', procesador: nil, trazas: TrazasNulas.new)
      @caro = caro
      @llamadas = []
    end

    private

    def conversar(_usuario, _token, _historial, _instrucciones, ruta, usadas = [])
      @llamadas << ruta
      @caro.call(usadas) if ruta == :caro
      { texto: "respuesta #{ruta}", herramientas: [], modelo: ruta.to_s, ruta: ruta.to_s }
    end
  end

  def responder(conv, texto)
    conv.responder(usuario: { 'rol' => 'cliente', 'nombre' => 'M' }, token: 't',
                   mensajes: [{ 'rol' => 'usuario', 'texto' => texto }])
  end

  def test_si_el_caro_no_responde_a_tiempo_contesta_el_barato
    conv = ConversacionFalsa.new(caro: ->(_u) { raise Timeout::Error, 'plazo' })
    r = responder(conv, 'Se rompió la cañería y sale mucha agua')
    assert_equal %i[caro barato], conv.llamadas
    assert_equal 'respuesta barato', r[:texto]
    assert r[:respaldo]
  end

  def test_no_registra_dos_veces_el_reclamo_si_el_caro_ya_lo_hizo
    conv = ConversacionFalsa.new(caro: lambda { |usadas|
      usadas << 'registrar_reclamo'
      raise Timeout::Error, 'plazo'
    })
    r = responder(conv, 'Se rompió la cañería y sale mucha agua')
    assert_equal %i[caro], conv.llamadas
    assert_includes r[:texto], 'quedó registrada'
    assert r[:respaldo]
  end
end
