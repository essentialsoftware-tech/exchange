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
    const sizes = {
        small: .65,
        medium: .77,
        large: .89
    };

    function hasOwn(object, key) {
        return Object.prototype.hasOwnProperty.call(object, key);
    }

    function normalize(style = {}, index = 0) {
        const value = style && typeof style === 'object' ? style : {};
        const colorKeys = Object.keys(colors);
        const sizeKeys = Object.keys(sizes);
        return {
            color: hasOwn(colors, value.color) ? value.color : colorKeys[index % colorKeys.length],
            ribbonColor: hasOwn(ribbons, value.ribbonColor) ? value.ribbonColor : (index % 2 === 0 ? 'gold' : 'white'),
            size: hasOwn(sizes, value.size) ? value.size : sizeKeys[index % sizeKeys.length]
        };
    }

    function resolve(style, index) {
        const normalized = normalize(style, index);
        return {
            color: colors[normalized.color],
            ribbonColor: ribbons[normalized.ribbonColor],
            size: sizes[normalized.size]
        };
    }

    root.ExchangeGiftStyle = {
        colors,
        ribbons,
        sizes,
        normalize,
        resolve
    };
})();
