variable "aws_profile" {
  type    = string
  default = "idprr"
}

variable "bucket" {
  description = "Bucket compartido por prod y stage (imágenes, PDFs, premios)."
  type        = string
  default     = "reydereyesphotobucket"
}

variable "allowed_origins" {
  description = "Orígenes que pueden subir directo a S3 desde el navegador (Livewire)."
  type        = list(string)
  default = [
    "http://localhost:8000",
    "https://splendid-commitment-production.up.railway.app",
    "https://stage.reydereyestotonicapan.org",
    "https://lectura.reydereyestotonicapan.org",
  ]
}
