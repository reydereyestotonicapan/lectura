terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  # Estado en S3; la llave (stage o prod) viene del archivo <entorno>.s3.tfbackend:
  #   terraform init -reconfigure -backend-config=stage.s3.tfbackend
  backend "s3" {
    bucket       = "lectura-terraform-state-339712740112"
    region       = "us-east-1"
    profile      = "idprr"
    encrypt      = true
    use_lockfile = true
  }
}

# CloudFront exige el certificado en us-east-1.
provider "aws" {
  region  = "us-east-1"
  profile = var.aws_profile

  default_tags {
    tags = {
      Project   = "lectura"
      ManagedBy = "terraform"
    }
  }
}
