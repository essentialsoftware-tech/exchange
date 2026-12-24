import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
require('../js/access-code.js');
require('../js/crypto.js');

const {
    extractCode,
    formatCode,
    getCodeFromLocation,
    getPublicTreeUrl
} = globalThis.ExchangeAccessCode;
const cryptoApi = globalThis.ExchangeCrypto;
const code = 'ABCDEFGHJ';
const legacyCode = 'AAAA-BBBB-CCCC-DDDD-EEEE-FFFF';

test('public tree URLs use the app origin and a 9-character code path', () => {
    const url = getPublicTreeUrl(code, 'https://exchange.test/create.html?old=1#section');
    assert.strictEqual(url.toString(), `https://exchange.test/${code}`);
    assert.strictEqual(code.length, 9);
    assert.strictEqual(formatCode(code), code);
});

test('access codes can be extracted from paths, URLs and legacy query links', () => {
    assert.strictEqual(extractCode(code), code);
    assert.strictEqual(extractCode(`https://exchange.test/${code}`), code);
    assert.strictEqual(extractCode(`https://exchange.test/gift.html?code=${code}`), code);
    assert.strictEqual(getCodeFromLocation({ pathname: `/${code}`, search: '', hash: '' }), code);
    assert.strictEqual(getCodeFromLocation({ pathname: '/gift.html', search: `?code=${code}`, hash: '' }), code);
    assert.strictEqual(getCodeFromLocation({ pathname: '/gift.html', search: '', hash: '' }), '');
    assert.strictEqual(extractCode(legacyCode), legacyCode);
    assert.strictEqual(getPublicTreeUrl(legacyCode, 'https://exchange.test/').toString(), `https://exchange.test/${legacyCode}`);
});

test('new public and private codes have distinct lengths and validation', () => {
    const publicCode = cryptoApi.generatePublicAccessCode();
    const privateCode = cryptoApi.generatePrivateAccessCode();
    assert.strictEqual(publicCode.length, 9);
    assert.strictEqual(privateCode.replaceAll('-', '').length, 24);
    assert.doesNotThrow(() => cryptoApi.normalizeAccessCode(publicCode, 'public'));
    assert.doesNotThrow(() => cryptoApi.normalizeAccessCode(privateCode, 'private'));
    assert.throws(() => cryptoApi.normalizeAccessCode(publicCode, 'private'), /Invalid access code/);
});

test('invalid access code input is rejected', () => {
    assert.strictEqual(extractCode('not-a-valid-code'), '');
    assert.throws(() => getPublicTreeUrl('invalid', 'https://exchange.test/'), /Invalid access code/);
});

test('create page exposes public URL and private-code actions', () => {
    const html = readFileSync(new URL('../create.html', import.meta.url), 'utf8');
    assert.match(html, /<details class="owner-menu site-owner-menu">/);
    assert.match(html, /id="publicUrlBtn"[^>]*>Ver URL con código público<\/button>/);
    assert.match(html, /id="accessBtn"[^>]*>Ver código privado<\/button>/);
    assert.match(html, /js\/owner-cookies\.js/);
    assert.doesNotMatch(html, /downloadBtn|Guardar y compartir/);
});

test('gift page offers owner access without exposing the private code', () => {
    const html = readFileSync(new URL('../gift.html', import.meta.url), 'utf8');
    assert.match(html, /id="giftPrivateCode"[^>]*type="password"/);
    assert.match(html, /id="giftOwnerAccessBtn"/);
    assert.match(html, /https:\/\/tu-app\.app\/ABCDEFGHJ/);
});
