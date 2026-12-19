variable "region" {
  type    = string
  default = "us-east-1"
}

variable "prefijo" {
  type    = string
  default = "agro-"
}

# URLs donde vive la app (callback y logout de Cognito). Después del primer
# apply de infra/frontend, agregar la URL de CloudFront y volver a aplicar.
variable "urls_app" {
  type    = list(string)
  default = ["http://localhost:5173/"]
}
