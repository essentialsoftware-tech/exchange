# Exchange (By Essential)

Aplicación web para crear árboles de Navidad digitales en 3D, personalizarlos, compartirlos y dejar regalos con mensajes.

Incluye un **demo local explícito sin backend** y una integración con **Vercel** (Vercel Postgres + Serverless Functions) para persistir árboles, regalos y códigos con cifrado de extremo a extremo. El flujo normal siempre usa la API; los errores del servidor se muestran sin fallback silencioso a `localStorage`.

## Páginas

- **`index.html`**: landing page predeterminada; es la primera página que se muestra al abrir la app.
- **`create.html`**: editor visual del árbol, guardado seguro, acceso de propietario y apertura de regalos.
- **`gift.html`**: formulario para dejar un mensaje bajo un árbol.

## Demo local explícito

- Solo se activa abriendo `gift.html?demo=local&tree=NOMBRE` (o un enlace local antiguo que incluya `tree`). No se activa como fallback cuando falla la API.
- No necesita base de datos ni configuración.
- El árbol se renderiza en 3D con Three.js y tiene fallback SVG si la biblioteca no está disponible.
- El demo local conserva la configuración mediante parámetros de la URL; el modo seguro comparte un enlace público con la estructura `/CODIGO`.
- Los regalos del demo se guardan en `localStorage` del navegador que los crea, únicamente porque el usuario abrió expresamente el demo local.
- Los regalos locales no se envían a un servidor ni están disponibles en otros dispositivos.
- El formulario normal sin código público ni `demo=local` muestra un error y no escribe regalos en el navegador.

## Modo seguro con E2EE (Vercel)

La integración está preparada en `api/` y `migrations/` y requiere un proyecto de Vercel con Vercel Postgres.

- Al crear un árbol, el navegador genera un **código público de 9 caracteres** y un **código privado de 24 caracteres** independientes, además de las claves de cifrado. Los enlaces antiguos con códigos de 24 caracteres siguen siendo válidos.
- El código público se comparte como un enlace con la estructura `https://tu-app.app/CODIGO` de 9 caracteres, sin incluir la configuración ni la clave del árbol en la URL. Permite cargar el árbol cifrado y añadir regalos en la nube; los enlaces antiguos con `gift.html?code=...` también siguen funcionando.
- El código privado se muestra desde el menú **Mi árbol → Ver código privado** después de verificar al propietario. Desde la página pública puedes pulsar **Acceder como propietario** e introducirlo para abrir el editor con control completo; no se incluye en el enlace público.
- El último árbol guardado se recuerda en el navegador mediante cookies limitadas a `create.html`. Al abrir esa página, la app comprueba que el código público y el privado coincidan antes de restaurar el editor; el acceso explícito desde `gift.html` tiene prioridad.
- Los códigos se cifran con una clave AES separada y se guardan también como hashes SHA-256. El servidor comprueba los hashes; el código privado no se envía en texto claro al resolver el acceso de propietario.
- Las claves privadas del propietario se envuelven con el código privado. El código público solo puede desenvolver la clave necesaria para cifrar regalos, no las claves privadas ni los regalos.
- Los regalos se cifran para la clave pública del propietario. Crear un regalo exige el hash del código público; actualizar el árbol o listar regalos exige una sesión obtenida con el código privado.
- El árbol y las cajas de regalo se renderizan en la misma escena 3D. El contador muestra el total agregado disponible para el código público o el propietario; hasta seis cajas se muestran visualmente, sin revelar estilos, mensajes, remitentes ni contenido cifrado de otros regalos. En el demo local se usan los regalos y estilos reales del navegador; el propietario puede ver los estilos descifrados al abrir sus regalos.
- La creación y actualización de árboles requiere firma ECDSA; listar regalos requiere un challenge, una sesión válida y ser el 25 de diciembre o el 6 de enero.
- Vercel Postgres almacena ciphertext, hashes y copias cifradas de los códigos, claves públicas, claves envueltas, IDs públicos y metadatos. El acceso se realiza exclusivamente mediante la Serverless Function.

Para configurar el proyecto en Vercel, sigue la sección [Despliegue en Vercel](#despliegue-en-vercel) de este README.

## Experiencia de usuario

- Sistema visual cálido y editorial, con superficies de papel, tokens tonales y motion suave.
- Tipografía **Fraunces** para los títulos y **Nunito Sans** para el texto, con una paleta de crema, terracota y salvia.
- Modelo 3D interactivo que combina el árbol y las cajas de regalo, con rotación arrastrable, adaptación a la pantalla y contador de regalos.
- Personalización de cada regalo con color de caja, color de lazo y forma; el estilo se cifra junto con el mensaje en el modo seguro.
- Tres tipos de árbol, ocho colores, ornamentos, luces, remates, fondos y nieve.
- Diseño responsive para escritorio, tablet y móvil.
- Navegación consistente, enlace de salto, foco visible para teclado, estados `aria-pressed` y grupos etiquetados.
- Persistencia de árboles, regalos y códigos en Vercel Postgres en el modo seguro.
- Animaciones que se reducen con `prefers-reduced-motion`.

## Cómo usar la app

1. Configura Vercel Postgres y ejecuta `vercel dev` (consulta [Despliegue en Vercel](#despliegue-en-vercel)).
2. Abre `create.html`, personaliza tu árbol y pulsa **Ver URL con código público** para guardarlo en la API y generar el enlace público, o **Ver código privado** para mostrarlo después de verificar al propietario.
3. Abre el enlace público con la estructura `/CODIGO`, o introduce el código público en el campo **Enlace público del árbol**, y escribe tu nombre y mensaje.
4. Para editar el árbol o ver sus regalos, pulsa **Acceder como propietario** en el enlace público e introduce el código privado; también puedes usar **Mi árbol → Ver código privado** después de verificar al propietario.
5. Para probar el demo sin backend, abre expresamente `gift.html?demo=local&tree=Lucia` desde un servidor local. Este modo no guarda datos en la API.

## Estructura del proyecto

```text
index.html                         Landing page predeterminada
create.html                        Editor del árbol
gift.html                          Formulario de regalos
css/styles.css                     Estilo base y editor
css/pages.css                      Landing, regalos y mejoras de UI
css/material-expressive.css        Tokens y componentes base
css/cozy.css                       Tema visual cálido y editorial
js/app.js                          Renderizado, controles y sesión segura
js/scene3d.js                      Escenas 3D de árbol y regalos
js/gift-style.js                   Opciones de color, lazo y forma de los regalos
js/crypto.js                       Cifrado E2EE en el navegador
js/gift-date.js                    Fecha de apertura de los regalos
js/api.js                          Cliente de la API de Vercel
js/access-code.js                  Generación y lectura de enlaces públicos /CODIGO
js/owner-cookies.js                Recuerdo del último árbol de propietario en el navegador
js/gift.js                         Regalos locales explícitos y cifrados
vercel.json                        Rewrite de enlaces públicos /CODIGO
api/index.js                       Handler compartido y lógica de dominio
api/trees.js                       POST /api/trees
api/tree.js                        GET/PUT /api/tree?id=...
api/gifts.js                       POST/GET /api/gifts
api/gift-context.js                POST /api/gift-context
api/unlock.js                      POST /api/unlock
api/challenge.js                   POST /api/challenge?treeId=...
api/verify.js                      POST /api/verify?treeId=...
api/health.js                      GET /api/health
api/db.js                          Cliente de Vercel Postgres
migrations/001_initial_schema.sql  Tablas trees, gifts, challenges, sessions
migrations/002_tree_access_codes.sql  Códigos de acceso público/privado
package.json                       Dependencias (@vercel/postgres)
```

## Personalización

| Opción | Opciones |
| --- | --- |
| Tipo de árbol | Clásico, Esbelto, Frondoso |
| Color | Granate, bosque, noche, salvia, azul, ciruela, cobre y carbón |
| Ornamentos | Bolas, estrellas, mixto o ninguno |
| Color de ornamentos | Rojo, oro, plateado o multicolor |
| Luces | Cálidas, colores, blancas o ninguna |
| Remate | Estrella, ángel o ninguno |
| Fondo | Marfil, nieve, noche o transparente |
| Nieve | Ligera, media, intensa o ninguna |

## Tecnología

- HTML5, CSS3 y JavaScript vanilla
- Three.js para modelos 3D, con fallback SVG
- Web Crypto API para E2EE
- Vercel Postgres (Neon) para persistencia
- Vercel Serverless Functions (Node.js) para la API
- Google Fonts: Fraunces y Nunito Sans
- `localStorage` únicamente para el demo local explícito; el modo seguro no lo usa como fallback

## Despliegue en Vercel

### 1. Crear la base de datos

1. Crea un proyecto en [Vercel](https://vercel.com).
2. En el dashboard del proyecto, ve a **Storage** y crea una base de datos **Postgres**.
3. Vercel auto-generará la variable de entorno `POSTGRES_URL`.

### 2. Aplicar las migrations

Ejecuta las migrations SQL desde el dashboard de Vercel Postgres (pestaña **Data** → **Query**) o con el CLI:

```bash
vercel env pull .env.local
# Luego ejecuta las queries en el SQL editor de Vercel Postgres
```

O con `psql` usando la connection string de Vercel:

```bash
psql "$POSTGRES_URL" -f migrations/001_initial_schema.sql
psql "$POSTGRES_URL" -f migrations/002_tree_access_codes.sql
```

### 3. Desplegar

```bash
vercel --prod
```

Vercel detectará automáticamente:
- El frontend estático (HTML/CSS/JS en la raíz)
- Los endpoints Serverless Function planos en `api/` para árboles, regalos, contexto, desbloqueo, challenges y health
- La rewrite de `vercel.json`, que sirve `gift.html` para las URLs `/CODIGO`

### 4. Variables de entorno

Vercel Postgres inyecta automáticamente `POSTGRES_URL` al crear la base de datos. No se necesitan variables adicionales para el frontend; la API se monta en `/api` del mismo dominio.

### Enrutado de la API

- El frontend usa endpoints GET/POST planos: `/api/trees`, `/api/tree?id=...`, `/api/gifts`, `/api/gift-context`, `/api/unlock`, `/api/challenge` y `/api/verify`.
- No se depende de una rewrite dinámica para conservar los segmentos de las rutas.
- Las respuestas del servidor que no son JSON se rechazan para evitar sesiones de propietario inválidas.

### Códigos de acceso

- **Público:** se comparte como `https://tu-app.app/CODIGO` con 9 caracteres. El navegador calcula su hash y usa `POST /api/gift-context` para recuperar solo el contexto cifrado necesario. Al enviar el regalo, `POST /api/gifts` exige ese mismo hash público.
- **Privado:** se usa para editar o ver los regalos. El navegador calcula su hash y usa `POST /api/unlock`; solo si coincide con el hash almacenado recibe las claves envueltas. Después firma un challenge para obtener la sesión de propietario.
- Ambos códigos se generan al crear el árbol. En el servidor se almacenan cifrados con una clave AES independiente y como hashes SHA-256. Las cookies de recuerdo guardan el par solo en el navegador para `create.html` y no se envían a la API; el enlace público no contiene `treeKey` ni la configuración del árbol.
- Las respuestas públicas no incluyen las claves privadas, los códigos privados ni sus hashes. La actualización y el listado de regalos siguen requiriendo la sesión de propietario.

Los árboles creados antes de la migration `002` no tienen códigos nuevos que se puedan recuperar del ciphertext existente; hay que crearlos de nuevo para usar este flujo.

## Seguridad

- El acceso a la base de datos se realiza exclusivamente mediante la Serverless Function; no hay exposición directa de la base de datos.
- Las cookies de recuerdo no pueden ser `HttpOnly` porque se leen desde JavaScript; el código privado de esas cookies es legible por JavaScript del mismo origen. Se limitan a `create.html` y usan `Secure` en HTTPS y `SameSite=Strict`.
- Los árboles, las claves privadas, los códigos de acceso, los mensajes y el nombre del remitente se cifran en el navegador; los códigos también se guardan como hashes en el servidor.
- La creación y actualización de árboles requiere una firma ECDSA del propietario, y el desbloqueo inicial exige el código privado.
- Los regalos solo se listan después de verificar un challenge del propietario, una sesión válida y ser el 25 de diciembre o el 6 de enero (00:00 UTC).
- Los IDs públicos, timestamps y metadatos de la base de datos siguen siendo visibles. Antes de producción añade rate limiting, monitoring y una revisión de seguridad.

## Desarrollo local

```bash
npm install
vercel dev
```

Para desarrollo local con Vercel Postgres, necesitas una base de datos remota o configura `POSTGRES_URL` en `.env.local`.

## Verificación

Comprueba la sintaxis de los scripts:

```bash
node --check js/app.js
node --check js/gift.js
node --check js/scene3d.js
node --check js/gift-style.js
node --check js/crypto.js
node --check js/gift-date.js
node --check js/api.js
node --check js/access-code.js
node --check js/owner-cookies.js
for file in api/*.js; do node --check "$file"; done
```

Ejecuta las pruebas de E2EE y de la API:

```bash
npm test
# o
node --test tests/*.test.mjs
```

Para revisar el demo local explícito en escritorio y móvil:

```bash
python3 -m http.server 8000
# Abre http://localhost:8000/gift.html?demo=local&tree=Lucia
```

El editor y la compartición de árboles en la nube requieren `vercel dev` con Postgres configurado.

## Licencia

Consulta el archivo [LICENSE](LICENSE) para ver los detalles.
