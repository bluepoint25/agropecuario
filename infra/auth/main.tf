# infra/auth (Dev A): Cognito User Pool, grupos por rol y cliente público (PKCE).
# Lo leen: infra/frontend (vía outputs -> variables VITE_*) e infra/api de Dev B
# (issuer y client_id para validar los JWT).

terraform {
  required_version = ">= 1.10"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
  backend "s3" {
    key          = "agropecuario/auth.tfstate"
    use_lockfile = true
    # bucket y region: terraform init -backend-config=../backend.hcl
  }
}

provider "aws" {
  region = var.region
  default_tags {
    tags = { project = "agropecuario", owner = "dev-a", stack = "auth" }
  }
}

data "aws_caller_identity" "actual" {}

resource "aws_cognito_user_pool" "usuarios" {
  name                     = "${var.prefijo}usuarios"
  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]
  deletion_protection      = "INACTIVE" # hackathon: se puede destruir

  admin_create_user_config {
    allow_admin_create_user_only = true # las cuentas las crea la inmobiliaria
  }

  password_policy {
    minimum_length    = 12
    require_lowercase = true
    require_uppercase = true
    require_numbers   = true
    require_symbols   = false
  }

  schema {
    name                = "empresa_id"
    attribute_data_type = "String"
    mutable             = true
    string_attribute_constraints {
      min_length = 1
      max_length = 64
    }
  }

  schema {
    name                = "vivienda_id"
    attribute_data_type = "String"
    mutable             = true
    string_attribute_constraints {
      min_length = 1
      max_length = 64
    }
  }

  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }
}

resource "aws_cognito_user_group" "roles" {
  for_each     = toset(["inmobiliaria", "constructora", "proveedor", "propietario"])
  name         = each.value
  user_pool_id = aws_cognito_user_pool.usuarios.id
}

resource "aws_cognito_user_pool_domain" "login" {
  domain       = "${var.prefijo}${data.aws_caller_identity.actual.account_id}"
  user_pool_id = aws_cognito_user_pool.usuarios.id
}

# Cliente público del SPA: Authorization Code + PKCE, sin secreto.
resource "aws_cognito_user_pool_client" "web" {
  name                                 = "${var.prefijo}web"
  user_pool_id                         = aws_cognito_user_pool.usuarios.id
  generate_secret                      = false
  allowed_oauth_flows_user_pool_client = true
  allowed_oauth_flows                  = ["code"]
  allowed_oauth_scopes                 = ["openid", "email", "profile"]
  supported_identity_providers         = ["COGNITO"]
  callback_urls                        = var.urls_app
  logout_urls                          = var.urls_app
  explicit_auth_flows                  = ["ALLOW_REFRESH_TOKEN_AUTH", "ALLOW_USER_SRP_AUTH"]
  prevent_user_existence_errors        = "ENABLED"
  access_token_validity                = 1
  id_token_validity                    = 1
  refresh_token_validity               = 7
  token_validity_units {
    access_token  = "hours"
    id_token      = "hours"
    refresh_token = "days"
  }
  read_attributes = ["email", "name", "custom:empresa_id", "custom:vivienda_id"]
}
