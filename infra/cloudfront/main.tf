locals {
  fqdn = "${var.subdomain}.${var.zone_name}"
}

data "aws_route53_zone" "this" {
  name         = var.zone_name
  private_zone = false
}

# --- Certificado TLS (ACM) para el nombre público ---

resource "aws_acm_certificate" "this" {
  domain_name       = local.fqdn
  validation_method = "DNS"

  lifecycle {
    create_before_destroy = true
  }
}

resource "aws_route53_record" "cert_validation" {
  for_each = {
    for o in aws_acm_certificate.this.domain_validation_options : o.domain_name => o
  }

  zone_id         = data.aws_route53_zone.this.zone_id
  name            = each.value.resource_record_name
  type            = each.value.resource_record_type
  records         = [each.value.resource_record_value]
  ttl             = 60
  allow_overwrite = true
}

resource "aws_acm_certificate_validation" "this" {
  certificate_arn         = aws_acm_certificate.this.arn
  validation_record_fqdns = [for r in aws_route53_record.cert_validation : r.fqdn]
}

# --- Políticas administradas por AWS ---

# La API devuelve datos por usuario: no se cachea nada.
data "aws_cloudfront_cache_policy" "disabled" {
  name = "Managed-CachingDisabled"
}

# Reenvía cookies, Authorization y query strings, pero no el Host:
# Railway recibe su propio nombre y su certificado siempre coincide.
data "aws_cloudfront_origin_request_policy" "all_except_host" {
  name = "Managed-AllViewerExceptHostHeader"
}

# Copia el nombre público a X-Forwarded-Host para que Laravel
# (trustProxies '*') genere enlaces con el dominio correcto.
resource "aws_cloudfront_function" "forwarded_host" {
  name    = "${var.subdomain}-forwarded-host"
  runtime = "cloudfront-js-2.0"
  publish = true
  code    = file("${path.module}/forwarded-host.js")
}

# --- Distribución (proxy inverso hacia Railway) ---

resource "aws_cloudfront_distribution" "this" {
  enabled         = true
  is_ipv6_enabled = true
  comment         = "lectura ${var.subdomain} -> Railway"
  aliases         = [local.fqdn]
  price_class     = "PriceClass_100"
  http_version    = "http2and3"

  origin {
    origin_id   = "railway"
    domain_name = var.origin_domain

    custom_origin_config {
      http_port              = 80
      https_port             = 443
      origin_protocol_policy = "https-only"
      origin_ssl_protocols   = ["TLSv1.2"]
      origin_read_timeout    = 60
    }
  }

  default_cache_behavior {
    target_origin_id         = "railway"
    viewer_protocol_policy   = "redirect-to-https"
    allowed_methods          = ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"]
    cached_methods           = ["GET", "HEAD"]
    compress                 = true
    cache_policy_id          = data.aws_cloudfront_cache_policy.disabled.id
    origin_request_policy_id = data.aws_cloudfront_origin_request_policy.all_except_host.id

    function_association {
      event_type   = "viewer-request"
      function_arn = aws_cloudfront_function.forwarded_host.arn
    }
  }

  restrictions {
    geo_restriction {
      restriction_type = "none"
    }
  }

  viewer_certificate {
    acm_certificate_arn      = aws_acm_certificate_validation.this.certificate_arn
    ssl_support_method       = "sni-only"
    minimum_protocol_version = "TLSv1.2_2021"
  }
}

# --- DNS: el nombre público apunta a CloudFront (ALIAS, sin railway.app) ---

resource "aws_route53_record" "alias" {
  for_each = var.create_dns ? toset(["A", "AAAA"]) : toset([])

  zone_id = data.aws_route53_zone.this.zone_id
  name    = local.fqdn
  type    = each.key

  alias {
    name                   = aws_cloudfront_distribution.this.domain_name
    zone_id                = aws_cloudfront_distribution.this.hosted_zone_id
    evaluate_target_health = false
  }
}
