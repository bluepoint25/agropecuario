# infra/agent (Dev A): imagen, secretos y servicio ECS del agente Ruby, más
# la revisión diaria con EventBridge Scheduler.
# Lee: infra/network (VPC, subredes privadas, SG de servicios) e infra/data (cola SQS)
# e infra/api (URL interna de la API), todos de Dev B.

terraform {
  required_version = ">= 1.10"
  required_providers {
    aws    = { source = "hashicorp/aws", version = "~> 6.0" }
    random = { source = "hashicorp/random", version = "~> 3.6" }
  }
  backend "s3" {
    key          = "agropecuario/agent.tfstate"
    use_lockfile = true
  }
}

provider "aws" {
  region = var.region
  default_tags {
    tags = { project = "agropecuario", owner = "dev-a", stack = "agent" }
  }
}

data "terraform_remote_state" "network" {
  backend = "s3"
  config  = { bucket = var.bucket_estado, key = "agropecuario/network.tfstate", region = var.region }
}

data "terraform_remote_state" "data" {
  backend = "s3"
  config  = { bucket = var.bucket_estado, key = "agropecuario/data.tfstate", region = var.region }
}

data "terraform_remote_state" "api" {
  backend = "s3"
  config  = { bucket = var.bucket_estado, key = "agropecuario/api.tfstate", region = var.region }
}

locals {
  net   = data.terraform_remote_state.network.outputs
  datos = data.terraform_remote_state.data.outputs
  api   = data.terraform_remote_state.api.outputs
  # Imagen inicial: si CI aún no publicó una, el servicio queda en 0 tareas sanas hasta el primer push
  imagen = "${aws_ecr_repository.agente.repository_url}:${var.etiqueta_imagen}"
}

# --- Imagen ------------------------------------------------------------------
resource "aws_ecr_repository" "agente" {
  name                 = "${var.prefijo}agente"
  image_tag_mutability = "MUTABLE"
  force_delete         = true
  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_ecr_lifecycle_policy" "agente" {
  repository = aws_ecr_repository.agente.name
  policy = jsonencode({
    rules = [{
      rulePriority = 1
      description  = "Conservar las 10 imágenes más recientes"
      selection    = { tagStatus = "any", countType = "imageCountMoreThan", countNumber = 10 }
      action       = { type = "expire" }
    }]
  })
}

# --- Secretos ------------------------------------------------------------------
# La clave de Anthropic NO pasa por Terraform (quedaría en el estado). Se carga a mano:
#   aws secretsmanager put-secret-value --secret-id agro/anthropic-api-key --secret-string "$ANTHROPIC_API_KEY"
resource "aws_secretsmanager_secret" "anthropic" {
  name                    = "${trimsuffix(var.prefijo, "-")}/anthropic-api-key"
  description             = "API key de Anthropic para el agente (se carga fuera de Terraform)"
  recovery_window_in_days = 0
}

# Token con que el agente se identifica ante la API (X-Agent-Token). La API de
# Dev B lee este mismo secreto para validarlo.
resource "random_password" "agent_token" {
  length  = 48
  special = false
}

resource "aws_secretsmanager_secret" "agent_token" {
  name                    = "${trimsuffix(var.prefijo, "-")}/agent-api-token"
  description             = "Token del agente para la API (header X-Agent-Token)"
  recovery_window_in_days = 0
}

resource "aws_secretsmanager_secret_version" "agent_token" {
  secret_id     = aws_secretsmanager_secret.agent_token.id
  secret_string = random_password.agent_token.result
}

# --- IAM -------------------------------------------------------------------------
data "aws_iam_policy_document" "asumir_ecs" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
  }
}

# Rol de ejecución: bajar la imagen, escribir logs e inyectar los secretos
resource "aws_iam_role" "ejecucion" {
  name               = "${var.prefijo}agente-ejecucion"
  assume_role_policy = data.aws_iam_policy_document.asumir_ecs.json
}

resource "aws_iam_role_policy_attachment" "ejecucion_base" {
  role       = aws_iam_role.ejecucion.name
  policy_arn = "arn:aws:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy" "ejecucion_secretos" {
  name = "leer-secretos"
  role = aws_iam_role.ejecucion.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["secretsmanager:GetSecretValue"]
      Resource = [aws_secretsmanager_secret.anthropic.arn, aws_secretsmanager_secret.agent_token.arn]
    }]
  })
}

# Rol de la tarea: solo consumir su cola. Sin permisos de Bedrock ni de la base:
# el modelo se llama por la API de Anthropic y los datos por la API Java.
resource "aws_iam_role" "tarea" {
  name               = "${var.prefijo}agente-tarea"
  assume_role_policy = data.aws_iam_policy_document.asumir_ecs.json
}

resource "aws_iam_role_policy" "tarea_sqs" {
  name = "consumir-cola"
  role = aws_iam_role.tarea.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:ChangeMessageVisibility", "sqs:GetQueueAttributes"]
      Resource = local.datos.cola_incidencias_arn
    }]
  })
}

# --- ECS -------------------------------------------------------------------------
resource "aws_cloudwatch_log_group" "agente" {
  name              = "/ecs/${var.prefijo}agente"
  retention_in_days = 14
}

resource "aws_ecs_cluster" "agente" {
  name = "${var.prefijo}agente"
  setting {
    name  = "containerInsights"
    value = "enabled"
  }
}

resource "aws_ecs_task_definition" "agente" {
  family                   = "${var.prefijo}agente"
  requires_compatibilities = ["FARGATE"]
  network_mode             = "awsvpc"
  cpu                      = 512
  memory                   = 1024
  execution_role_arn       = aws_iam_role.ejecucion.arn
  task_role_arn            = aws_iam_role.tarea.arn
  runtime_platform {
    operating_system_family = "LINUX"
    cpu_architecture        = "X86_64"
  }

  container_definitions = jsonencode([{
    name      = "agente"
    image     = local.imagen
    essential = true
    command   = ["bundle", "exec", "bin/agente", "worker"]
    environment = [
      { name = "AWS_REGION", value = var.region },
      { name = "AGRO_SQS_URL", value = local.datos.cola_incidencias_url },
      { name = "AGRO_API_URL", value = local.api.url_interna },
      { name = "AGRO_MODELO", value = var.modelo },
      { name = "AGRO_ESFUERZO", value = var.esfuerzo },
    ]
    secrets = [
      { name = "ANTHROPIC_API_KEY", valueFrom = aws_secretsmanager_secret.anthropic.arn },
      { name = "AGENT_API_TOKEN", valueFrom = aws_secretsmanager_secret.agent_token.arn },
    ]
    logConfiguration = {
      logDriver = "awslogs"
      options = {
        awslogs-group         = aws_cloudwatch_log_group.agente.name
        awslogs-region        = var.region
        awslogs-stream-prefix = "agente"
      }
    }
  }])
}

resource "aws_ecs_service" "agente" {
  name            = "${var.prefijo}agente"
  cluster         = aws_ecs_cluster.agente.id
  task_definition = aws_ecs_task_definition.agente.arn
  desired_count   = var.tareas
  launch_type     = "FARGATE"

  # Subred privada: sale a api.anthropic.com por el NAT de infra/network
  network_configuration {
    subnets          = local.net.subredes_privadas_ids
    security_groups  = [local.net.sg_servicios_id]
    assign_public_ip = false
  }

  deployment_circuit_breaker {
    enable   = true
    rollback = true
  }

  # CI actualiza la imagen con force-new-deployment; Terraform no la revierte
  lifecycle {
    ignore_changes = [task_definition]
  }
}

# --- Revisión diaria -----------------------------------------------------------------
data "aws_iam_policy_document" "asumir_scheduler" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["scheduler.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "scheduler" {
  name               = "${var.prefijo}agente-scheduler"
  assume_role_policy = data.aws_iam_policy_document.asumir_scheduler.json
}

resource "aws_iam_role_policy" "scheduler_sqs" {
  name = "enviar-revision"
  role = aws_iam_role.scheduler.id
  policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = "sqs:SendMessage", Resource = local.datos.cola_incidencias_arn }]
  })
}

resource "aws_scheduler_schedule" "revision_diaria" {
  name                         = "${var.prefijo}revision-diaria"
  schedule_expression          = var.horario_revision
  schedule_expression_timezone = "America/Santiago"
  flexible_time_window {
    mode = "OFF"
  }
  target {
    arn      = local.datos.cola_incidencias_arn
    role_arn = aws_iam_role.scheduler.arn
    input    = jsonencode({ tipo = "revision.diaria" })
  }
}

# --- CI (GitHub Actions con OIDC) ---------------------------------------------------
# El proveedor OIDC de GitHub lo crea infra/bootstrap (Dev B).
data "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"
}

data "aws_iam_policy_document" "asumir_ci" {
  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]
    principals {
      type        = "Federated"
      identifiers = [data.aws_iam_openid_connect_provider.github.arn]
    }
    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }
    condition {
      test     = "StringLike"
      variable = "token.actions.githubusercontent.com:sub"
      values   = ["repo:${var.repo_github}:ref:refs/heads/main"]
    }
  }
}

resource "aws_iam_role" "ci_agente" {
  name               = "${var.prefijo}ci-agente"
  assume_role_policy = data.aws_iam_policy_document.asumir_ci.json
}

resource "aws_iam_role_policy" "ci_agente" {
  name = "publicar-agente"
  role = aws_iam_role.ci_agente.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = "ecr:GetAuthorizationToken", Resource = "*" },
      {
        Effect = "Allow"
        Action = [
          "ecr:BatchCheckLayerAvailability", "ecr:InitiateLayerUpload", "ecr:UploadLayerPart",
          "ecr:CompleteLayerUpload", "ecr:PutImage", "ecr:BatchGetImage",
        ]
        Resource = aws_ecr_repository.agente.arn
      },
      { Effect = "Allow", Action = ["ecs:UpdateService", "ecs:DescribeServices"], Resource = aws_ecs_service.agente.id },
    ]
  })
}
