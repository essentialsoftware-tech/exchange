# Exchange (By Essential)

Aplicación web para crear árboles de Navidad digitales en 3D, personalizarlos, compartirlos y dejar regalos con mensajes.

Incluye un **demo local sin backend** y una integración opcional con **Supabase** para persistir árboles y regalos con cifrado de extremo a extremo.

## Páginas

- **`index.html`**: landing page predeterminada; es la primera página que se muestra al abrir la app.
- **`create.html`**: editor visual del árbol, guardado seguro, acceso de propietario y apertura de regalos.
- **`gift.html`**: formulario para dejar un mensaje bajo un árbol.

## Demo local

- No necesita base de datos ni configuración.
- El árbol se renderiza en 3D con Three.js y tiene fallback SVG si la biblioteca no está disponible.
- Al compartir desde el editor, el enlace incluye el nombre y la configuración del árbol como parámetros de la URL.
- Los regalos del demo se guardan en `localStorage` del navegador que los crea.
- Los regalos locales no se envían a un servidor ni están disponibles en otros dispositivos.
- Los regalos pueden dejarse en cualquier fecha, pero sus mensajes solo se abren durante el 25 de diciembre y el 6 de enero, desde las 00:00 UTC de cada día.

## Modo Supabase con E2EE

La integración está preparada en `supabase/` y requiere un proyecto de Supabase y la URL de su Edge Function.

- El navegador genera las claves y cifra el contenido antes de enviarlo.
- Los árboles, las claves privadas, los códigos de acceso, los mensajes y el nombre del remitente no se guardan en texto claro.
- El código de acceso se muestra una vez y se usa para envolver las claves privadas; no se envía al servidor.
- Los regalos se cifran para la clave pública del propietario.
- La creación y actualización de árboles requiere firma ECDSA; listar regalos requiere un challenge, una sesión válida y ser el 25 de diciembre o el 6 de enero.
- Supabase almacena ciphertext, claves públicas, claves envueltas, IDs públicos y metadatos. RLS está activado y el acceso se realiza mediante la Edge Function.

Para configurar el proyecto remoto, sigue [supabase/README.md](supabase/README.md). No se crea una base de datos remota ni se despliega la función con este cambio.

## Experiencia de usuario

- Sistema visual **Material 3 Expressive** con tokens tonales, chips, tarjetas redondeadas y motion spring.
- Tipografía **Xmind** de Google Fonts en toda la interfaz.
- Modelos 3D interactivos para el árbol y las cajas de regalo, con rotación arrastrable y adaptación a la pantalla.
- Personalización de cada regalo con color de caja, color de lazo y tamaño; el estilo se cifra junto con el mensaje en el modo seguro.
- Tres tipos de árbol, ocho colores, ornamentos, luces, remates, fondos y nieve.
- Diseño responsive para escritorio, tablet y móvil.
- Navegación consistente, enlace de salto, foco visible para teclado, estados `aria-pressed` y grupos etiquetados.
- Contador local de regalos en el editor.
- Animaciones que se reducen con `prefers-reduced-motion`.

## Cómo usar la demo

1. Ejecuta un servidor local:

   ```bash
   python3 -m http.server 8000
   ```

2. Abre [http://localhost:8000](http://localhost:8000).
3. Ve a **Crear** y personaliza tu árbol.
4. Pulsa **Guardar y compartir** para copiar el enlace.
5. Abre **Regalos** desde ese enlace y escribe tu nombre y mensaje.

Para usar el modo seguro, completa el meta tag `supabase-api` en `create.html` y `gift.html` con la URL de tu Edge Function.

## Estructura del proyecto

```text
index.html                         Landing page predeterminada
create.html                        Editor del árbol
gift.html                          Formulario de regalos
css/styles.css                     Estilo base y editor
css/pages.css                      Landing, regalos y mejoras de UI
css/material-expressive.css        Tokens y componentes Material 3 Expressive
js/app.js                          Renderizado, controles y sesión segura
js/scene3d.js                      Escenas 3D de árbol y regalos
js/gift-style.js                   Opciones de color, lazo y tamaño de los regalos
js/crypto.js                       Cifrado E2EE en el navegador
js/gift-date.js                    Fecha de apertura de los regalos
js/supabase.js                     Cliente de la Edge Function
js/gift.js                         Regalos locales y cifrados
supabase/                          Migrations, Edge Function y configuración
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
- Supabase Postgres, RLS y Edge Functions
- Google Fonts: Xmind
- `localStorage` para el demo local

## Verificación

Comprueba la sintaxis de los scripts:

```bash
node --check js/app.js
node --check js/gift.js
node --check js/scene3d.js
node --check js/gift-style.js
node --check js/crypto.js
node --check js/gift-date.js
node --check js/supabase.js
node --check supabase/functions/api/index.js
```

Ejecuta las pruebas de E2EE y de la Edge Function:

```bash
node --test tests/*.test.mjs
```

Sirve la app y revisa los flujos en escritorio y móvil:

```bash
python3 -m http.server 8000
```

## Licencia

Consulta el archivo [LICENSE](LICENSE) para ver los detalles.
