(() => {
    const root = globalThis;
    const colors = {
        red: '#b84c42',
        green: '#4f6f52',
        blue: '#4b8cce',
        gold: '#c49a45',
        plum: '#7a4b62'
    };
    const ribbons = {
        gold: '#ffdf9b',
        white: '#f8f9f4',
        red: '#b84c42',
        green: '#4f6f52'
    };
    const shapes = {
        square: 'Cuadrado',
        cylinder: 'Cilíndrico',
        heart: 'Corazón'
    };
    const legacyShapes = {
        small: 'square',
        medium: 'square',
        large: 'square'
    };

    function hasOwn(object, key) {
        return Object.prototype.hasOwnProperty.call(object, key);
    }

    function normalize(style = {}, index = 0) {
        const value = style && typeof style === 'object' ? style : {};
        const colorKeys = Object.keys(colors);
        const shapeKeys = Object.keys(shapes);
        const requestedShape = hasOwn(shapes, value.shape)
            ? value.shape
            : (value.shape === 'cylindrical' ? 'cylinder' : legacyShapes[value.size]);
        return {
            color: hasOwn(colors, value.color) ? value.color : colorKeys[index % colorKeys.length],
            ribbonColor: hasOwn(ribbons, value.ribbonColor) ? value.ribbonColor : (index % 2 === 0 ? 'gold' : 'white'),
            shape: requestedShape || shapeKeys[index % shapeKeys.length]
        };
    }

    function resolve(style, index) {
        const normalized = normalize(style, index);
        return {
            color: colors[normalized.color],
            ribbonColor: ribbons[normalized.ribbonColor],
            shape: normalized.shape
        };
    }

    root.ExchangeGiftStyle = {
        colors,
        ribbons,
        shapes,
        normalize,
        resolve
    };
})();
