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

variable "alb_con_https" {
  description = "true si el ALB de la API tiene listener 443 con certificado"
  type        = bool
  default     = false
}
