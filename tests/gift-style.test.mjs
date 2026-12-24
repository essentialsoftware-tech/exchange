import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../js/gift-style.js');

const { normalize, resolve } = globalThis.ExchangeGiftStyle;

test('gift styles preserve valid choices and sanitize unknown values', () => {
    const style = { color: 'blue', ribbonColor: 'red', shape: 'heart' };
    assert.deepStrictEqual(normalize(style), style);
    assert.deepStrictEqual(resolve(style, 0), {
        color: '#4b8cce',
        ribbonColor: '#b84c42',
        shape: 'heart'
    });
    assert.deepStrictEqual(normalize({ color: 'unknown', ribbonColor: 'unknown', shape: 'unknown' }, 1), {
        color: 'green',
        ribbonColor: 'white',
        shape: 'cylinder'
    });
});

test('legacy gift sizes are rendered as square gifts', () => {
    assert.deepStrictEqual(normalize({ size: 'large' }), {
        color: 'red',
        ribbonColor: 'gold',
        shape: 'square'
    });
});
