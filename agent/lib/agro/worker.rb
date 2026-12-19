module Agro
  # Consume la cola SQS agro-incidencias. Borra el mensaje solo si se procesó
  # bien; si falla, SQS lo reintenta y tras 3 intentos lo manda a la DLQ
  # (redrive policy en infra/data).
  class Worker
    def initialize(config:, procesador:, revision:)
      require 'aws-sdk-sqs'
      @config = config
      @procesador = procesador
      @revision = revision
      @sqs = Aws::SQS::Client.new(region: config.aws_region)
      @seguir = true
    end

    def ejecutar
      raise ArgumentError, 'Falta AGRO_SQS_URL' unless @config.sqs_url

      %w[INT TERM].each { |s| trap(s) { @seguir = false } }
      Agro.logger.info("Escuchando #{@config.sqs_url} con modelo #{@config.modelo}")
      while @seguir
        resp = @sqs.receive_message(queue_url: @config.sqs_url, max_number_of_messages: 5,
                                    wait_time_seconds: 20, visibility_timeout: 300)
        resp.messages.each { |m| manejar(m) }
      end
      Agro.logger.info('Detenido')
    end

    def manejar(mensaje_sqs)
      cuerpo = JSON.parse(mensaje_sqs.body)
      despachar(cuerpo)
      @sqs.delete_message(queue_url: @config.sqs_url, receipt_handle: mensaje_sqs.receipt_handle)
    rescue StandardError => e
      Agro.logger.error("Mensaje #{mensaje_sqs.message_id} falló: #{e.class}: #{e.message}")
    end

    def despachar(cuerpo)
      case cuerpo['tipo']
      when 'incidencia.creada' then @procesador.procesar(cuerpo)
      when 'revision.diaria' then @revision.ejecutar
      else Agro.logger.warn("Tipo de mensaje desconocido: #{cuerpo['tipo'].inspect}")
      end
    end
  end
end
