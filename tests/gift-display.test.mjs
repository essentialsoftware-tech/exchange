import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

class Vector {
    constructor(x = 0, y = 0, z = 0) {
        this.set(x, y, z);
    }

    set(x, y, z) {
        this.x = x;
        this.y = y;
        this.z = z;
        return this;
    }
}

class Object3D {
    constructor() {
        this.children = [];
        this.position = new Vector();
        this.rotation = new Vector();
        this.castShadow = false;
        this.receiveShadow = false;
    }

    add(...objects) {
        this.children.push(...objects);
    }

    remove(object) {
        this.children = this.children.filter((child) => child !== object);
    }

    traverse(callback) {
        callback(this);
        this.children.forEach((child) => child.traverse?.(callback));
    }
}

class Mesh extends Object3D {
    constructor(geometry, material) {
        super();
        this.geometry = geometry;
        this.material = material;
    }
}

class Geometry {
    constructor(type) {
        this.type = type;
    }
    dispose() {}
    center() { return this; }
}

class Material {
    dispose() {}
}

class Renderer {
    static instances = [];

    constructor() {
        Renderer.instances.push(this);
        this.domElement = {
            style: {},
            parentNode: null,
            setAttribute() {},
            addEventListener() {},
            setPointerCapture() {}
        };
        this.shadowMap = {};
    }

    setPixelRatio() {}
    setSize() {}
    render(scene) {
        this.scene = scene;
    }
}

function makeThree() {
    return {
        WebGLRenderer: Renderer,
        Scene: Object3D,
        Group: Object3D,
        Mesh,
        PerspectiveCamera: class extends Object3D {
            constructor(fov, aspect) {
                super();
                this.fov = fov;
                this.aspect = aspect;
            }
            lookAt() {}
            updateProjectionMatrix() {}
        },
        AmbientLight: Object3D,
        DirectionalLight: Object3D,
        Color: class {
            constructor(value) { this.value = value; }
        },
        MeshStandardMaterial: Material,
        CylinderGeometry: class extends Geometry {
            constructor() { super('cylinder'); }
        },
        ConeGeometry: Geometry,
        SphereGeometry: Geometry,
        OctahedronGeometry: Geometry,
        BoxGeometry: class extends Geometry {
            constructor() { super('box'); }
        },
        TorusGeometry: Geometry,
        ExtrudeGeometry: class extends Geometry {
            constructor() { super('extrude'); }
        },
        Shape: class {
            moveTo() {}
            lineTo() {}
            closePath() {}
        },
        Box3: class {
            setFromObject() { return this; }
            isEmpty() { return true; }
        },
        Vector3: Vector,
        sRGBEncoding: 'srgb',
        PCFSoftShadowMap: 'soft'
    };
}

function makeContainer() {
    return {
        clientWidth: 600,
        clientHeight: 500,
        innerHTML: '',
        style: {},
        dataset: {},
        children: [],
        appendChild(element) {
            this.children.push(element);
            element.parentNode = this;
        }
    };
}

function loadScene() {
    Renderer.instances = [];
    const context = vm.createContext({
        THREE: makeThree(),
        console,
        devicePixelRatio: 1,
        addEventListener() {},
        requestAnimationFrame() { return 1; },
        ExchangeGiftStyle: {
            resolve(style, index) {
                const value = style || {};
                return {
                    color: value.color || `color-${index}`,
                    ribbonColor: value.ribbonColor || 'ribbon',
                    shape: value.shape || 'square'
                };
            }
        }
    });
    vm.runInContext(readFileSync(new URL('../js/scene3d.js', import.meta.url), 'utf8'), context);
    return context.ExchangeScene3D;
}

test('tree and gift models are rendered in the same Three.js scene', () => {
    const scene = loadScene();
    const container = makeContainer();
    const gifts = [{ color: 'red', ribbonColor: 'gold', shape: 'heart' }];

    assert.strictEqual(scene.renderTree({ topper: 'none', ornamentType: 'none', lights: 'none' }, container, gifts, 3), true);
    assert.strictEqual(container.dataset.giftCount, '3');
    const renderer = Renderer.instances.at(-1);
    const root = renderer.scene.children.find((child) => child instanceof Object3D && child.children.length);
    assert(root, 'scene root should exist');
    const giftGroups = root.children.filter((child) => child instanceof Object3D && child.children.length === 5);
    assert.strictEqual(giftGroups.length, 3);
    assert(root.children.some((child) => child instanceof Mesh), 'tree meshes should share the root');
});

test('empty gift state does not create a placeholder gift', () => {
    const scene = loadScene();
    const container = makeContainer();

    assert.strictEqual(scene.renderTree({}, container, [], 0), true);
    assert.strictEqual(container.dataset.giftCount, '0');
});

test('counter uses singular and plural without deriving the total from known styles', () => {
    const source = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
    const start = source.indexOf('function normalizeGiftCount(');
    const end = source.indexOf('\nfunction generateSnow', start);
    assert(start >= 0 && end > start);
    const counter = { textContent: '' };
    const container = { innerHTML: '' };
    const calls = [];
    const context = vm.createContext({
        state: {},
        treeGifts: [],
        treeGiftCount: 0,
        document: {
            getElementById(id) {
                return id === 'giftCount' ? counter : id === 'treeContainer' ? container : null;
            }
        },
        ExchangeScene3D: {
            isAvailable: () => true,
            renderTree(config, target, gifts, count) {
                calls.push({ gifts, count });
                return true;
            }
        },
        buildTreeSvg: () => '',
        updateTreeName() {}
    });
    vm.runInContext(source.slice(start, end), context);

    vm.runInContext('generateTree([], 0)', context);
    assert.strictEqual(counter.textContent, '0 regalos');
    vm.runInContext('generateTree([{ color: "blue", ribbonColor: "gold", shape: "heart", senderName: "Mario", message: "Feliz Navidad" }], 1)', context);
    assert.strictEqual(counter.textContent, '1 regalo');
    assert.strictEqual(calls.at(-1).gifts[0].senderName, undefined);
    assert.strictEqual(calls.at(-1).gifts[0].message, undefined);
    assert.deepStrictEqual(Object.keys(calls.at(-1).gifts[0]).sort(), ['color', 'ribbonColor', 'shape']);
    vm.runInContext('generateTree([], 4)', context);
    assert.strictEqual(counter.textContent, '4 regalos');
    assert.strictEqual(calls.at(-1).count, 4);
    assert.strictEqual(calls.at(-1).gifts.length, 0);
});

test('gift count is capped visually without losing the aggregate total', () => {
    const scene = loadScene();
    const container = makeContainer();

    assert.strictEqual(scene.renderTree({}, container, [], 12), true);
    assert.strictEqual(container.dataset.giftCount, '12');
    const renderer = Renderer.instances.at(-1);
    const root = renderer.scene.children.find((child) => child instanceof Object3D && child.children.length);
    const giftGroups = root.children.filter((child) => child instanceof Object3D && child.children.length === 5);
    assert.strictEqual(giftGroups.length, 6);
});

test('gift shapes use box, cylinder and extruded heart geometries', () => {
    const scene = loadScene();
    const container = makeContainer();
    const gifts = ['square', 'cylinder', 'heart'].map((shape) => ({
        color: 'red',
        ribbonColor: 'gold',
        shape
    }));

    assert.strictEqual(scene.renderTree({}, container, gifts, 3), true);
    const renderer = Renderer.instances.at(-1);
    const root = renderer.scene.children.find((child) => child instanceof Object3D && child.children.length);
    const giftGroups = root.children.filter((child) => child instanceof Object3D && child.children.length === 5);
    assert.deepStrictEqual(giftGroups.map((group) => group.children[0].geometry.type), ['box', 'cylinder', 'extrude']);
});
