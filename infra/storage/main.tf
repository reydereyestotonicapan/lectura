# La regla CORS ya existía; se importa para administrarla con Terraform.
import {
  to = aws_s3_bucket_cors_configuration.uploads
  id = var.bucket
}

resource "aws_s3_bucket_cors_configuration" "uploads" {
  bucket = var.bucket

  cors_rule {
    allowed_headers = ["*"]
    allowed_methods = ["GET", "PUT", "POST", "DELETE", "HEAD"]
    allowed_origins = var.allowed_origins
    max_age_seconds = 3000
  }
}
