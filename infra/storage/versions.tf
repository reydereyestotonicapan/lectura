terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  backend "s3" {
    bucket       = "lectura-terraform-state-339712740112"
    key          = "lectura/storage.tfstate"
    region       = "us-east-1"
    profile      = "idprr"
    encrypt      = true
    use_lockfile = true
  }
}

provider "aws" {
  region  = "us-east-2"
  profile = var.aws_profile
}
