(() => {
    const root = globalThis;
    const THREE = root.THREE;
    const treeInstances = new WeakMap();
    const giftInstances = new WeakMap();
    const maxVisibleGifts = 6;

    function isAvailable() {
        return Boolean(THREE && THREE.WebGLRenderer);
    }

    function makeMaterial(color, options = {}) {
        return new THREE.MeshStandardMaterial({
            color: new THREE.Color(color),
            roughness: .78,
            metalness: .02,
            ...options
        });
    }

    function addMesh(group, geometry, material, position = [0, 0, 0], rotation = [0, 0, 0]) {
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(...position);
        mesh.rotation.set(...rotation);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
        return mesh;
    }

    function createHeartGeometry(size) {
        const shape = new THREE.Shape();
        const segments = 64;
        for (let index = 0; index <= segments; index += 1) {
            const angle = index / segments * Math.PI * 2;
            const x = 16 * Math.pow(Math.sin(angle), 3);
            const y = 13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle);
            const pointX = x * size / 32;
            const pointY = y * size / 32;
            if (index === 0) {
                shape.moveTo(pointX, pointY);
            } else {
                shape.lineTo(pointX, pointY);
            }
        }
        shape.closePath();
        const geometry = new THREE.ExtrudeGeometry(shape, {
            depth: size * .28,
            bevelEnabled: true,
            bevelSize: size * .025,
            bevelThickness: size * .025,
            bevelSegments: 2
        });
        geometry.center();
        return geometry;
    }

    function createGiftGeometry(shape, size) {
        if (shape === 'cylinder' || shape === 'cylindrical') {
            return new THREE.CylinderGeometry(size * .46, size * .46, size, 32);
        }
        if (shape === 'heart') {
            return createHeartGeometry(size);
        }
        return new THREE.BoxGeometry(size, size, size);
    }

    function disposeObject(object) {
        object.traverse((child) => {
            if (child.geometry) {
                child.geometry.dispose();
            }
            if (child.material) {
                const materials = Array.isArray(child.material) ? child.material : [child.material];
                materials.forEach((material) => material.dispose());
            }
        });
    }

    function clearGroup(group) {
        [...group.children].forEach((child) => {
            group.remove(child);
            disposeObject(child);
        });
    }

    function frameCamera(instance) {
        if (!instance.root.children.length) {
            return;
        }
        const bounds = new THREE.Box3().setFromObject(instance.root);
        if (bounds.isEmpty()) {
            return;
        }
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const verticalFov = instance.camera.fov * Math.PI / 180;
        const tangent = Math.tan(verticalFov / 2);
        const fitHeightDistance = size.y / (2 * tangent);
        const fitWidthDistance = size.x / (2 * tangent * instance.camera.aspect);
        const distance = Math.max(.1, Math.max(fitHeightDistance, fitWidthDistance) + size.z / 2) * 1.25;
        instance.camera.position.set(center.x, center.y, center.z + distance);
        instance.camera.lookAt(center);
        instance.camera.near = Math.max(.1, distance / 100);
        instance.camera.far = Math.max(100, distance * 10);
        instance.camera.updateProjectionMatrix();
    }

    function createInstance(container) {
        const width = container.clientWidth || 600;
        const height = container.clientHeight || 500;
        const scene = new THREE.Scene();
        const camera = new THREE.PerspectiveCamera(38, width / height, .1, 100);
        camera.position.set(0, 1.2, 8);
        camera.lookAt(0, 0, 0);
        const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
        renderer.setPixelRatio(Math.min(root.devicePixelRatio || 1, 2));
        renderer.setSize(width, height);
        renderer.outputEncoding = THREE.sRGBEncoding;
        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.domElement.style.display = 'block';
        renderer.domElement.style.width = '100%';
        renderer.domElement.style.height = '100%';
        renderer.domElement.setAttribute('aria-hidden', 'true');
        container.innerHTML = '';
        container.appendChild(renderer.domElement);

        scene.add(new THREE.AmbientLight(0xfff4e6, .82));
        const keyLight = new THREE.DirectionalLight(0xfff1dd, 1.05);
        keyLight.position.set(4, 8, 6);
        keyLight.castShadow = true;
        scene.add(keyLight);
        const fillLight = new THREE.DirectionalLight(0xffd3a0, .55);
        fillLight.position.set(-4, 2, -4);
        scene.add(fillLight);

        const instance = {
            container,
            scene,
            camera,
            renderer,
            root: new THREE.Group(),
            autoRotate: true,
            dragging: false
        };
        scene.add(instance.root);
        container.style.pointerEvents = 'auto';
        renderer.domElement.style.touchAction = 'none';
        renderer.domElement.addEventListener('pointerdown', (event) => {
            instance.dragging = true;
            instance.previousX = event.clientX;
            renderer.domElement.setPointerCapture(event.pointerId);
        });
        renderer.domElement.addEventListener('pointermove', (event) => {
            if (!instance.dragging) {
                return;
            }
            instance.root.rotation.y += (event.clientX - instance.previousX) * .01;
            instance.previousX = event.clientX;
        });
        const stopDragging = () => {
            instance.dragging = false;
        };
        renderer.domElement.addEventListener('pointerup', stopDragging);
        renderer.domElement.addEventListener('pointercancel', stopDragging);

        const resize = () => {
            const nextWidth = container.clientWidth || 600;
            const nextHeight = container.clientHeight || 500;
            camera.aspect = nextWidth / nextHeight;
            camera.updateProjectionMatrix();
            renderer.setSize(nextWidth, nextHeight);
            frameCamera(instance);
        };
        root.addEventListener('resize', resize);
        if (root.ResizeObserver) {
            instance.observer = new root.ResizeObserver(resize);
            instance.observer.observe(container);
        }

        const animate = () => {
            instance.frame = root.requestAnimationFrame(animate);
            if (instance.autoRotate && !instance.dragging) {
                instance.root.rotation.y += .003;
            }
            renderer.render(scene, camera);
        };
        animate();
        return instance;
    }

    function getInstance(container, gift = false) {
        const instances = gift ? giftInstances : treeInstances;
        let instance = instances.get(container);
        if (!instance || instance.renderer.domElement.parentNode !== container) {
            instance = createInstance(container);
            instances.set(container, instance);
        }
        return instance;
    }

    function addPlatform(group) {
        addMesh(group, new THREE.CylinderGeometry(2.5, 2.65, .18, 64), makeMaterial('#e4d5c2', { roughness: .9 }), [0, -2.25, 0]);
        addMesh(group, new THREE.CylinderGeometry(2.35, 2.35, .08, 64), makeMaterial('#fff8ec', { roughness: .85 }), [0, -2.12, 0]);
    }

    function addTree(group, config) {
        clearGroup(group);
        group.rotation.set(0, .35, 0);
        addPlatform(group);

        const type = config.treeType || 'classic';
        const layerCounts = { classic: 5, slim: 6, bushy: 4 };
        const baseRadii = { classic: 1.65, slim: 1.35, bushy: 1.9 };
        const layers = layerCounts[type] || layerCounts.classic;
        const baseRadius = baseRadii[type] || baseRadii.classic;
        const treeColor = config.treeColor || '#7a4540';
        const ornamentType = config.ornamentType || 'mixed';
        const lights = config.lights || 'warm';
        const ornamentPalette = {
            red: ['#b84c42', '#d46a5e', '#8f3732'],
            gold: ['#c49a45', '#e0bc6a', '#a77b32'],
            silver: ['#b9bdb7', '#e0e2dc', '#929992'],
            multi: ['#b84c42', '#c49a45', '#4b8cce', '#f7f4e8', '#7fa36b']
        };
        const lightPalette = {
            warm: ['#f6c85f', '#ffdf80', '#e9a23b'],
            colored: ['#d84b3e', '#7fa36b', '#4b8cce', '#e0bc6a', '#b86b9b'],
            white: ['#ffffff', '#f4f1df', '#e4e7df']
        };
        const ornamentColors = ornamentPalette[config.ornamentColor] || ornamentPalette.multi;
        const lightColors = lightPalette[lights] || lightPalette.warm;

        addMesh(group, new THREE.CylinderGeometry(.22, .28, .8, 20), makeMaterial('#5d4037'), [0, -1.65, 0]);

        for (let layer = 0; layer < layers; layer += 1) {
            const radius = baseRadius * (1 - layer / (layers + .6));
            const y = -1.45 + layer * .58;
            const cone = addMesh(
                group,
                new THREE.ConeGeometry(radius, 1.25, 32),
                makeMaterial(treeColor, { roughness: .72 }),
                [0, y, 0],
                [0, layer * .35, 0]
            );
            cone.receiveShadow = true;

            if (ornamentType !== 'none') {
                const count = ornamentType === 'mixed' ? 4 : 3;
                for (let index = 0; index < count; index += 1) {
                    const angle = (index / count) * Math.PI * 2 + layer * .7;
                    const distance = radius * .72;
                    const color = ornamentColors[(layer + index) % ornamentColors.length];
                    const isStar = ornamentType === 'stars' || (ornamentType === 'mixed' && index % 2 === 0);
                    const geometry = isStar
                        ? new THREE.OctahedronGeometry(.12)
                        : new THREE.SphereGeometry(.11, 12, 12);
                    addMesh(
                        group,
                        geometry,
                        makeMaterial(color, { metalness: .25, roughness: .3 }),
                        [Math.cos(angle) * distance, y - .12 + (index % 2) * .18, Math.sin(angle) * distance]
                    );
                }
            }

            if (lights !== 'none') {
                for (let index = 0; index < 5; index += 1) {
                    const angle = (index / 5) * Math.PI * 2 + layer;
                    const distance = radius * .82;
                    const color = lightColors[(index + layer) % lightColors.length];
                    addMesh(
                        group,
                        new THREE.SphereGeometry(.045, 8, 8),
                        makeMaterial(color, {
                            emissive: new THREE.Color(color),
                            emissiveIntensity: 1.4,
                            roughness: .25
                        }),
                        [Math.cos(angle) * distance, y - .28, Math.sin(angle) * distance]
                    );
                }
            }
        }

        const topY = -1.45 + (layers - 1) * .58 + .78;
        if (config.topper === 'star' || !config.topper) {
            const shape = new THREE.Shape();
            for (let index = 0; index < 10; index += 1) {
                const radius = index % 2 === 0 ? .28 : .12;
                const angle = -Math.PI / 2 + index * Math.PI / 5;
                const x = Math.cos(angle) * radius;
                const y = Math.sin(angle) * radius;
                if (index === 0) {
                    shape.moveTo(x, y);
                } else {
                    shape.lineTo(x, y);
                }
            }
            shape.closePath();
            const geometry = new THREE.ExtrudeGeometry(shape, {
                depth: .08,
                bevelEnabled: true,
                bevelSize: .02,
                bevelThickness: .02,
                bevelSegments: 2
            });
            geometry.center();
            addMesh(
                group,
                geometry,
                makeMaterial('#c49a45', {
                    metalness: .45,
                    roughness: .35,
                    emissive: new THREE.Color('#8a5a2b'),
                    emissiveIntensity: .18
                }),
                [0, topY, 0]
            );
        } else if (config.topper === 'angel') {
            addMesh(group, new THREE.SphereGeometry(.16, 16, 16), makeMaterial('#c49a45', { metalness: .5 }), [0, topY + .12, 0]);
            addMesh(group, new THREE.ConeGeometry(.22, .45, 16), makeMaterial('#c49a45', { metalness: .5 }), [0, topY - .18, 0]);
        }
    }

    function giftDisplay(gifts, giftCount) {
        const knownGifts = Array.isArray(gifts) ? gifts : [];
        const parsedCount = Number(giftCount);
        const total = giftCount === undefined || !Number.isFinite(parsedCount) || parsedCount < 0
            ? knownGifts.length
            : Math.floor(parsedCount);
        const count = Math.max(total, knownGifts.length);
        return {
            total: count,
            items: Array.from({ length: Math.min(count, maxVisibleGifts) }, (_, index) => knownGifts[index] || null)
        };
    }

    function renderTree(config, container, gifts = [], giftCount) {
        if (!isAvailable() || !container) {
            return false;
        }
        try {
            const instance = getInstance(container);
            instance.autoRotate = true;
            addTree(instance.root, config || {});
            const display = giftDisplay(gifts, giftCount);
            display.items.forEach((gift, index) => addGift(instance.root, index, gift));
            frameCamera(instance);
            container.dataset.giftCount = String(display.total);
            return true;
        } catch (error) {
            return false;
        }
    }

    function addGift(group, index, config = {}) {
        const palette = ['#b84c42', '#4f6f52', '#4b8cce', '#c49a45', '#7a4b62'];
        const style = root.ExchangeGiftStyle?.resolve?.(config || {}, index) || {
            color: palette[index % palette.length],
            ribbonColor: index % 2 === 0 ? '#ffdf9b' : '#f8f9f4',
            shape: ['square', 'cylinder', 'heart'][index % 3]
        };
        const { color, ribbonColor, shape = 'square' } = style;
        const size = .77;
        const gift = new THREE.Group();
        const row = Math.floor(index / 3);
        gift.position.set((index % 3 - 1) * 1.05, -2.05 + size / 2, 1.25 + row * .65);
        gift.rotation.y = index * .35;
        group.add(gift);

        const isHeart = shape === 'heart';
        const ribbonHeight = isHeart ? size * .65 : size * 1.02;
        const ribbonWidth = isHeart ? size * .75 : size * 1.02;
        const ribbonDepth = isHeart ? size * .3 : size * 1.02;
        const bowY = (isHeart ? size * .32 : size / 2) + .1;
        addMesh(gift, createGiftGeometry(shape, size), makeMaterial(color, { roughness: .55 }));
        addMesh(gift, new THREE.BoxGeometry(size * .18, ribbonHeight, ribbonDepth), makeMaterial(ribbonColor, { roughness: .4 }));
        addMesh(gift, new THREE.BoxGeometry(ribbonWidth, size * .18, ribbonDepth), makeMaterial(ribbonColor, { roughness: .4 }));
        addMesh(
            gift,
            new THREE.TorusGeometry(size * .18, size * .045, 8, 16),
            makeMaterial(ribbonColor, { metalness: .2 }),
            [-size * .12, bowY, 0],
            [Math.PI / 2, 0, .5]
        );
        addMesh(
            gift,
            new THREE.TorusGeometry(size * .18, size * .045, 8, 16),
            makeMaterial(ribbonColor, { metalness: .2 }),
            [size * .12, bowY, 0],
            [Math.PI / 2, 0, -.5]
        );
    }

    function renderGifts(gifts, container) {
        if (!isAvailable() || !container) {
            return false;
        }
        try {
            const instance = getInstance(container, true);
            clearGroup(instance.root);
            instance.root.rotation.set(0, 0, 0);
            instance.autoRotate = true;
            addPlatform(instance.root);
            const display = giftDisplay(gifts);
            display.items.forEach((gift, index) => addGift(instance.root, index, gift));
            frameCamera(instance);
            container.dataset.empty = String(display.total === 0);
            container.dataset.giftCount = String(display.total);
            return true;
        } catch (error) {
            container.innerHTML = '<p class="gift-3d-fallback">No se pudo mostrar el modelo 3D.</p>';
            return false;
        }
    }

    root.ExchangeScene3D = {
        isAvailable,
        renderTree,
        renderGifts
    };
})();
