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
let secureSession = null;
let treeGifts = [];
let treeGiftCount = 0;

function getStoredTreeId() {
    try {
        return sessionStorage.getItem('abeto-last-tree');
    } catch (error) {
        return null;
    }
}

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
}

function normalizeGiftCount(value, fallback = 0) {
    const count = Number(value);
    return Number.isFinite(count) && count >= 0 ? Math.floor(count) : fallback;
}

function updateGiftCount() {
    const counter = document.getElementById('giftCount');
    if (counter) {
        counter.textContent = `${treeGiftCount} ${treeGiftCount === 1 ? 'regalo' : 'regalos'}`;
    }
}

function generateTree(gifts, giftCount) {
    if (Array.isArray(gifts)) {
        treeGifts = gifts.map((gift) => gift && typeof gift === 'object' ? {
            color: gift.color,
            ribbonColor: gift.ribbonColor,
            shape: gift.shape || gift.size
        } : null);
        if (giftCount === undefined) {
            treeGiftCount = gifts.length;
        }
    }
    if (giftCount !== undefined) {
        treeGiftCount = normalizeGiftCount(giftCount, treeGifts.length);
    }
    treeGiftCount = Math.max(treeGiftCount, treeGifts.length);
    const container = document.getElementById('treeContainer');
    if (container) {
        const rendered = globalThis.ExchangeScene3D?.isAvailable()
            ? globalThis.ExchangeScene3D.renderTree(state, container, treeGifts, treeGiftCount)
            : false;
        if (!rendered) {
            container.innerHTML = buildTreeSvg();
        }
    }
    updateGiftCount();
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
    secureSession = null;
    treeGifts = [];
    treeGiftCount = 0;
    try {
        sessionStorage.removeItem('abeto-last-tree');
    } catch (error) {
    }
    updateUIFromState();
    generateTree([], 0);
    setBackground();
    generateSnow();
    showToast('Árbol restablecido', 'success');
}

function getTreePayload() {
    const payload = {
        ownerName: state.treeName.trim() || 'Tu nombre',
        treeType: state.treeType,
        treeColor: state.treeColor,
        ornamentType: state.ornamentType,
        ornamentColor: state.ornamentColor,
        lights: state.lights,
        topper: state.topper,
        background: state.background,
        snow: state.snow
    };
    if (secureSession?.publicEcdhKey) {
        payload.publicEcdhKey = secureSession.publicEcdhKey;
        payload.publicEcdsaKey = secureSession.publicEcdsaKey;
    }
    return payload;
}

function applyTreePayload(payload) {
    state.treeName = String(payload.ownerName || 'Tu nombre').slice(0, 40);
    const mappings = {
        treeType: ['classic', 'slim', 'bushy'],
        treeColor: treeColors,
        ornamentType: ['balls', 'stars', 'mixed', 'none'],
        ornamentColor: Object.keys(ornamentColors),
        lights: ['warm', 'colored', 'white', 'none'],
        topper: ['star', 'angel', 'none'],
        background: ['paper', 'snow', 'night', 'none'],
        snow: ['light', 'medium', 'heavy', 'none']
    };
    Object.entries(mappings).forEach(([key, allowedValues]) => {
        if (allowedValues.includes(payload[key])) {
            state[key] = payload[key];
        }
    });
    updateUIFromState();
    generateTree();
    setBackground();
    generateSnow();
}

function getGiftUrl() {
    if (!secureSession) {
        throw new Error('Secure tree session is not available');
    }
    if (!secureSession.publicAccessCode) {
        throw new Error('Public access code is not available');
    }
    if (!globalThis.ExchangeAccessCode) {
        throw new Error('Access code URL module is not loaded');
    }
    return globalThis.ExchangeAccessCode.getPublicTreeUrl(
        secureSession.publicAccessCode,
        window.location.href
    );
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

function ensureSecureModules() {
    if (!globalThis.ExchangeCrypto || !globalThis.ExchangeApi) {
        throw new Error('Secure backend modules are not loaded');
    }
}

async function createSecureSession({ showRecovery = true } = {}) {
    ensureSecureModules();
    const created = await globalThis.ExchangeCrypto.createSecureTree(getTreePayload());
    const result = await globalThis.ExchangeApi.createTree(created.record);
    if (!result?.ownerToken) {
        throw new Error('Server did not return an owner session');
    }
    secureSession = {
        id: created.id,
        treeKey: created.treeKey,
        treeKeyEncoded: created.treeKeyEncoded,
        accessCodeKey: created.accessCodeKey,
        publicAccessCode: created.publicAccessCode,
        privateAccessCode: created.privateAccessCode,
        ecdhPrivateKey: created.ecdhPrivateKey,
        ecdsaPrivateKey: created.ecdsaPrivateKey,
        publicEcdhKey: created.record.publicEcdhKey,
        publicEcdsaKey: created.record.publicEcdsaKey,
        ownerToken: result.ownerToken
    };
    generateTree([], 0);
    try {
        sessionStorage.setItem('abeto-last-tree', created.id);
    } catch (error) {
    }
    globalThis.ExchangeOwnerCookies?.saveOwnerTree(created.publicAccessCode, created.privateAccessCode);
    if (showRecovery) {
        showOwnerRecovery(created.publicAccessCode, created.privateAccessCode);
    }
    return secureSession;
}

async function updateSecureTree() {
    if (!secureSession) {
        return;
    }
    ensureSecureModules();
    const encrypted = await globalThis.ExchangeCrypto.encryptTreePayload(getTreePayload(), secureSession.treeKey);
    await globalThis.ExchangeApi.updateTree(secureSession.id, secureSession.ownerToken, {
        treeCiphertext: encrypted.treeCiphertext,
        treeIv: encrypted.treeIv
    });
}

async function unlockOwnerTree(providedAccessCode, { expectedPublicCode = null } = {}) {
    ensureSecureModules();
    const accessCode = providedAccessCode || window.prompt('Introduce tu código privado de acceso');
    if (!accessCode) {
        return null;
    }
    const privateCodeHash = await globalThis.ExchangeCrypto.hashAccessCode(accessCode, 'private');
    const record = await globalThis.ExchangeApi.unlockTree(privateCodeHash);
    const keys = await globalThis.ExchangeCrypto.unwrapOwnerKeys({ accessCode, ...record });
    const publicAccessCode = keys.accessCodeKey
        ? await globalThis.ExchangeCrypto.decryptAccessCode({
            encrypted: record.publicAccessCodeEncrypted,
            iv: record.publicAccessCodeIv,
            accessCodeKey: keys.accessCodeKey,
            purpose: 'public'
        })
        : null;
    if (expectedPublicCode) {
        const expected = globalThis.ExchangeCrypto.normalizeAccessCode(expectedPublicCode, 'public');
        const actual = publicAccessCode
            ? globalThis.ExchangeCrypto.normalizeAccessCode(publicAccessCode, 'public')
            : '';
        if (actual !== expected) {
            const mismatch = new Error('Owner access codes do not match');
            mismatch.code = 'OWNER_CODE_MISMATCH';
            throw mismatch;
        }
    }
    const challenge = await globalThis.ExchangeApi.createChallenge(record.id);
    const signature = await globalThis.ExchangeCrypto.signChallenge(keys.ecdsaPrivateKey, challenge.nonce);
    const session = await globalThis.ExchangeApi.verifyChallenge(record.id, {
        challengeId: challenge.challengeId,
        signature
    });
    secureSession = {
        id: record.id,
        treeKey: keys.treeKey,
        treeKeyEncoded: keys.treeKeyEncoded,
        accessCodeKey: keys.accessCodeKey,
        publicAccessCode,
        privateAccessCode: accessCode,
        ecdhPrivateKey: keys.ecdhPrivateKey,
        ecdsaPrivateKey: keys.ecdsaPrivateKey,
        publicEcdhKey: record.publicEcdhKey,
        publicEcdsaKey: record.publicEcdsaKey,
        ownerToken: session.token
    };
    const payload = await globalThis.ExchangeCrypto.decryptTreePayload(record, keys.treeKey);
    if (payload.publicEcdhKey !== record.publicEcdhKey || payload.publicEcdsaKey !== record.publicEcdsaKey) {
        throw new Error('Owner key mismatch');
    }
    applyTreePayload(payload);
    generateTree([], record.giftCount);
    try {
        sessionStorage.setItem('abeto-last-tree', record.id);
    } catch (error) {
    }
    globalThis.ExchangeOwnerCookies?.saveOwnerTree(publicAccessCode, accessCode);
    showToast('Acceso de propietario verificado', 'success');
    return secureSession;
}

async function restoreOwnerSession() {
    let accessCode = null;
    let expectedPublicCode = null;
    try {
        accessCode = sessionStorage.getItem('abeto-owner-code');
    } catch (error) {
        accessCode = null;
    }
    if (accessCode) {
        try {
            sessionStorage.removeItem('abeto-owner-code');
        } catch (error) {
        }
    } else if (globalThis.ExchangeOwnerCookies) {
        const savedTree = globalThis.ExchangeOwnerCookies.readOwnerTree();
        if (savedTree) {
            accessCode = savedTree.privateAccessCode;
            expectedPublicCode = savedTree.publicAccessCode;
        }
    }
    if (!accessCode) {
        return;
    }
    try {
        await unlockOwnerTree(accessCode, { expectedPublicCode });
    } catch (error) {
        if (expectedPublicCode && (error.code === 'OWNER_CODE_MISMATCH' || error.status === 401)) {
            globalThis.ExchangeOwnerCookies?.clearOwnerTree();
        }
        showToast(error.message || 'No se pudo verificar el código privado', 'error');
    }
}

function showDialog(title, buildContent) {
    const overlay = document.createElement('div');
    overlay.className = 'owner-dialog';
    const card = document.createElement('div');
    card.className = 'owner-dialog-card';
    const close = document.createElement('button');
    close.className = 'owner-dialog-close';
    close.type = 'button';
    close.setAttribute('aria-label', 'Cerrar');
    close.textContent = '×';
    const heading = document.createElement('h2');
    heading.textContent = title;
    card.append(close, heading);
    buildContent(card);
    overlay.appendChild(card);
    document.body.appendChild(overlay);
    const closeDialog = () => overlay.remove();
    close.addEventListener('click', closeDialog);
    overlay.addEventListener('click', (event) => {
        if (event.target === overlay) {
            closeDialog();
        }
    });
}

function appendAccessCodeField(card, labelText, code, description, copyLabel = 'Copiar código', copiedMessage = 'Código copiado') {
    const explanation = document.createElement('p');
    explanation.textContent = description;
    const label = document.createElement('label');
    label.textContent = labelText;
    const input = document.createElement('input');
    input.className = 'owner-dialog-input';
    input.readOnly = true;
    input.value = code;
    const copy = document.createElement('button');
    copy.className = 'btn btn-primary';
    copy.type = 'button';
    copy.textContent = copyLabel;
    copy.addEventListener('click', () => copyTreeLink(copiedMessage, code));
    card.append(explanation, label, input, copy);
}

function showOwnerRecovery(publicAccessCode, privateAccessCode) {
    const publicUrl = globalThis.ExchangeAccessCode
        .getPublicTreeUrl(publicAccessCode, window.location.href)
        .toString();
    showDialog('Guarda tus códigos de acceso', (card) => {
        const explanation = document.createElement('p');
        explanation.textContent = 'El enlace público sirve para dejar regalos. El código privado es necesario para editar el árbol o ver sus regalos; guárdalo en un lugar seguro.';
        card.appendChild(explanation);
        appendAccessCodeField(card, 'Enlace público para compartir', publicUrl, 'Comparte este enlace para que otras personas puedan añadir regalos en la nube.', 'Copiar enlace', 'Enlace copiado');
        appendAccessCodeField(card, 'Código privado de propietario', privateAccessCode, 'No lo compartas. Se necesita para editar el árbol y abrir sus regalos.');
    });
}

async function showPrivateAccessCode() {
    if (!secureSession?.privateAccessCode) {
        try {
            const unlocked = await unlockOwnerTree();
            if (!unlocked) {
                return;
            }
        } catch (error) {
            showToast(error.message || 'No se pudo verificar el código', 'error');
            return;
        }
    }
    showDialog('Código privado del árbol', (card) => {
        appendAccessCodeField(
            card,
            'Código privado de propietario',
            secureSession.privateAccessCode,
            'Úsalo para editar el árbol o ver sus regalos. No lo compartas.'
        );
    });
}

function showGiftsDialog(gifts) {
    showDialog('Regalos bajo tu árbol', (card) => {
        if (!gifts.length) {
            const empty = document.createElement('p');
            empty.textContent = 'Todavía no hay regalos cifrados.';
            card.appendChild(empty);
            return;
        }
        const list = document.createElement('div');
        list.className = 'owner-gift-list';
        gifts.forEach((gift) => {
            const article = document.createElement('article');
            const sender = document.createElement('strong');
            sender.textContent = gift.senderName || gift.name || 'Anónimo';
            const message = document.createElement('p');
            message.textContent = gift.message;
            article.append(sender, message);
            list.appendChild(article);
        });
        card.appendChild(list);
    });
}

async function openOwnerGifts() {
    const giftDate = globalThis.ExchangeGiftDate;
    if (!giftDate?.canOpenGifts()) {
        showToast(giftDate?.getReleaseMessage?.() || 'Los regalos se abrirán el 25 de diciembre y el 6 de enero.', 'info');
        return;
    }
    try {
        let storedTreeId = null;
        try {
            storedTreeId = sessionStorage.getItem('abeto-last-tree');
        } catch (error) {
            storedTreeId = null;
        }
        if (!secureSession && !storedTreeId) {
            showToast('Primero guarda tu árbol en el servidor o introduce tu código privado', 'info');
            return;
        }
        if (!secureSession) {
            const unlocked = await unlockOwnerTree();
            if (!unlocked) {
                return;
            }
        }
        const result = await globalThis.ExchangeApi.listGifts(secureSession.id, secureSession.ownerToken);
        const gifts = await Promise.all(result.gifts.map(async (gift) => ({
            id: gift.id,
            createdAt: gift.createdAt,
            ...await globalThis.ExchangeCrypto.decryptGift(gift, secureSession.ecdhPrivateKey)
        })));
        generateTree(gifts, gifts.length);
        showGiftsDialog(gifts);
    } catch (error) {
        showToast(error.message || 'No se pudieron abrir los regalos', 'error');
    }
}

async function copyTreeLink(message, url = window.location.href) {
    try {
        await navigator.clipboard.writeText(url);
        showToast(message, 'success');
    } catch (error) {
        showToast('Tu árbol está listo para compartir', 'info');
    }
}

async function presentShareUrl(shareUrl) {
    if (navigator.share) {
        try {
            await navigator.share({
                title: 'Mi árbol de Navidad',
                text: 'Usa el enlace público para dejarme un regalo en mi árbol de Navidad',
                url: shareUrl
            });
            return;
        } catch (error) {
            if (error.name === 'AbortError') {
                return;
            }
        }
    }
    await copyTreeLink('Enlace público copiado. ¡Comparte tu árbol!', shareUrl);
}

async function shareTree({ showUrl = false, showPrivate = false } = {}) {
    let shareUrl;
    const storedTreeId = secureSession ? null : getStoredTreeId();
    const hadSecureTree = Boolean(secureSession || storedTreeId);
    try {
        if (!secureSession && storedTreeId) {
            const unlocked = await unlockOwnerTree();
            if (!unlocked) {
                return;
            }
            await updateSecureTree();
        } else if (!secureSession) {
            await createSecureSession({ showRecovery: !showUrl && !showPrivate });
        } else {
            await updateSecureTree();
        }
        shareUrl = getGiftUrl().toString();
    } catch (error) {
        if (hadSecureTree && error.status === 401) {
            secureSession = null;
        }
        if (hadSecureTree || secureSession) {
            showToast('No se pudo actualizar el árbol en el servidor; introduce tu código privado', 'error');
            return;
        }
        const detail = error.status ? ` (${error.status})` : '';
        showToast(`No se pudo guardar en el servidor${detail}. Revisa la conexión y vuelve a intentarlo.`, 'error');
        return;
    }
    if (showPrivate) {
        await showPrivateAccessCode();
        return;
    }
    if (showUrl) {
        showDialog('URL pública del árbol', (card) => {
            appendAccessCodeField(
                card,
                'URL pública para compartir',
                shareUrl,
                'Abre este enlace para dejar un regalo en la nube.',
                'Copiar URL',
                'URL copiada'
            );
        });
        return;
    }
    await presentShareUrl(shareUrl);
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
    const giftParams = new URLSearchParams(window.location.search);
    const giftHashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
    const pathCode = globalThis.ExchangeAccessCode?.getCodeFromLocation(window.location) || '';
    const secureGiftRequest = document.body.classList.contains('gift-page') &&
        (pathCode || giftParams.has('code') || giftHashParams.has('code') || giftParams.has('id') || giftHashParams.has('key'));
    if (!secureGiftRequest) {
        generateTree();
        setBackground();
        generateSnow();
    }
    initializeControls();

    document.getElementById('randomizeBtn')?.addEventListener('click', randomizeTree);
    document.getElementById('resetBtn')?.addEventListener('click', resetTree);
    document.getElementById('publicUrlBtn')?.addEventListener('click', () => shareTree({ showUrl: true }));
    document.getElementById('accessBtn')?.addEventListener('click', (event) => {
        event.currentTarget.closest('details')?.removeAttribute('open');
        shareTree({ showPrivate: true });
    });
    document.getElementById('openGiftsBtn')?.addEventListener('click', (event) => {
        event.currentTarget.closest('details')?.removeAttribute('open');
        openOwnerGifts();
    });
    document.getElementById('fullscreenBtn')?.addEventListener('click', toggleFullscreen);
    if (document.getElementById('accessBtn')) {
        restoreOwnerSession();
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
