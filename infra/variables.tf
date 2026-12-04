variable "project" {
  description = "Short project name used in every resource name. Lowercase letters, numbers and hyphens."
  type        = string
  default     = "koicha"

  validation {
    condition     = can(regex("^[a-z0-9-]{3,20}$", var.project))
    error_message = "project must be 3-20 lowercase letters, numbers or hyphens."
  }
}

variable "environment" {
  description = "Environment name. Must match the current workspace (dev or prod)."
  type        = string

  validation {
    condition     = contains(["dev", "prod"], var.environment)
    error_message = "environment must be \"dev\" or \"prod\"."
  }
}

variable "aws_region" {
  description = "AWS region to host the app in."
  type        = string
}

variable "repository_url" {
  description = "HTTPS URL of the GitHub repo holding the site."
  type        = string
  default     = "https://github.com/destiny-klee05/cloud_web_app_v2"
}

variable "branch_name" {
  description = "Git branch this environment builds from. dev builds the dev branch; prod builds main."
  type        = string
}

variable "enable_auto_build" {
  description = "Rebuild and redeploy automatically on every push to the branch."
  type        = bool
  default     = true
}

# Not stored in any file. Set it as an environment variable before running
# plan/apply:  export TF_VAR_github_access_token="ghp_..."
variable "github_access_token" {
  description = "GitHub personal access token (classic) with the repo and admin:repo_hook scopes."
  type        = string
  sensitive   = true
}
