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

test('local gift form stores the selected color, ribbon and size', async () => {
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
            location: { search: '?tree=Lucia', hash: '' },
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
        applySharedTree() {}
    });
    vm.runInContext(readFileSync(new URL('../js/gift.js', import.meta.url), 'utf8'), context);

    await elements.giftForm.listeners.submit({ preventDefault() {} });

    const gifts = JSON.parse(storage.get('abeto-gifts'));
    assert.strictEqual(gifts.length, 1);
    assert.strictEqual(gifts[0].color, 'blue');
    assert.strictEqual(gifts[0].ribbonColor, 'red');
    assert.strictEqual(gifts[0].size, 'large');
});
