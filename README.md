# Exchange (By Essential)

Aplicación web de **Exchange (By Essential)** para crear árboles de Navidad digitales en 3D, personalizarlos y dejar regalos con mensajes.

Esta iteración es una **demo estática sin backend**: no incluye base de datos, cuentas de usuario ni sincronización entre dispositivos.

## Páginas

- **`index.html`**: landing page predeterminada; es la primera página que se muestra al abrir la app.
- **`create.html`**: editor visual del árbol, personalización y copia del enlace para compartir.
- **`gift.html`**: formulario para dejar un mensaje bajo un árbol.

## Demo local

- El árbol se renderiza en 3D con Three.js y incluye un fallback SVG si la biblioteca no está disponible.
- Al compartir desde el editor, el enlace incluye el nombre y la configuración del árbol como parámetros de la URL.
- Los regalos se muestran como modelos 3D y se guardan en `localStorage` del navegador que los crea.
- Los regalos no se envían a un servidor ni están disponibles en otros dispositivos.
- No hay recuperación de acceso ni persistencia del árbol en un backend.

## Experiencia de usuario

- Sistema visual **Material 3 Expressive** con tokens tonales, chips, tarjetas redondeadas y motion spring.
- Tipografía **Xmind** de Google Fonts en toda la interfaz.
- Modelos 3D interactivos para el árbol y las cajas de regalo, con rotación automática y adaptación al tamaño de pantalla.
- Tres tipos de árbol, ocho colores, ornamentos, luces, remates, fondos y nieve.
- Diseño responsive para escritorio, tablet y móvil.
- Navegación consistente entre las tres páginas y enlace para saltar al contenido.
- Foco visible para teclado, estados `aria-pressed`, grupos etiquetados y textos alternativos en los controles de color.
- Contador local de regalos en el editor.
- Animaciones sutiles que se reducen automáticamente con `prefers-reduced-motion`.

## Cómo usar la demo

1. Ejecuta un servidor local:

   ```bash
   python3 -m http.server 8000
   ```

2. Abre [http://localhost:8000](http://localhost:8000).
3. Ve a **Crear** y personaliza tu árbol.
4. Pulsa **Compartir mi árbol** para copiar el enlace.
5. Abre **Regalos** desde ese enlace y escribe tu nombre y mensaje.

## Estructura del proyecto

```text
index.html          Landing page
create.html         Editor del árbol
gift.html           Formulario de regalos
css/styles.css      Estilo base y editor
css/pages.css       Landing, regalos y mejoras de UI
css/material-expressive.css  Tokens y componentes Material 3 Expressive
js/app.js           Renderizado del árbol y controles
js/scene3d.js       Escenas 3D de árbol y regalos con Three.js
js/gift.js          Guardado local de regalos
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

- HTML5 y CSS3
- JavaScript vanilla
- Three.js para los modelos 3D, cargado desde CDN con fallback SVG
- Google Fonts: Xmind
- `localStorage` para la demo de regalos

## Verificación

Comprueba la sintaxis de los scripts:

```bash
node --check js/app.js
node --check js/gift.js
node --check js/scene3d.js
```

Después, sirve la app y revisa manualmente los tres flujos en escritorio y móvil:

```bash
python3 -m http.server 8000
```

## Licencia

Consulta el archivo [LICENSE](LICENSE) para ver los detalles.
