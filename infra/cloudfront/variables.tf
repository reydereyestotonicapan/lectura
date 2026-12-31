variable "aws_profile" {
  description = "Perfil de AWS CLI con acceso a la zona de Route 53."
  type        = string
  default     = "idprr"
}

variable "zone_name" {
  description = "Zona alojada en Route 53."
  type        = string
  default     = "reydereyestotonicapan.org"
}

variable "subdomain" {
  description = "Subdominio que apunta a CloudFront (stage, lectura...)."
  type        = string
}

variable "origin_domain" {
  description = "Dominio de Railway del servicio (sin https://)."
  type        = string
}
