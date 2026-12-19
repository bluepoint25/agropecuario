variable "region" {
  type    = string
  default = "us-east-1"
}

variable "prefijo" {
  type    = string
  default = "agro-"
}

variable "bucket_estado" {
  description = "Bucket S3 del estado de Terraform (creado por infra/bootstrap)"
  type        = string
}

variable "repo_github" {
  type    = string
  default = "hack-cchc-2026/agropecuario"
}

variable "etiqueta_imagen" {
  type    = string
  default = "latest"
}

variable "modelo" {
  description = "Modelo de Claude que usa el agente"
  type        = string
  default     = "claude-opus-5-5"
}

variable "esfuerzo" {
  description = "Esfuerzo de razonamiento: low | medium | high"
  type        = string
  default     = "medium"
}

variable "tareas" {
  type    = number
  default = 1
}

variable "horario_revision" {
  description = "Cron de la revisión diaria (hora de Santiago)"
  type        = string
  default     = "cron(0 7 * * ? *)"
}
