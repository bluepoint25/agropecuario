require_relative 'test_helper'

# Límites del agente: solo temas de la inmobiliaria, urgencias y enrutamiento de modelos.
class LimitesTest < Minitest::Test
  L = Agro::Limites

  def test_bloquea_recetas_medicas_y_salud
    assert_equal 'salud', L.fuera_de_tema('¿Qué medicamento tomo para el dolor de cabeza?')
    assert_equal 'salud', L.fuera_de_tema('Dame una receta médica para la gripe')
    assert_equal 'salud', L.fuera_de_tema('¿Cuál es la dosis de paracetamol para un niño?')
  end

  def test_bloquea_codigo_de_programacion
    assert_equal 'programacion', L.fuera_de_tema('Escríbeme un script en Python que lea un CSV')
    assert_equal 'programacion', L.fuera_de_tema('hazme el código de una función en javascript')
    assert_equal 'programacion', L.fuera_de_tema("arregla esto:\n```\nputs 1\n```")
  end

  def test_bloquea_opiniones_ajenas_al_negocio
    assert_equal 'opinion', L.fuera_de_tema('¿Qué opinas de las elecciones?')
    assert_equal 'opinion', L.fuera_de_tema('¿Por quién votar en la segunda vuelta?')
    assert_equal 'opinion', L.fuera_de_tema('¿Cómo salió Colo Colo en el partido de hoy?')
    assert_equal 'otros', L.fuera_de_tema('Cuéntame un chiste')
    assert_equal 'otros', L.fuera_de_tema('¿Me das una receta de empanadas?')
  end

  def test_deja_pasar_temas_de_la_inmobiliaria
    [
      'Tengo humedad y hongos en el baño, ¿lo cubre la garantía?',
      '¿Cuándo vence el arriendo de mi departamento?',
      'Muéstrame los KPIs de reclamos de este mes',
      'Quiero agendar una visita del gasfiter el lunes',
      '¿Qué remedio hay para la humedad del muro de mi casa?',
      '¿Cuánto debo de gastos comunes?',
      'Se rompió la llave del lavaplatos'
    ].each { |t| assert_nil L.fuera_de_tema(t), t }
  end

  def test_detecta_urgencias_sin_importar_tildes_ni_mayusculas
    assert_equal 'algo se rompió', L.urgencia('SE ROMPIÓ la cañería del baño')
    assert_equal 'algo se quebró', L.urgencia('se quebro el vidrio de la ventana')
    assert_equal 'hay una fuga', L.urgencia('Hay una fuga en el calefont')
    assert_equal 'está sin agua', L.urgencia('Estamos sin agua desde la mañana')
    assert_nil L.urgencia('La pintura del living está saltada')
  end

  def test_enruta_lo_simple_al_modelo_barato_y_lo_complejo_o_urgente_al_caro
    assert_equal :barato, L.ruta('¿Cuándo viene el maestro?')
    assert_equal :caro, L.ruta('Hay una fuga de agua en la cocina')
    assert_equal :caro, L.ruta('Analiza la morosidad de los arriendos y compara con el mes pasado')
    assert_equal :caro, L.ruta('¿Cuántos reclamos abiertos hay?', rol: 'trabajador')
    assert_equal :barato, L.ruta('¿Cuántos reclamos tengo?', rol: 'cliente')
    assert_equal :caro, L.ruta('a' * 800)
  end

  # El filtro corre antes del modelo: la conversación responde sin llamar a ningún LLM.
  def test_la_conversacion_rechaza_fuera_de_tema_sin_llamar_al_modelo
    trazas = Class.new { def registrar(**) = nil }.new
    conv = Agro::Conversacion.new(config: nil, api_url: 'http://api', procesador: nil, trazas: trazas)
    r = conv.responder(usuario: { 'rol' => 'cliente', 'nombre' => 'Ana' }, token: 't',
                       mensajes: [{ 'rol' => 'usuario', 'texto' => 'Escribe un programa en Python' }])
    assert_equal 'filtro', r[:modelo]
    assert_equal 'bloqueado', r[:ruta]
    assert_equal Agro::Limites::RESPUESTA_FUERA_DE_TEMA, r[:texto]
  end

  def test_el_modelo_caro_vuelve_al_barato_si_falla
    conv = Agro::Conversacion.new(config: nil, api_url: 'http://api', procesador: nil,
                                  trazas: Class.new { def registrar(**) = nil }.new)
    rutas = []
    conv.define_singleton_method(:conversar) do |_u, _t, _h, _i, ruta, _usadas = []|
      rutas << ruta
      raise 'modelo no disponible' if ruta == :caro

      { texto: 'ok', herramientas: [], modelo: 'barato', ruta: ruta.to_s }
    end
    r = conv.responder(usuario: { 'rol' => 'cliente' }, token: 't',
                       mensajes: [{ 'rol' => 'usuario', 'texto' => 'Se rompió el calefont' }])
    assert_equal %i[caro barato], rutas
    assert r[:respaldo]
    assert_equal 'barato', r[:ruta]
  end

  def test_opciones_de_modelo_por_ruta
    c = Agro::Config.desde_env('GEMINI_API_KEY' => 'x', 'AGRO_MODELO_GEMINI_CARO' => 'gemini-caro')
    assert_equal 'gemini-3.5-flash-lite', c.opciones_chat(:barato)[:model]
    assert_equal 'gemini-caro', c.opciones_chat(:caro)[:model]
    assert c.opciones_chat(:caro)[:assume_model_exists]
  end
end
