output "url" {
  value = "https://${local.fqdn}"
}

output "distribution_id" {
  value = aws_cloudfront_distribution.this.id
}

output "cloudfront_domain" {
  value = aws_cloudfront_distribution.this.domain_name
}
