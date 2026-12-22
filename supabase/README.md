# Supabase

Esta carpeta contiene la base de datos Postgres y la Edge Function المستخدمة por Exchange (By Essential) para persistir árboles y regalos con cifrado de extremo a extremo.

## Estructura

- `migrations/001_initial_schema.sql`: tablas `trees`, `gifts`, `challenges` y `sessions`, índices y RLS activado.
- `migrations/002_tree_access_codes.sql`: hashes y copias cifradas de los códigos público/privado, clave del árbol envuelta con el código público e índices únicos.
- `functions/api/index.js`: API de la Edge Function para crear/leer/actualizar árboles cifrados, resolver códigos públicos, dejar regalos cifrados y verificar al propietario con el código privado.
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

## Despliegue en GitHub Pages + Jekyll

GitHub Pages con Jekyll solo publica el frontend estático. La Edge Function debe publicarse por separado en Supabase; no uses una ruta `/functions/v1/api` de GitHub Pages ni `localhost` en producción.

Para el proyecto `watxedhvjdnvnvhvtlan`:

1. Aplica las migrations de la base de datos:

   ```bash
   supabase link --project-ref watxedhvjdnvnvhvtlan
   supabase db push
   ```

   Si la migration `001` ya está aplicada, aplica solamente `002_tree_access_codes.sql`. También puedes ejecutar `001_initial_schema.sql` y `002_tree_access_codes.sql`, en ese orden, desde el SQL Editor de Supabase.

2. Publica la Edge Function con el nombre `api`:

   ```bash
   supabase functions deploy api --project-ref watxedhvjdnvnvhvtlan
   ```

   Si no usas el CLI, crea o actualiza en el panel una Edge Function llamada `api` con el contenido de `supabase/functions/api/index.js` y con `verify_jwt = false`.

3. Comprueba que la función responde:

   ```bash
   curl -fsS https://watxedhvjdnvnvhvtlan.supabase.co/functions/v1/api/health
   ```

   Debe devolver `{"ok":true}`. Comprueba también el preflight CORS desde el origen de Pages:

   ```bash
   curl -i -X OPTIONS 'https://watxedhvjdnvnvhvtlan.supabase.co/functions/v1/api/trees' \
     -H 'Origin: https://essentialsoftware-tech.github.io' \
     -H 'Access-Control-Request-Method: POST' \
     -H 'Access-Control-Request-Headers: content-type'
   ```

   Debe responder `204` con `access-control-allow-origin` y los métodos/cabeceras permitidos.

4. Mantén en `create.html` y `gift.html` la URL pública de la función:

   ```html
   <meta name="supabase-api" content="https://watxedhvjdnvnvhvtlan.supabase.co/functions/v1/api">
   ```

   El navegador no necesita la service role key. Si cambias de proyecto, actualiza las dos meta tags y usa el nuevo project ref en los comandos.

5. Fusiona este PR en `main` para que el workflow `Deploy Jekyll with GitHub Pages dependencies preinstalled` publique el frontend en `https://essentialsoftware-tech.github.io/exchange/`. El despliegue de Supabase es independiente y no lo realiza ese workflow.

6. Prueba el flujo completo: crea un árbol, copia el código público, abre `gift.html?code=...` o introduce el código en la página de regalos y deja un regalo. Para editar o ver los regalos, usa el código privado desde **Código de acceso privado**.

## Códigos de acceso

- **Público:** se comparte con quien quiere dejar un regalo. El navegador calcula su hash y usa `POST /gift-context` para recuperar solo el contexto cifrado necesario. Al enviar el regalo, `POST /gifts` exige ese mismo hash público.
- **Privado:** se usa para editar o ver los regalos. El navegador calcula su hash y usa `POST /trees/unlock`; solo si coincide con el hash almacenado recibe las claves envueltas. Después firma un challenge para obtener la sesión de propietario.
- Ambos códigos se generan al crear el árbol. Se almacenan cifrados con una clave AES independiente y como hashes SHA-256; nunca se guardan en texto claro. El enlace público no contiene `treeKey` ni la configuración del árbol.
- Las respuestas públicas no incluyen las claves privadas, los códigos privados ni sus hashes. La actualización y el listado de regalos siguen requiriendo la sesión de propietario.

Los árboles creados antes de la migration `002` no tienen códigos nuevos que se puedan recuperar del ciphertext existente; hay que crearlos de nuevo para usar este flujo.

## Seguridad

- RLS está activado en todas las tablas y no hay políticas públicas; el acceso se realiza mediante la Edge Function con service role.
- Los árboles, las claves privadas, los códigos de acceso, los mensajes y el nombre del remitente se cifran en el navegador; los códigos también se guardan como hashes.
- La creación y actualización de árboles requiere una firma ECDSA del propietario, y el desbloqueo inicial exige el código privado.
- Los regalos solo se listan después de verificar un challenge del propietario, una sesión válida y ser el 25 de diciembre o el 6 de enero (00:00 UTC).
- Los IDs públicos, timestamps y metadatos de la base de datos siguen siendo visibles. Antes de producción añade rate limiting, monitoring y una revisión de seguridad.

## Desarrollo local

```bash
supabase start
supabase db push
supabase functions serve api --no-verify-jwt
```

Para desarrollo local, apunta `supabase-api` a `http://localhost:54321/functions/v1/api`.
