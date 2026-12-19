require 'date'
require 'json'
require 'logger'

module Agro
  def self.logger
    @logger ||= Logger.new($stdout, progname: 'agente').tap do |l|
      l.level = ENV.fetch('LOG_LEVEL', 'info').to_sym
      l.formatter = proc do |sev, time, prog, msg|
        JSON.generate(nivel: sev, hora: time.utc.iso8601, origen: prog, mensaje: msg) + "\n"
      end
    end
  end
end

require_relative 'agro/config'
require_relative 'agro/limites'
require_relative 'agro/trazas'
require_relative 'agro/reglas'
require_relative 'agro/api_client'
require_relative 'agro/clasificador'
require_relative 'agro/procesador'
require_relative 'agro/revision_diaria'
require_relative 'agro/servidor'
require_relative 'agro/conversacion'
