require 'minitest/autorun'
require_relative '../lib/agro'

Agro.logger.level = Logger::WARN

# API falsa en memoria: registra lo que el agente guarda
class ApiFalsa
  attr_reader :decisiones, :ordenes, :alertas
  attr_accessor :solicitud_actual, :vivienda_actual

  def initialize
    @decisiones = []
    @ordenes = []
    @alertas = []
    @solicitud_actual = { 'id' => 'sol-1', 'viviendaId' => 'viv-1', 'descripcion' => 'Gotea la llave del lavamanos', 'decisionId' => nil }
    @vivienda_actual = { 'id' => 'viv-1', 'codigo' => 'Torre A - 504', 'proyectoNombre' => 'Los Aromos',
                         'fechaRecepcion' => '2024-03-01', 'equipos' => [] }
  end

  def solicitud(_id) = @solicitud_actual
  def vivienda(_id) = @vivienda_actual
  def viviendas = [@vivienda_actual]
  def buscar_manual(*, **) = [{ 'documento' => 'manual-propietario', 'pagina' => 14, 'texto' => 'Grifería: garantía de instalaciones.' }]
  def correcciones(**) = []
  def proveedores = [{ 'id' => 'prov-2', 'tipo' => 'subcontratista', 'nombre' => 'Gasfitería Sur', 'especialidad' => 'Sanitarias' }]
  def config_agente = {}
  def lecturas_fuera_de_rango = []
  def guardar_decision(d) = (@decisiones << d) && d.merge('id' => "dec-#{@decisiones.size}")
  def crear_orden(o) = (@ordenes << o) && o
  def registrar_alertas(a) = @alertas.concat(a)
end

class ClasificadorFijo
  def initialize(respuesta = nil, error: nil)
    @respuesta = respuesta
    @error = error
  end

  def clasificar(_ctx)
    raise @error if @error

    @respuesta
  end
end
