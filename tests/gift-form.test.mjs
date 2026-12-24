import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
require('../js/gift-style.js');

function makeElement(value = '') {
    return {
        value,
        textContent: '',
        listeners: {},
        classList: { add() {}, remove() {} },
        addEventListener(event, callback) {
            this.listeners[event] = callback;
        }
    };
}

function makeGiftForm(search, overrides = {}) {
    const renderCalls = [];
    const elements = {
        giftForm: makeElement(),
        giftName: makeElement('Mario'),
        giftMessage: makeElement('Feliz Navidad'),
        giftColor: makeElement('blue'),
        giftRibbon: makeElement('red'),
        giftShape: makeElement('heart'),
        messageCount: makeElement(),
        giftConfirmation: makeElement(),
        giftTreeName: makeElement()
    };
    elements.giftForm.reset = () => {
        elements.giftName.value = '';
        elements.giftMessage.value = '';
    };
    const storage = new Map();
    const context = vm.createContext({
        document: {
            getElementById(id) {
                return elements[id] || null;
            }
        },
        window: {
            location: { search, hash: '' },
            localStorage: {
                getItem: (key) => storage.get(key) || null,
                setItem: (key, value) => storage.set(key, value)
            },
            addEventListener() {}
        },
        URLSearchParams,
        Date,
        Math,
        JSON,
        console,
        ExchangeGiftStyle: globalThis.ExchangeGiftStyle,
        applySharedTree() {},
        generateTree(gifts, count) {
            renderCalls.push({ gifts, count });
        },
        ...overrides
    });
    vm.runInContext(readFileSync(new URL('../js/gift.js', import.meta.url), 'utf8'), context);
    return { elements, storage, renderCalls };
}

test('gift form offers shapes instead of gift sizes', () => {
    const html = readFileSync(new URL('../gift.html', import.meta.url), 'utf8');
    assert.match(html, /<label for="giftShape">Forma<\/label>/);
    assert.match(html, /<option value="square" selected>Cuadrado<\/option>/);
    assert.match(html, /<option value="cylinder">Cilíndrico<\/option>/);
    assert.match(html, /<option value="heart">Corazón<\/option>/);
    assert.doesNotMatch(html, /giftSize|name="size"/);
});

test('explicit local demo stores the selected color, ribbon and shape', async () => {
    const { elements, storage } = makeGiftForm('?tree=Lucia&demo=local');

    await elements.giftForm.listeners.submit({ preventDefault() {} });

    const gifts = JSON.parse(storage.get('abeto-gifts'));
    assert.strictEqual(gifts.length, 1);
    assert.strictEqual(gifts[0].color, 'blue');
    assert.strictEqual(gifts[0].ribbonColor, 'red');
    assert.strictEqual(gifts[0].shape, 'heart');
});

test('local demo renders gifts in the tree scene and updates the aggregate count', async () => {
    const { elements, renderCalls } = makeGiftForm('?tree=Lucia&demo=local');

    await elements.giftForm.listeners.submit({ preventDefault() {} });

    const lastRender = renderCalls.at(-1);
    assert.strictEqual(lastRender.count, 1);
    assert.strictEqual(lastRender.gifts.length, 1);
    assert.strictEqual(lastRender.gifts[0].color, 'blue');
});

test('gift form without a public code or explicit local demo does not use local storage', async () => {
    const { elements, storage } = makeGiftForm('');

    await elements.giftForm.listeners.submit({ preventDefault() {} });

    assert.strictEqual(storage.size, 0);
    assert.match(elements.giftConfirmation.textContent, /Abre un enlace público del árbol/);
});

test('invalid public code cannot activate the local demo through a tree parameter', async () => {
    const { elements, storage } = makeGiftForm('?tree=Lucia&code=invalid');

    await elements.giftForm.listeners.submit({ preventDefault() {} });

    assert.strictEqual(storage.size, 0);
    assert.match(elements.giftConfirmation.textContent, /árbol no está disponible/);
});

test('secure gift rendering uses server count and never exposes gift plaintext', async () => {
    const { elements, renderCalls, storage } = makeGiftForm('?code=ABCDEFGHJ', {
        ExchangeCrypto: {
            hashAccessCode: async () => 'public-code-hash',
            unwrapTreeKey: async () => ({ treeKey: 'tree-key' }),
            decryptTreePayload: async () => ({
                ownerName: 'Lucía',
                publicEcdhKey: 'public-key',
                publicEcdsaKey: 'public-signing-key'
            }),
            encryptGift: async () => ({
                ephemeralPublicKey: 'ephemeral-key',
                ciphertext: 'encrypted-gift',
                iv: 'initialization-vector'
            })
        },
        ExchangeApi: {
            getGiftContext: async () => ({
                id: 'tree-id',
                giftCount: 4,
                publicEcdhKey: 'public-key',
                publicEcdsaKey: 'public-signing-key'
            }),
            createGift: async () => ({ id: 'gift-id', giftCount: 5 })
        },
        applyTreePayload() {}
    });

    await elements.giftForm.listeners.submit({ preventDefault() {} });

    const lastRender = renderCalls.at(-1);
    assert.strictEqual(lastRender.count, 5);
    assert.strictEqual(lastRender.gifts.length, 1);
    assert.deepStrictEqual(Object.keys(lastRender.gifts[0]).sort(), ['color', 'ribbonColor', 'shape']);
    assert.strictEqual(storage.size, 0);
});

test('secure gift API failure does not fall back to local storage', async () => {
    const { elements, storage } = makeGiftForm('?code=ABCDEFGHJ', {
        ExchangeCrypto: {
            hashAccessCode: async () => 'public-code-hash',
            unwrapTreeKey: async () => ({ treeKey: 'tree-key' }),
            decryptTreePayload: async () => ({
                ownerName: 'Lucía',
                publicEcdhKey: 'public-key',
                publicEcdsaKey: 'public-signing-key'
            }),
            encryptGift: async () => ({
                ephemeralPublicKey: 'ephemeral-key',
                ciphertext: 'encrypted-gift',
                iv: 'initialization-vector'
            })
        },
        ExchangeApi: {
            getGiftContext: async () => ({
                id: 'tree-id',
                publicEcdhKey: 'public-key',
                publicEcdsaKey: 'public-signing-key'
            }),
            createGift: async () => {
                throw new Error('Database unavailable');
            }
        },
        applyTreePayload() {}
    });

    await elements.giftForm.listeners.submit({ preventDefault() {} });

    assert.strictEqual(storage.size, 0);
    assert.match(elements.giftConfirmation.textContent, /No se pudo guardar el regalo/);
});
