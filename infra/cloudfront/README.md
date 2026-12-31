# CloudFront delante de Railway

Algunos resolvedores DNS (en ciertos wifi) fallan con `*.up.railway.app`. Con
CloudFront, el nombre público es un ALIAS de Route 53 y el teléfono nunca
resuelve `railway.app`; CloudFront llega a Railway con los resolvedores de AWS.

| Entorno | Nombre público | Distribución | Origen (Railway) |
|---|---|---|---|
| stage | stage.reydereyestotonicapan.org | E2AEKTHEJKJZZ4 | splendid-commitment-production.up.railway.app |
| prod | lectura.reydereyestotonicapan.org | E81LIXMAFETQO (d29hfsnkhfqaso.cloudfront.net) | lectura-production-c586.up.railway.app |

Railway reescribe `Host` y `X-Forwarded-Host` con su propio dominio, así que
Laravel arma los enlaces con `APP_URL` (ver `AppServiceProvider`). La función
`forwarded-host.js` no tiene efecto; se puede quitar más adelante.

## Uso

El estado vive en S3 (`lectura-terraform-state-339712740112`, creado por
`infra/bootstrap`). Cada entorno tiene su propia llave; cambia de entorno con
`init -reconfigure` antes de planear:

```bash
terraform init -reconfigure -backend-config=stage.s3.tfbackend
terraform plan -var-file=stage.tfvars

terraform init -reconfigure -backend-config=prod.s3.tfbackend
terraform plan -var-file=prod.tfvars
```

Nunca uses el `.tfvars` de un entorno con el backend del otro.

## Migración de prod (noche del 31 de diciembre)

Ya está hecho: dominio de Railway para prod, certificado y distribución
(probada con `curl --resolve`). Falta, en este orden:

1. **Backend en prod.** Merge del PR `fenix-features` → `main`. Esperar el
   deploy de `lectura-prod-app` en SUCCESS.
   - Verificar: `/up` 200, `/api/activities` 200 (necesita las 3 migraciones
     nuevas; si da 500, correr `php artisan migrate --force` en prod).
   - Verificar: `curl -sI https://lectura-production-c586.up.railway.app/admin`
     redirige a `https://lectura.reydereyestotonicapan.org/admin/login`.
2. **Cambio de DNS** (una sola operación; borra el CNAME y crea los ALIAS):

   ```bash
   AWS_PROFILE=idprr aws route53 change-resource-record-sets \
     --hosted-zone-id Z00445981UHHXI0C3BN7Y \
     --change-batch file://cutover/to-cloudfront.json
   ```

   Esperar ~5 minutos (TTL 300) y comprobar `dig +short lectura.reydereyestotonicapan.org @8.8.8.8`
   (debe dar IPs de CloudFront) y `curl -sI https://lectura.reydereyestotonicapan.org/up`
   (debe traer `via: ... CloudFront`).
3. **Verificar**: login en la app, panel de administración, subida de imagen,
   y el teléfono en el wifi problemático.
4. **Terraform al día**: en `prod.tfvars` poner `create_dns = true`, luego:

   ```bash
   terraform init -reconfigure -backend-config=prod.s3.tfbackend
   terraform import -var-file=prod.tfvars 'aws_route53_record.alias["A"]' Z00445981UHHXI0C3BN7Y_lectura.reydereyestotonicapan.org_A
   terraform import -var-file=prod.tfvars 'aws_route53_record.alias["AAAA"]' Z00445981UHHXI0C3BN7Y_lectura.reydereyestotonicapan.org_AAAA
   terraform plan -var-file=prod.tfvars   # debe decir: No changes
   ```

### Reversa

Si algo sale mal después del cambio de DNS, regresar al CNAME de Railway:

```bash
AWS_PROFILE=idprr aws route53 change-resource-record-sets \
  --hosted-zone-id Z00445981UHHXI0C3BN7Y \
  --change-batch file://cutover/rollback-to-railway.json
```

El dominio personalizado `lectura.reydereyestotonicapan.org` sigue configurado
en Railway para que la reversa funcione. Quitarlo solo cuando prod lleve unos
días estable en CloudFront.
