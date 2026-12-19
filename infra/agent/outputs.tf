output "ecr_url" {
  value = aws_ecr_repository.agente.repository_url
}

output "cluster" {
  value = aws_ecs_cluster.agente.name
}

output "servicio" {
  value = aws_ecs_service.agente.name
}

output "rol_ci_arn" {
  description = "Secreto AWS_ROLE_AGENTE en GitHub"
  value       = aws_iam_role.ci_agente.arn
}

output "secreto_anthropic_arn" {
  value = aws_secretsmanager_secret.anthropic.arn
}

# Dev B: la API lee este secreto para validar X-Agent-Token
output "secreto_agent_token_arn" {
  value = aws_secretsmanager_secret.agent_token.arn
}
