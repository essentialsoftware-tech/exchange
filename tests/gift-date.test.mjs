import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../js/gift-date.js');

const { canOpenGifts, getReleaseDate, getReleaseMessage } = globalThis.ExchangeGiftDate;

test('gifts open at UTC midnight on December 25', () => {
    const beforeRelease = new Date('2026-12-24T23:59:59.999Z');
    const release = new Date('2026-12-25T00:00:00.000Z');
    const afterRelease = new Date('2026-12-26T00:00:00.000Z');

    assert.strictEqual(canOpenGifts(beforeRelease), false);
    assert.strictEqual(canOpenGifts(release), true);
    assert.strictEqual(canOpenGifts(afterRelease), true);
    assert.strictEqual(getReleaseDate(beforeRelease).toISOString(), '2026-12-25T00:00:00.000Z');
    assert.strictEqual(getReleaseMessage(beforeRelease), 'Los regalos se abrirán el 25 de diciembre de 2026.');
});
