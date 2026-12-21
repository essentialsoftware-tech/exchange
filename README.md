# exchange

An alternative to [abeto.app](https://abeto.app) to create digital Christmas trees.

## Features

- Minimalist, Abeto-inspired visual design with an ivory background, serif typography, and a sculpted tree on a circular platform
- Multiple tree types: Classic, Slim, and Bushy
- Eight tree colors, including forest green, burgundy, blue, and copper
- Ornaments: balls, stars, mixed, or none
- Lights: warm, colored, white, or none
- Tree toppers: star, angel, or none
- Backgrounds: ivory, snow, night, or transparent
- Optional snowfall effects
- Custom tree name and sharing action
- Randomize, reset, and fullscreen controls
- Responsive layout for desktop, tablet, and mobile

## Pages

- `index.html`: landing page with links to create a tree or leave a gift
- `create.html`: tree editor and sharing action
- `gift.html`: gift form with a tree name from the shared URL and local browser storage

The sharing action on `create.html` copies a link to `gift.html` with the current tree name and design.
Gift messages in this static version are stored in the visitor's browser with `localStorage`; no backend is required.

## Getting started

Open `index.html` in your browser. No build step or dependencies are required.

```bash
python -m http.server 8000
```

Then visit `http://localhost:8000`.

## Tech stack

- HTML5
- CSS3 with responsive layouts and subtle animations
- Vanilla JavaScript with inline SVG tree rendering
- Google Fonts: Cormorant Garamond and Inter

## Customization options

| Option | Choices |
| --- | --- |
| Tree type | Classic, Slim, Bushy |
| Tree color | Burgundy, forest, night green, sage, blue, plum, copper, charcoal |
| Ornaments | Balls, Stars, Mixed, None |
| Ornament color | Red, Gold, Silver, Multi |
| Lights | Warm, Colored, White, None |
| Topper | Star, Angel, None |
| Background | Ivory, Snow, Night, Transparent |
| Snowfall | Light, Medium, Heavy, None |

## License

See [LICENSE](LICENSE) for details.
