import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
require('../js/crypto.js');
require('../js/access-code.js');
const cryptoApi = globalThis.ExchangeCrypto;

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

test('secure gift form shares only the public code and sends its hash', async () => {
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
    const elements = {
        giftForm: makeElement(),
        giftName: makeElement('Mario'),
        giftMessage: makeElement('Feliz Navidad'),
        giftColor: makeElement('blue'),
        giftRibbon: makeElement('red'),
        giftShape: makeElement('heart'),
        messageCount: makeElement(),
        giftConfirmation: makeElement(),
        giftTreeName: makeElement(),
        giftAccessCode: makeElement(),
        loadGiftTreeBtn: makeElement(),
        giftPrivateCode: makeElement(),
        giftOwnerAccessBtn: makeElement()
    };
    elements.giftForm.reset = () => {
        elements.giftName.value = '';
        elements.giftMessage.value = '';
    };
    const storage = new Map();
    const ownerStorage = new Map();
    let assignedUrl = null;
    const calls = [];
    const publicRecord = {
        id: created.id,
        treeCiphertext: created.record.treeCiphertext,
        treeIv: created.record.treeIv,
        publicEcdhKey: created.record.publicEcdhKey,
        publicEcdsaKey: created.record.publicEcdsaKey,
        wrappedTreeKey: created.record.wrappedTreeKey,
        publicWrapSalt: created.record.publicWrapSalt,
        publicWrapIv: created.record.publicWrapIv
    };
    const context = vm.createContext({
        document: {
            getElementById(id) {
                return elements[id] || null;
            }
        },
        window: {
            location: {
                pathname: `/${created.publicAccessCode}`,
                search: '',
                hash: '',
                href: `https://exchange.test/${created.publicAccessCode}`,
                assign(url) {
                    assignedUrl = url;
                }
            },
            sessionStorage: {
                getItem: (key) => ownerStorage.get(key) || null,
                setItem: (key, value) => ownerStorage.set(key, value),
                removeItem: (key) => ownerStorage.delete(key)
            },
            localStorage: {
                getItem: (key) => storage.get(key) || null,
                setItem: (key, value) => storage.set(key, value)
            },
            addEventListener() {}
        },
        URL,
        URLSearchParams,
        Date,
        Math,
        JSON,
        console,
        ExchangeGiftStyle: { normalize: (style) => style },
        ExchangeAccessCode: globalThis.ExchangeAccessCode,
        ExchangeCrypto: cryptoApi,
        ExchangeApi: {
            async getGiftContext(hash) {
                calls.push({ type: 'context', hash });
                return publicRecord;
            },
            async createGift(record) {
                calls.push({ type: 'gift', record });
                return { id: 'gift-id' };
            }
        },
        applyTreePayload() {},
        applySharedTree() {}
    });
    vm.runInContext(readFileSync(new URL('../js/gift.js', import.meta.url), 'utf8'), context);

    assert.strictEqual(elements.giftAccessCode.value, `https://exchange.test/${created.publicAccessCode}`);
    elements.giftPrivateCode.value = created.privateAccessCode;
    await elements.giftOwnerAccessBtn.listeners.click();
    assert.strictEqual(ownerStorage.get('abeto-owner-code'), created.privateAccessCode);
    assert.strictEqual(assignedUrl, 'create.html');
    await elements.giftForm.listeners.submit({ preventDefault() {} });

    assert.strictEqual(calls[0].type, 'context');
    assert.strictEqual(calls[0].hash, created.record.publicAccessCodeHash);
    assert.strictEqual(calls[1].type, 'gift');
    assert.strictEqual(calls[1].record.treeId, created.id);
    assert.strictEqual(calls[1].record.publicCodeHash, created.record.publicAccessCodeHash);
    assert(!('treeKey' in calls[1].record));
    assert(!('key' in calls[1].record));
    const decrypted = await cryptoApi.decryptGift(calls[1].record, created.ecdhPrivateKey);
    assert.strictEqual(decrypted.senderName, 'Mario');
    assert.strictEqual(decrypted.message, 'Feliz Navidad');
    assert.strictEqual(decrypted.shape, 'heart');
    assert.strictEqual(storage.size, 0);
});
