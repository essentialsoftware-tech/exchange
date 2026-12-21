import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
require('../js/crypto.js');
const cryptoApi = globalThis.AbetoCrypto;

function makeClassList() {
    return {
        values: new Set(),
        add(...names) { names.forEach((name) => this.values.add(name)); },
        remove(...names) { names.forEach((name) => this.values.delete(name)); }
    };
}

function makeElement() {
    return {
        value: '',
        textContent: '',
        listeners: {},
        classList: makeClassList(),
        addEventListener(event, callback) { this.listeners[event] = callback; }
    };
}

test('creator creates a secure URL and gift page submits only ciphertext', async () => {
    const storage = new Map();
    const appContext = vm.createContext({
        document: { readyState: 'loading', addEventListener() {}, getElementById() { return null; } },
        window: { location: { href: 'https://example.test/create.html' } },
        sessionStorage: { getItem: (key) => storage.get(key) || null, setItem: (key, value) => storage.set(key, value) },
        navigator: {},
        URL,
        URLSearchParams,
        console,
        Math,
        Date,
        setTimeout,
        AbetoCrypto: cryptoApi,
        AbetoApi: { createTree: async () => ({ ownerToken: 'owner-token' }) }
    });
    vm.runInContext(readFileSync(new URL('../js/app.js', import.meta.url), 'utf8'), appContext);
    vm.runInContext('showOwnerRecovery = () => {};', appContext);
    await vm.runInContext('createSecureSession()', appContext);
    const secureUrl = new URL(vm.runInContext('getGiftUrl().toString()', appContext));
    assert.strictEqual(secureUrl.pathname, '/gift.html');
    assert(secureUrl.searchParams.get('id'));
    assert(secureUrl.hash.startsWith('#key='));

    const created = await cryptoApi.createSecureTree({
        ownerName: 'Lucía',
        treeType: 'classic',
        treeColor: '#7a4540',
        ornamentType: 'mixed',
        ornamentColor: 'multi',
        lights: 'warm',
        topper: 'star',
        background: 'paper',
        snow: 'none'
    });
    let sentGift;
    const elements = {
        giftForm: makeElement(),
        giftName: makeElement(),
        giftMessage: makeElement(),
        messageCount: makeElement(),
        giftConfirmation: makeElement(),
        giftTreeName: makeElement()
    };
    elements.giftForm.reset = () => {
        elements.giftName.value = '';
        elements.giftMessage.value = '';
    };
    const giftContext = vm.createContext({
        document: { getElementById: (id) => elements[id] || null },
        window: {
            location: { search: `?id=${created.id}`, hash: `#key=${created.treeKeyEncoded}` },
            localStorage: { getItem: () => null, setItem() {} }
        },
        URLSearchParams,
        Date,
        Math,
        JSON,
        console,
        AbetoCrypto: cryptoApi,
        AbetoApi: {
            getTree: async () => created.record,
            createGift: async (record) => {
                sentGift = record;
                return { id: 'gift-id' };
            }
        },
        applySharedTree() {},
        applyTreePayload() {}
    });
    vm.runInContext(readFileSync(new URL('../js/gift.js', import.meta.url), 'utf8'), giftContext);
    elements.giftName.value = 'Mario';
    elements.giftMessage.value = 'Feliz Navidad';
    await elements.giftForm.listeners.submit({ preventDefault() {} });
    assert(sentGift);
    assert(!JSON.stringify(sentGift).includes('Mario'));
    assert(!JSON.stringify(sentGift).includes('Feliz Navidad'));
    const unwrapped = await cryptoApi.unwrapOwnerKeys({ accessCode: created.accessCode, ...created.record });
    const decrypted = await cryptoApi.decryptGift(sentGift, unwrapped.ecdhPrivateKey);
    assert.strictEqual(decrypted.senderName, 'Mario');
    assert.strictEqual(decrypted.message, 'Feliz Navidad');
});
