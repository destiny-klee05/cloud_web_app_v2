# ---------------------------------------------------------------------------
# Naming
# ---------------------------------------------------------------------------

locals {
  name = "${var.project}-${var.environment}"

  tags = {
    project     = var.project
    environment = var.environment
    managed_by  = "terraform"
  }
}

# ---------------------------------------------------------------------------
# Amplify app (one per environment: koicha-dev, koicha-prod)
# Amplify pulls the repo, runs the Python build and serves dist/.
# ---------------------------------------------------------------------------

resource "aws_amplify_app" "app" {
  name         = local.name
  repository   = var.repository_url
  access_token = var.github_access_token
  platform     = "WEB"

  # How to build the site. If the repo has an amplify.yml at its root,
  # Amplify uses that file instead, so delete it from the repo.
  build_spec = <<-YAML
    version: 1
    frontend:
      phases:
        preBuild:
          commands:
            - python3 -m venv .venv
            - .venv/bin/pip install -r requirements.txt
        build:
          commands:
            - .venv/bin/python scripts/build.py
      artifacts:
        baseDirectory: dist
        files:
          - '**/*'
  YAML

  tags = local.tags

  # Safety check: stops the plan if the workspace and .tfvars file don't match
  # (for example, the prod workspace with dev.tfvars).
  lifecycle {
    precondition {
      condition     = terraform.workspace == var.environment
      error_message = "Workspace and environment do not match. Run 'terraform workspace select ${var.environment}' or use the matching .tfvars file."
    }
  }
}

# ---------------------------------------------------------------------------
# Branch: which Git branch this environment deploys
# ---------------------------------------------------------------------------

resource "aws_amplify_branch" "branch" {
  app_id            = aws_amplify_app.app.id
  branch_name       = var.branch_name
  stage             = var.environment == "prod" ? "PRODUCTION" : "DEVELOPMENT"
  enable_auto_build = var.enable_auto_build
  tags              = local.tags
}
