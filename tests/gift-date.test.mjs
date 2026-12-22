import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../js/gift-date.js');

const { canOpenGifts, getReleaseDate, getReleaseMessage } = globalThis.ExchangeGiftDate;

test('gifts open only on Christmas and Three Kings Day in UTC', () => {
    const cases = [
        ['2026-12-24T23:59:59.999Z', false],
        ['2026-12-25T00:00:00.000Z', true],
        ['2026-12-25T23:59:59.999Z', true],
        ['2026-12-26T00:00:00.000Z', false],
        ['2027-01-05T23:59:59.999Z', false],
        ['2027-01-06T00:00:00.000Z', true],
        ['2027-01-06T23:59:59.999Z', true],
        ['2027-01-07T00:00:00.000Z', false]
    ];

    for (const [date, expected] of cases) {
        assert.strictEqual(canOpenGifts(new Date(date)), expected, date);
    }
});

test('release message points to the next opening day', () => {
    const beforeChristmas = new Date('2026-12-24T23:59:59.999Z');
    const afterChristmas = new Date('2026-12-26T00:00:00.000Z');

    assert.strictEqual(getReleaseDate(beforeChristmas).toISOString(), '2026-12-25T00:00:00.000Z');
    assert.strictEqual(getReleaseMessage(beforeChristmas), 'Los regalos se abrirán el 25 de diciembre de 2026.');
    assert.strictEqual(getReleaseDate(afterChristmas).toISOString(), '2027-01-06T00:00:00.000Z');
    assert.strictEqual(getReleaseMessage(afterChristmas), 'Los regalos se abrirán el 6 de enero de 2027.');
});
