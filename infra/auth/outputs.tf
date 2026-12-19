output "user_pool_id" {
  value = aws_cognito_user_pool.usuarios.id
}

output "user_pool_arn" {
  value = aws_cognito_user_pool.usuarios.arn
}

output "client_id" {
  value = aws_cognito_user_pool_client.web.id
}

# Para la API de Dev B: valida iss y firma con el JWKS de este issuer
output "issuer" {
  value = "https://cognito-idp.${var.region}.amazonaws.com/${aws_cognito_user_pool.usuarios.id}"
}

output "dominio_login" {
  value = "https://${aws_cognito_user_pool_domain.login.domain}.auth.${var.region}.amazoncognito.com"
}

output "region" {
  value = var.region
}
