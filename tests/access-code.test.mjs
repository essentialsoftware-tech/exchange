import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../js/access-code.js');

const {
    extractCode,
    formatCode,
    getCodeFromLocation,
    getPublicTreeUrl
} = globalThis.ExchangeAccessCode;
const code = 'AAAA-BBBB-CCCC-DDDD-EEEE-FFFF';

test('public tree URLs use the app origin and code path', () => {
    const url = getPublicTreeUrl(code, 'https://exchange.test/create.html?old=1#section');
    assert.strictEqual(url.toString(), `https://exchange.test/${code}`);
    assert.strictEqual(formatCode(code.replaceAll('-', '')), code);
});

test('access codes can be extracted from paths, URLs and legacy query links', () => {
    assert.strictEqual(extractCode(code), code);
    assert.strictEqual(extractCode(`https://exchange.test/${code}`), code);
    assert.strictEqual(extractCode(`https://exchange.test/gift.html?code=${code}`), code);
    assert.strictEqual(getCodeFromLocation({ pathname: `/${code}`, search: '', hash: '' }), code);
    assert.strictEqual(getCodeFromLocation({ pathname: '/gift.html', search: `?code=${code}`, hash: '' }), code);
    assert.strictEqual(getCodeFromLocation({ pathname: '/gift.html', search: '', hash: '' }), '');
});

test('invalid access code input is rejected', () => {
    assert.strictEqual(extractCode('not-a-valid-code'), '');
    assert.throws(() => getPublicTreeUrl('invalid', 'https://exchange.test/'), /Invalid access code/);
});

test('create page exposes a private-code owner menu', () => {
    const html = readFileSync(new URL('../create.html', import.meta.url), 'utf8');
    assert.match(html, /<details class="owner-menu site-owner-menu">/);
    assert.match(html, /id="accessBtn"[^>]*>Ver código privado<\/button>/);
});
