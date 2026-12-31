terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }

  # Estado local por ahora. Antes de prod, moverlo a S3:
  # backend "s3" { bucket = "...", key = "lectura/cloudfront.tfstate", region = "us-east-1", use_lockfile = true }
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
