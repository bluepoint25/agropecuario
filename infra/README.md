# Infraestructura (Terraform)

Hay un estado por carpeta, en el bucket S3 que crea `bootstrap`, con lock nativo de S3 (`use_lockfile`).

| Carpeta | Dueño | Qué crea |
|---|---|---|
| bootstrap | B | bucket de estado, proveedor OIDC de GitHub |
| network | B | VPC, subredes públicas y privadas, NAT, SG |
| auth | **A** | Cognito: user pool, grupos por rol, cliente PKCE, dominio de login |
| data | B | RDS Postgres + pgvector, bucket de archivos, SQS + DLQ |
| api | B | ECR + ECS + ALB de la API Java |
| agent | **A** | ECR + ECS del agente, secretos, revisión diaria (Scheduler), rol CI |
| frontend | **A** | S3 + CloudFront (OAC), `/api/*` → ALB, rol CI |

## Orden de apply

bootstrap → network → auth → data → api → agent → frontend → auth otra vez, con la URL de CloudFront en `urls_app`.

```bash
cp infra/backend.hcl.example infra/backend.hcl   # poner el bucket real
cd infra/auth
terraform init -backend-config=../backend.hcl
terraform apply
```

Después del apply de `agent`, carga la clave de Anthropic directo en Secrets Manager. No va en tfvars porque quedaría en el estado:

```bash
aws secretsmanager put-secret-value --secret-id agro/anthropic-api-key --secret-string "$ANTHROPIC_API_KEY"
```

## Contrato entre carpetas (outputs que lee Dev A)

| Carpeta de B | Outputs |
|---|---|
| network | `subredes_privadas_ids`, `sg_servicios_id` (salida a internet por NAT) |
| data | `cola_incidencias_url`, `cola_incidencias_arn` |
| api | `url_interna` (la ve el agente), `alb_dns` (origen de CloudFront) |

Dev B lee de las carpetas de A:
- de `auth`: `issuer` y `client_id`, para validar el JWT;
- de `agent`: `secreto_agent_token_arn`, para validar `X-Agent-Token`.

## Usuarios de demo

```bash
aws cognito-idp admin-create-user --user-pool-id <pool> --username postventa@demo.cl \
  --user-attributes Name=email,Value=postventa@demo.cl Name=email_verified,Value=true Name=custom:empresa_id,Value=inm-1
aws cognito-idp admin-add-user-to-group --user-pool-id <pool> --username postventa@demo.cl --group-name inmobiliaria
```

Las contraseñas de demo se comparten fuera del repo.

## Secretos de GitHub Actions

| Tipo | Nombre | Valor |
|---|---|---|
| Secret | `AWS_ROLE_AGENTE` | output `rol_ci_arn` de agent |
| Secret | `AWS_ROLE_FRONTEND` | output `rol_ci_arn` de frontend |
| Variable | `FRONTEND_BUCKET`, `FRONTEND_DISTRIBUCION_ID` | outputs de frontend |
| Variable | `VITE_API_MODE=http`, `VITE_AUTH_MODE=cognito`, `VITE_COGNITO_*` | outputs de auth |
