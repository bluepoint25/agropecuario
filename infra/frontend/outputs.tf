output "url" {
  description = "Agregarla a urls_app de infra/auth y volver a aplicar auth"
  value       = "https://${aws_cloudfront_distribution.sitio.domain_name}/"
}

output "bucket" {
  value = aws_s3_bucket.sitio.bucket
}

output "distribucion_id" {
  value = aws_cloudfront_distribution.sitio.id
}

output "rol_ci_arn" {
  description = "Secreto AWS_ROLE_FRONTEND en GitHub"
  value       = aws_iam_role.ci_frontend.arn
}
