terraform {
  required_version = ">= 1.6"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = ">= 5.0"
    }
  }
}

# No credentials are written here. The AWS provider reads them from
# `aws configure` (or the AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY
# environment variables), so no keys end up in Git.
provider "aws" {
  region = var.aws_region
}
