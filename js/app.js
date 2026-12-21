// ============================================
// Christmas Tree Generator - App Logic
// ============================================

const state = {
    treeType: 'classic',
    treeColor: '#2d5a3d',
    ornamentType: 'balls',
    ornamentColor: 'red',
    lights: 'warm',
    topper: 'star',
    background: 'night',
    snow: 'light'
};

// Ornament color palettes
const ornamentColors = {
    red: ['#e74c3c', '#c0392b', '#e67e22'],
    gold: ['#f1c40f', '#f39c12', '#e67e22'],
    silver: ['#bdc3c7', '#95a5a6', '#7f8c8d'],
    multi: ['#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#9b59b6', '#e67e22']
};

// Light colors
const lightColors = {
    warm: ['#ffd700', '#ffed4e', '#ffa500'],
    colored: ['#ff4757', '#2ed573', '#1e90ff', '#ffa502', '#ff6b81'],
    white: ['#ffffff', '#f8f9fa', '#e9ecef']
};

// ============================================
// Tree Rendering
// ============================================

function generateTree() {
    const container = document.getElementById('treeContainer');
    container.innerHTML = '';
    container.style.setProperty('--tree-color', state.treeColor);

    // Tree dimensions based on type
    const configs = {
        classic: { layers: 4, baseWidth: 200, layerHeight: 80, overlap: 30 },
        slim: { layers: 5, baseWidth: 150, layerHeight: 70, overlap: 25 },
        bushy: { layers: 3, baseWidth: 250, layerHeight: 100, overlap: 40 }
    };

    const config = configs[state.treeType];

    // Create tree layers
    for (let i = 0; i < config.layers; i++) {
        const layer = document.createElement('div');
        layer.className = 'tree-layer';
        
        const width = config.baseWidth - (i * (config.baseWidth / config.layers) * 0.8);
        const height = config.layerHeight;
        const bottomOffset = i * (config.layerHeight - config.overlap);
        
        layer.style.width = `${width}px`;
        layer.style.height = `${height}px`;
        layer.style.marginBottom = i === 0 ? '0' : `-${config.overlap}px`;
        layer.style.zIndex = config.layers - i;
        
        // Add ornaments and lights to each layer
        if (state.ornamentType !== 'none') {
            addOrnaments(layer, width, height, i);
        }
        if (state.lights !== 'none') {
            addLights(layer, width, height, i);
        }
        
        container.appendChild(layer);
    }

    // Add trunk
    const trunk = document.createElement('div');
    trunk.className = 'tree-trunk';
    container.appendChild(trunk);

    // Add topper
    if (state.topper !== 'none') {
        addTopper(container);
    }
}

function addOrnaments(layer, width, height, layerIndex) {
    const colors = ornamentColors[state.ornamentColor] || ornamentColors.red;
    const ornamentCount = state.ornamentType === 'mixed' ? 6 : 4;
    
    for (let i = 0; i < ornamentCount; i++) {
        const ornament = document.createElement('div');
        
        const isStar = state.ornamentType === 'stars' || 
                       (state.ornamentType === 'mixed' && Math.random() > 0.5);
        
        ornament.className = `ornament ${isStar ? 'ornament-star' : 'ornament-ball'}`;
        
        // Random position within the layer (avoiding edges)
        const x = 20 + Math.random() * (width - 40);
        const y = 10 + Math.random() * (height - 30);
        
        ornament.style.left = `${x}px`;
        ornament.style.top = `${y}px`;
        ornament.style.background = colors[Math.floor(Math.random() * colors.length)];
        ornament.style.animationDelay = `${Math.random() * 3}s`;
        
        if (isStar) {
            const size = 12 + Math.random() * 8;
            ornament.style.width = `${size}px`;
            ornament.style.height = `${size}px`;
        }
        
        layer.appendChild(ornament);
    }
}

function addLights(layer, width, height, layerIndex) {
    const colors = lightColors[state.lights] || lightColors.warm;
    const lightCount = 8;
    
    for (let i = 0; i < lightCount; i++) {
        const light = document.createElement('div');
        light.className = 'tree-light';
        
        const x = 15 + Math.random() * (width - 30);
        const y = 5 + Math.random() * (height - 20);
        const color = colors[Math.floor(Math.random() * colors.length)];
        
        light.style.left = `${x}px`;
        light.style.top = `${y}px`;
        light.style.background = color;
        light.style.color = color;
        light.style.animationDelay = `${Math.random() * 2}s`;
        
        layer.appendChild(light);
    }
}

function addTopper(container) {
    const topper = document.createElement('div');
    topper.className = 'tree-topper';
    
    if (state.topper === 'star') {
        topper.textContent = '⭐';
    } else if (state.topper === 'angel') {
        topper.textContent = '😇';
    }
    
    container.style.position = 'relative';
    container.appendChild(topper);
}

// ============================================
// Snow Effect
// ============================================

function generateSnow() {
    // Remove existing snow
    document.querySelectorAll('.snowflake').forEach(el => el.remove());
    
    if (state.snow === 'none') {
        document.getElementById('scene').classList.add('no-snow');
        return;
    }
    
    document.getElementById('scene').classList.remove('no-snow');
    
    const counts = { light: 30, medium: 60, heavy: 100 };
    const count = counts[state.snow] || 30;
    const scene = document.getElementById('scene');
    
    for (let i = 0; i < count; i++) {
        const snowflake = document.createElement('div');
        snowflake.className = 'snowflake';
        snowflake.textContent = Math.random() > 0.5 ? '❄' : '•';
        
        snowflake.style.left = `${Math.random() * 100}%`;
        snowflake.style.fontSize = `${8 + Math.random() * 12}px`;
        snowflake.style.animationDuration = `${3 + Math.random() * 4}s`;
        snowflake.style.animationDelay = `${Math.random() * 5}s`;
        
        scene.appendChild(snowflake);
    }
}

// ============================================
// Background
// ============================================

function setBackground() {
    const scene = document.getElementById('scene');
    scene.setAttribute('data-background', state.background);
}

// ============================================
// Event Handlers
// ============================================

function setupButtonGroup(groupId, stateKey, callback) {
    const group = document.getElementById(groupId);
    if (!group) return;
    
    group.addEventListener('click', (e) => {
        const btn = e.target.closest('.btn-option');
        if (!btn) return;
        
        group.querySelectorAll('.btn-option').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        state[stateKey] = btn.dataset.value;
        if (callback) callback();
    });
}

function setupColorGroup(groupId, stateKey, callback) {
    const group = document.getElementById(groupId);
    if (!group) return;
    
    group.addEventListener('click', (e) => {
        const btn = e.target.closest('.color-btn');
        if (!btn) return;
        
        group.querySelectorAll('.color-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        
        state[stateKey] = btn.dataset.value;
        if (callback) callback();
    });
}

function initializeControls() {
    // Tree type
    setupButtonGroup('treeTypeGroup', 'treeType', generateTree);
    
    // Tree color
    setupColorGroup('treeColorGroup', 'treeColor', generateTree);
    
    // Ornament type
    setupButtonGroup('ornamentGroup', 'ornamentType', generateTree);
    
    // Ornament color
    setupColorGroup('ornamentColorGroup', 'ornamentColor', generateTree);
    
    // Lights
    setupButtonGroup('lightsGroup', 'lights', generateTree);
    
    // Topper
    setupButtonGroup('topperGroup', 'topper', generateTree);
    
    // Background
    setupButtonGroup('backgroundGroup', 'background', setBackground);
    
    // Snow
    setupButtonGroup('snowGroup', 'snow', generateSnow);
}

// ============================================
// Actions
// ============================================

function randomizeTree() {
    const treeTypes = ['classic', 'slim', 'bushy'];
    const treeColors = ['#2d5a3d', '#1e4d2b', '#3d7a4f', '#4a9d5f', '#2c3e50'];
    const ornamentTypes = ['balls', 'stars', 'mixed', 'none'];
    const ornamentColorsList = ['red', 'gold', 'silver', 'multi'];
    const lightTypes = ['warm', 'colored', 'white', 'none'];
    const toppers = ['star', 'angel', 'none'];
    const backgrounds = ['night', 'snow', 'room', 'none'];
    const snows = ['light', 'medium', 'heavy', 'none'];
    
    state.treeType = treeTypes[Math.floor(Math.random() * treeTypes.length)];
    state.treeColor = treeColors[Math.floor(Math.random() * treeColors.length)];
    state.ornamentType = ornamentTypes[Math.floor(Math.random() * ornamentTypes.length)];
    state.ornamentColor = ornamentColorsList[Math.floor(Math.random() * ornamentColorsList.length)];
    state.lights = lightTypes[Math.floor(Math.random() * lightTypes.length)];
    state.topper = toppers[Math.floor(Math.random() * toppers.length)];
    state.background = backgrounds[Math.floor(Math.random() * backgrounds.length)];
    state.snow = snows[Math.floor(Math.random() * snows.length)];
    
    // Update UI to match state
    updateUIFromState();
    generateTree();
    setBackground();
    generateSnow();
    
    showToast('¡Árbol aleatorio generado! 🎲', 'success');
}

function resetTree() {
    state.treeType = 'classic';
    state.treeColor = '#2d5a3d';
    state.ornamentType = 'balls';
    state.ornamentColor = 'red';
    state.lights = 'warm';
    state.topper = 'star';
    state.background = 'night';
    state.snow = 'light';
    
    updateUIFromState();
    generateTree();
    setBackground();
    generateSnow();
    
    showToast('Árbol restablecido 🔄', 'success');
}

function updateUIFromState() {
    // Update button groups
    updateButtonGroup('treeTypeGroup', state.treeType);
    updateColorGroup('treeColorGroup', state.treeColor);
    updateButtonGroup('ornamentGroup', state.ornamentType);
    updateColorGroup('ornamentColorGroup', state.ornamentColor);
    updateButtonGroup('lightsGroup', state.lights);
    updateButtonGroup('topperGroup', state.topper);
    updateButtonGroup('backgroundGroup', state.background);
    updateButtonGroup('snowGroup', state.snow);
}

function updateButtonGroup(groupId, value) {
    const group = document.getElementById(groupId);
    if (!group) return;
    group.querySelectorAll('.btn-option').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.value === value);
    });
}

function updateColorGroup(groupId, value) {
    const group = document.getElementById(groupId);
    if (!group) return;
    group.querySelectorAll('.color-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.value === value);
    });
}

function downloadTree() {
    // Create a canvas to capture the tree
    showToast('Función de descarga pronto disponible 📥', 'success');
    
    // TODO: Implement canvas capture and download
    // This would use html2canvas or similar to capture the scene
}

function toggleFullscreen() {
    const scene = document.getElementById('scene');
    if (!document.fullscreenElement) {
        scene.requestFullscreen?.();
    } else {
        document.exitFullscreen?.();
    }
}

// ============================================
// Toast Notifications
// ============================================

function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    
    const icons = { success: '✅', error: '❌', info: 'ℹ️' };
    toast.innerHTML = `<span>${icons[type] || icons.info}</span><span>${message}</span>`;
    
    container.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.add('removing');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ============================================
// Initialization
// ============================================

function init() {
    // Generate initial tree
    generateTree();
    setBackground();
    generateSnow();
    
    // Setup controls
    initializeControls();
    
    // Setup action buttons
    document.getElementById('randomizeBtn')?.addEventListener('click', randomizeTree);
    document.getElementById('resetBtn')?.addEventListener('click', resetTree);
    document.getElementById('downloadBtn')?.addEventListener('click', downloadTree);
    document.getElementById('fullscreenBtn')?.addEventListener('click', toggleFullscreen);
    
    console.log('🎄 Christmas Tree app initialized!');
}

// Start app when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
} else {
    init();
}
