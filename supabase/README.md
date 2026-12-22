# Supabase

Esta carpeta contiene la base de datos Postgres y la Edge Function المستخدمة por Exchange (By Essential) para persistir árboles y regalos con cifrado de extremo a extremo.

## Estructura

- `migrations/001_initial_schema.sql`: tablas `trees`, `gifts`, `challenges` y `sessions`, índices y RLS activado.
- `functions/api/index.js`: API de la Edge Function para crear/leer/actualizar árboles cifrados, dejar regalos cifrados y verificar al propietario.
- `config.toml`: configuración del proyecto y de la función `api`.

## Aplicar la base de datos

1. Crea un proyecto en Supabase.
2. Vincula el CLI a ese proyecto:

   ```bash
   supabase link --project-ref <project-ref>
   ```

3. Aplica la migration:

   ```bash
   supabase db push
   ```

También puedes ejecutar `migrations/001_initial_schema.sql` desde el SQL Editor de Supabase.

## Desplegar la Edge Function

```bash
supabase functions deploy api
```

La función lee `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` desde el entorno de Supabase. La service role key permanece exclusivamente en el servidor y nunca se incluye en el frontend.

## Conectar la aplicación

En `create.html` y `gift.html`, completa el meta tag `supabase-api` con la URL pública de la función:

```html
<meta name="supabase-api" content="https://<project-ref>.supabase.co/functions/v1/api">
```

El navegador solo necesita esa URL; no necesita la service role key. Si el meta tag está vacío, la app conserva el demo local y avisa cuando se intenta usar el modo seguro.

## Seguridad

- RLS está activado en todas las tablas y no hay políticas públicas; el acceso se realiza mediante la Edge Function con service role.
- Los árboles, las claves privadas, los códigos de acceso, los mensajes y el nombre del remitente se cifran en el navegador.
- La creación y actualización de árboles requiere una firma ECDSA del propietario.
- Los regalos solo se listan después de verificar un challenge del propietario, una sesión válida y ser el 25 de diciembre o el 6 de enero (00:00 UTC).
- Los IDs públicos, timestamps y metadatos de la base de datos siguen siendo visibles. Antes de producción añade rate limiting, monitoring y una revisión de seguridad.

## Desarrollo local

```bash
supabase start
supabase db push
supabase functions serve api --no-verify-jwt
```

Para desarrollo local, apunta `supabase-api` a `http://localhost:54321/functions/v1/api`.
