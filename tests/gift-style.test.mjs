import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../js/gift-style.js');

const { normalize, resolve } = globalThis.ExchangeGiftStyle;

test('gift styles preserve valid choices and sanitize unknown values', () => {
    const style = { color: 'blue', ribbonColor: 'red', size: 'large' };
    assert.deepStrictEqual(normalize(style), style);
    assert.deepStrictEqual(resolve(style, 0), {
        color: '#4b8cce',
        ribbonColor: '#b84c42',
        size: .89
    });
    assert.deepStrictEqual(normalize({ color: 'unknown', ribbonColor: 'unknown', size: 'unknown' }, 1), {
        color: 'green',
        ribbonColor: 'white',
        size: 'medium'
    });
});
