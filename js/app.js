const defaultState = {
    treeType: 'classic',
    treeColor: '#7a4540',
    ornamentType: 'mixed',
    ornamentColor: 'multi',
    lights: 'warm',
    topper: 'star',
    background: 'paper',
    snow: 'none',
    treeName: 'Tu nombre'
};

const state = { ...defaultState };

const ornamentColors = {
    red: ['#b84c42', '#d46a5e', '#8f3732'],
    gold: ['#c49a45', '#e0bc6a', '#a77b32'],
    silver: ['#b9bdb7', '#e0e2dc', '#929992'],
    multi: ['#b84c42', '#c49a45', '#4b8cce', '#f7f4e8', '#7fa36b']
};

const lightColors = {
    warm: ['#f6c85f', '#ffdf80', '#e9a23b'],
    colored: ['#d84b3e', '#7fa36b', '#4b8cce', '#e0bc6a', '#b86b9b'],
    white: ['#ffffff', '#f4f1df', '#e4e7df']
};

const treeColors = ['#7a4540', '#2f5b45', '#1f4538', '#496b4f', '#334b63', '#6b4c71', '#a06a3f', '#303630'];

function shadeColor(hex, amount) {
    const value = hex.replace('#', '');
    const number = parseInt(value, 16);
    const clamp = (channel) => Math.max(0, Math.min(255, channel));
    const red = clamp((number >> 16) + amount);
    const green = clamp(((number >> 8) & 0x00ff) + amount);
    const blue = clamp((number & 0x0000ff) + amount);
    return `#${((red << 16) | (green << 8) | blue).toString(16).padStart(6, '0')}`;
}

function starPoints(cx, cy, outerRadius, innerRadius) {
    const points = [];
    for (let index = 0; index < 10; index += 1) {
        const radius = index % 2 === 0 ? outerRadius : innerRadius;
        const angle = -Math.PI / 2 + index * Math.PI / 5;
        points.push(`${(cx + Math.cos(angle) * radius).toFixed(2)},${(cy + Math.sin(angle) * radius).toFixed(2)}`);
    }
    return points.join(' ');
}

function ornamentsSvg(cx, top, bottom, width, layerIndex) {
    const colors = ornamentColors[state.ornamentColor] || ornamentColors.multi;
    const count = state.ornamentType === 'mixed' ? 5 : 4;
    let output = '';

    for (let index = 0; index < count; index += 1) {
        const side = index % 2 === 0 ? -1 : 1;
        const x = cx + side * width * (0.12 + (index % 3) * 0.065);
        const y = top + (bottom - top) * (0.43 + (index % 3) * 0.14);
        const color = colors[(layerIndex + index) % colors.length];
        const radius = 7 + ((layerIndex + index) % 3);
        const isStar = state.ornamentType === 'stars' || (state.ornamentType === 'mixed' && index % 3 === 0);

        if (isStar) {
            output += `<polygon points="${starPoints(x, y, radius + 3, radius * 0.45)}" fill="${color}" stroke="#fff" stroke-opacity=".35" stroke-width="1"/>`;
        } else {
            output += `<circle cx="${x}" cy="${y}" r="${radius}" fill="${color}" stroke="#fff" stroke-opacity=".5" stroke-width="1.2"/>`;
            output += `<circle cx="${x - radius * 0.28}" cy="${y - radius * 0.28}" r="${radius * 0.22}" fill="#fff" opacity=".65"/>`;
        }
    }

    return output;
}

function lightsSvg(cx, bottom, width, layerIndex) {
    const colors = lightColors[state.lights] || lightColors.warm;
    const count = 6;
    let output = '';

    for (let index = 0; index < count; index += 1) {
        const x = cx - width * 0.34 + index * (width * 0.68 / (count - 1));
        const y = bottom - 13 - (index % 2) * 9;
        const color = colors[(index + layerIndex) % colors.length];
        output += `<circle class="tree-light" cx="${x}" cy="${y}" r="3.2" fill="${color}" filter="url(#lightGlow)" style="animation-delay:${(index * 0.22 + layerIndex * 0.13).toFixed(2)}s"/>`;
    }

    return output;
}

function topperSvg(cx, topY) {
    if (state.topper === 'none') {
        return '';
    }

    if (state.topper === 'angel') {
        return `<g class="tree-topper" fill="#c49a45" filter="url(#topperGlow)"><circle cx="${cx}" cy="${topY - 43}" r="10"/><path d="M${cx - 17} ${topY - 8} Q${cx} ${topY - 38} ${cx + 17} ${topY - 8} L${cx + 10} ${topY + 4} L${cx - 10} ${topY + 4} Z"/><path d="M${cx - 22} ${topY - 23} Q${cx - 34} ${topY - 40} ${cx - 27} ${topY - 48} Q${cx - 15} ${topY - 39} ${cx - 10} ${topY - 28} Z M${cx + 22} ${topY - 23} Q${cx + 34} ${topY - 40} ${cx + 27} ${topY - 48} Q${cx + 15} ${topY - 39} ${cx + 10} ${topY - 28} Z"/></g>`;
    }

    return `<polygon class="tree-topper" points="${starPoints(cx, topY - 30, 27, 11)}" fill="#c49a45" filter="url(#topperGlow)"/>`;
}

function buildTreeSvg() {
    const configs = {
        classic: { layers: 5, baseWidth: 360, layerHeight: 115, overlap: 45 },
        slim: { layers: 6, baseWidth: 295, layerHeight: 98, overlap: 36 },
        bushy: { layers: 4, baseWidth: 410, layerHeight: 135, overlap: 52 }
    };
    const config = configs[state.treeType] || configs.classic;
    const cx = 330;
    const baseY = 545;
    const layers = [];
    let topY = baseY;

    for (let index = 0; index < config.layers; index += 1) {
        const width = config.baseWidth - index * (config.baseWidth / (config.layers + 1)) * 0.82;
        const height = config.layerHeight;
        const bottom = baseY - index * (config.layerHeight - config.overlap);
        const top = bottom - height;
        const left = cx - width / 2;
        const right = cx + width / 2;
        topY = top;

        const path = `M${cx} ${top} C${cx - 18} ${top + 24} ${cx - width * 0.28} ${bottom - 34} ${left} ${bottom} C${cx - width * 0.25} ${bottom + 22} ${cx + width * 0.25} ${bottom + 22} ${right} ${bottom} C${cx + width * 0.28} ${bottom - 34} ${cx + 18} ${top + 24} ${cx} ${top} Z`;
        const underside = `M${left} ${bottom} Q${cx} ${bottom + 37} ${right} ${bottom} Q${cx} ${bottom + 12} ${left} ${bottom} Z`;
        let decorations = '';

        if (state.lights !== 'none') {
            decorations += lightsSvg(cx, bottom, width, index);
        }
        if (state.ornamentType !== 'none') {
            decorations += ornamentsSvg(cx, top, bottom, width, index);
        }

        layers.push(`<g><path d="${path}" fill="url(#treeGradient)"/><path d="${underside}" fill="${shadeColor(state.treeColor, -38)}" opacity=".52"/><path d="${path}" fill="none" stroke="${shadeColor(state.treeColor, 38)}" stroke-opacity=".24" stroke-width="2"/>${decorations}</g>`);
    }

    return `<svg viewBox="0 0 660 680" role="img" aria-label="Árbol de Navidad ${state.treeType}" xmlns="http://www.w3.org/2000/svg">
        <defs>
            <linearGradient id="treeGradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stop-color="${shadeColor(state.treeColor, 32)}"/>
                <stop offset=".48" stop-color="${state.treeColor}"/>
                <stop offset="1" stop-color="${shadeColor(state.treeColor, -32)}"/>
            </linearGradient>
            <linearGradient id="trunkGradient" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0" stop-color="#3d352c"/>
                <stop offset=".5" stop-color="#6b5942"/>
                <stop offset="1" stop-color="#352d25"/>
            </linearGradient>
            <radialGradient id="platformGradient" cx="50%" cy="30%" r="75%">
                <stop offset="0" stop-color="#ffffff"/>
                <stop offset=".72" stop-color="#f4f4ee"/>
                <stop offset="1" stop-color="#dedfd6"/>
            </radialGradient>
            <filter id="treeShadow" x="-30%" y="-30%" width="160%" height="180%">
                <feDropShadow dx="0" dy="14" stdDeviation="13" flood-color="#4b4b42" flood-opacity=".2"/>
            </filter>
            <filter id="lightGlow" x="-300%" y="-300%" width="700%" height="700%">
                <feGaussianBlur stdDeviation="4" result="blur"/>
                <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
            <filter id="topperGlow" x="-100%" y="-100%" width="300%" height="300%">
                <feGaussianBlur stdDeviation="5" result="blur"/>
                <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
            </filter>
        </defs>
        <ellipse cx="330" cy="608" rx="218" ry="30" fill="#dedfd6" opacity=".28"/>
        <path d="M110 565 L110 585 C110 632 550 632 550 585 L550 565 Z" fill="#e5e6de"/>
        <ellipse cx="330" cy="565" rx="220" ry="48" fill="url(#platformGradient)"/>
        <ellipse cx="330" cy="559" rx="178" ry="31" fill="#fff" opacity=".38"/>
        <g filter="url(#treeShadow)">
            <path d="M315 515 L345 515 L351 583 L309 583 Z" fill="url(#trunkGradient)"/>
            ${layers.join('')}
            ${topperSvg(cx, topY)}
        </g>
    </svg>`;
}

function updateTreeName() {
    const input = document.getElementById('treeName');
    const display = document.getElementById('treeNameDisplay');
    if (!input || !display) {
        return;
    }
    state.treeName = input.value;
    display.textContent = input.value.trim() || 'Tu nombre';
    updateGiftCount();
}

function updateGiftCount() {
    const counter = document.querySelector('.gift-info p:first-child');
    if (!counter) {
        return;
    }
    let gifts = [];
    try {
        const stored = JSON.parse(localStorage.getItem('abeto-gifts') || '[]');
        gifts = Array.isArray(stored) ? stored : [];
    } catch (error) {
        gifts = [];
    }
    const treeName = state.treeName.trim() || 'Tu nombre';
    const count = gifts.filter((gift) => gift.tree === treeName).length;
    counter.textContent = `${count} ${count === 1 ? 'regalo' : 'regalos'} bajo el árbol`;
}

function generateTree() {
    const container = document.getElementById('treeContainer');
    if (container) {
        const rendered = globalThis.ExchangeScene3D?.isAvailable()
            ? globalThis.ExchangeScene3D.renderTree(state, container)
            : false;
        if (!rendered) {
            container.innerHTML = buildTreeSvg();
        }
    }
    updateTreeName();
}

function generateSnow() {
    document.querySelectorAll('.snowflake').forEach((element) => element.remove());
    const scene = document.getElementById('scene');
    if (!scene) {
        return;
    }

    scene.classList.toggle('no-snow', state.snow === 'none');
    if (state.snow === 'none') {
        return;
    }

    const counts = { light: 18, medium: 35, heavy: 60 };
    const count = counts[state.snow] || 18;

    for (let index = 0; index < count; index += 1) {
        const snowflake = document.createElement('div');
        snowflake.className = 'snowflake';
        snowflake.textContent = index % 4 === 0 ? '❄' : '•';
        snowflake.style.left = `${Math.random() * 100}%`;
        snowflake.style.fontSize = `${7 + Math.random() * 10}px`;
        snowflake.style.animationDuration = `${5 + Math.random() * 5}s`;
        snowflake.style.animationDelay = `${Math.random() * 6}s`;
        scene.appendChild(snowflake);
    }
}

function setBackground() {
    const scene = document.getElementById('scene');
    if (scene) {
        scene.setAttribute('data-background', state.background);
    }
}

function setupButtonGroup(groupId, stateKey, callback) {
    const group = document.getElementById(groupId);
    if (!group) {
        return;
    }

    group.addEventListener('click', (event) => {
        const button = event.target.closest('.btn-option');
        if (!button) {
            return;
        }
        group.querySelectorAll('.btn-option').forEach((item) => {
            item.classList.remove('active');
            item.setAttribute('aria-pressed', 'false');
        });
        button.classList.add('active');
        button.setAttribute('aria-pressed', 'true');
        state[stateKey] = button.dataset.value;
        if (callback) {
            callback();
        }
    });
}

function setupColorGroup(groupId, stateKey, callback) {
    const group = document.getElementById(groupId);
    if (!group) {
        return;
    }

    group.addEventListener('click', (event) => {
        const button = event.target.closest('.color-btn');
        if (!button) {
            return;
        }
        group.querySelectorAll('.color-btn').forEach((item) => {
            item.classList.remove('active');
            item.setAttribute('aria-pressed', 'false');
        });
        button.classList.add('active');
        button.setAttribute('aria-pressed', 'true');
        state[stateKey] = button.dataset.value;
        if (callback) {
            callback();
        }
    });
}

function initializeAccessibility() {
    document.querySelectorAll('.color-btn[title]').forEach((button) => {
        button.setAttribute('aria-label', button.title);
    });
    document.querySelectorAll('.control-group').forEach((group) => {
        const label = group.querySelector('.control-label');
        const control = group.querySelector('.button-group, .color-options');
        if (label && control) {
            control.setAttribute('role', 'group');
            control.setAttribute('aria-label', label.textContent);
        }
    });
    updateUIFromState();
}

function initializeControls() {
    setupButtonGroup('treeTypeGroup', 'treeType', generateTree);
    setupColorGroup('treeColorGroup', 'treeColor', generateTree);
    setupButtonGroup('ornamentGroup', 'ornamentType', generateTree);
    setupColorGroup('ornamentColorGroup', 'ornamentColor', generateTree);
    setupButtonGroup('lightsGroup', 'lights', generateTree);
    setupButtonGroup('topperGroup', 'topper', generateTree);
    setupButtonGroup('backgroundGroup', 'background', setBackground);
    setupButtonGroup('snowGroup', 'snow', generateSnow);

    const nameInput = document.getElementById('treeName');
    if (nameInput) {
        nameInput.addEventListener('input', updateTreeName);
    }
    initializeAccessibility();
}

function updateButtonGroup(groupId, value) {
    const group = document.getElementById(groupId);
    if (!group) {
        return;
    }
    group.querySelectorAll('.btn-option').forEach((button) => {
        const active = button.dataset.value === value;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
    });
}

function updateColorGroup(groupId, value) {
    const group = document.getElementById(groupId);
    if (!group) {
        return;
    }
    group.querySelectorAll('.color-btn').forEach((button) => {
        const active = button.dataset.value === value;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
    });
}

function updateUIFromState() {
    updateButtonGroup('treeTypeGroup', state.treeType);
    updateColorGroup('treeColorGroup', state.treeColor);
    updateButtonGroup('ornamentGroup', state.ornamentType);
    updateColorGroup('ornamentColorGroup', state.ornamentColor);
    updateButtonGroup('lightsGroup', state.lights);
    updateButtonGroup('topperGroup', state.topper);
    updateButtonGroup('backgroundGroup', state.background);
    updateButtonGroup('snowGroup', state.snow);

    const nameInput = document.getElementById('treeName');
    if (nameInput) {
        nameInput.value = state.treeName;
    }
}

function randomizeTree() {
    const pick = (items) => items[Math.floor(Math.random() * items.length)];
    state.treeType = pick(['classic', 'slim', 'bushy']);
    state.treeColor = pick(treeColors);
    state.ornamentType = pick(['balls', 'stars', 'mixed', 'none']);
    state.ornamentColor = pick(Object.keys(ornamentColors));
    state.lights = pick(['warm', 'colored', 'white', 'none']);
    state.topper = pick(['star', 'angel', 'none']);
    state.background = pick(['paper', 'snow', 'night', 'none']);
    state.snow = pick(['light', 'medium', 'heavy', 'none']);
    updateUIFromState();
    generateTree();
    setBackground();
    generateSnow();
    showToast('Has creado un árbol nuevo', 'success');
}

function resetTree() {
    Object.assign(state, defaultState);
    updateUIFromState();
    generateTree();
    setBackground();
    generateSnow();
    showToast('Árbol restablecido', 'success');
}

function getGiftUrl() {
    const giftUrl = new URL('gift.html', window.location.href);
    giftUrl.searchParams.set('tree', state.treeName.trim() || 'Tu nombre');
    giftUrl.searchParams.set('type', state.treeType);
    giftUrl.searchParams.set('color', state.treeColor);
    giftUrl.searchParams.set('ornaments', state.ornamentType);
    giftUrl.searchParams.set('ornamentColor', state.ornamentColor);
    giftUrl.searchParams.set('lights', state.lights);
    giftUrl.searchParams.set('topper', state.topper);
    giftUrl.searchParams.set('background', state.background);
    giftUrl.searchParams.set('snow', state.snow);
    return giftUrl;
}

function applySharedTree() {
    const params = new URLSearchParams(window.location.search);
    const mappings = {
        type: ['treeType', ['classic', 'slim', 'bushy']],
        color: ['treeColor', treeColors],
        ornaments: ['ornamentType', ['balls', 'stars', 'mixed', 'none']],
        ornamentColor: ['ornamentColor', Object.keys(ornamentColors)],
        lights: ['lights', ['warm', 'colored', 'white', 'none']],
        topper: ['topper', ['star', 'angel', 'none']],
        background: ['background', ['paper', 'snow', 'night', 'none']],
        snow: ['snow', ['light', 'medium', 'heavy', 'none']]
    };

    Object.entries(mappings).forEach(([parameter, [key, allowedValues]]) => {
        const value = params.get(parameter);
        if (allowedValues.includes(value)) {
            state[key] = value;
        }
    });
    generateTree();
    setBackground();
    generateSnow();
}

async function copyTreeLink(message, url = window.location.href) {
    try {
        await navigator.clipboard.writeText(url);
        showToast(message, 'success');
    } catch (error) {
        showToast('Tu árbol está listo para compartir', 'info');
    }
}

async function shareTree() {
    const shareUrl = getGiftUrl().toString();

    if (navigator.share) {
        try {
            await navigator.share({
                title: 'Mi árbol de Navidad',
                text: 'Mira el árbol de Navidad que he creado',
                url: shareUrl
            });
            return;
        } catch (error) {
            if (error.name === 'AbortError') {
                return;
            }
        }
    }
    await copyTreeLink('Enlace copiado. ¡Comparte tu árbol!', shareUrl);
}

function toggleFullscreen() {
    const scene = document.getElementById('scene');
    if (!scene) {
        return;
    }
    if (!document.fullscreenElement) {
        scene.requestFullscreen?.();
    } else {
        document.exitFullscreen?.();
    }
}

function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    if (!container) {
        return;
    }
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    const icon = type === 'success' ? '✓' : type === 'error' ? '!' : 'i';
    toast.innerHTML = `<span>${icon}</span><span></span>`;
    toast.lastElementChild.textContent = message;
    container.appendChild(toast);
    setTimeout(() => {
        toast.classList.add('removing');
        setTimeout(() => toast.remove(), 250);
    }, 3000);
}

function init() {
    generateTree();
    setBackground();
    generateSnow();
    initializeControls();

    document.getElementById('randomizeBtn')?.addEventListener('click', randomizeTree);
    document.getElementById('resetBtn')?.addEventListener('click', resetTree);
    document.getElementById('downloadBtn')?.addEventListener('click', shareTree);
    document.getElementById('accessBtn')?.addEventListener('click', () => copyTreeLink('Enlace del árbol copiado', window.location.href));
    document.getElementById('fullscreenBtn')?.addEventListener('click', toggleFullscreen);
    window.addEventListener('storage', updateGiftCount);
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
