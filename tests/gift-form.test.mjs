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
    const elements = {
        giftForm: makeElement(),
        giftName: makeElement('Mario'),
        giftMessage: makeElement('Feliz Navidad'),
        giftColor: makeElement('blue'),
        giftRibbon: makeElement('red'),
        giftSize: makeElement('large'),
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
        ...overrides
    });
    vm.runInContext(readFileSync(new URL('../js/gift.js', import.meta.url), 'utf8'), context);
    return { elements, storage };
}

test('explicit local demo stores the selected color, ribbon and size', async () => {
    const { elements, storage } = makeGiftForm('?tree=Lucia&demo=local');

    await elements.giftForm.listeners.submit({ preventDefault() {} });

    const gifts = JSON.parse(storage.get('abeto-gifts'));
    assert.strictEqual(gifts.length, 1);
    assert.strictEqual(gifts[0].color, 'blue');
    assert.strictEqual(gifts[0].ribbonColor, 'red');
    assert.strictEqual(gifts[0].size, 'large');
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
