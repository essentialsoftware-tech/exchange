import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
require('../js/crypto.js');

const cryptoApi = globalThis.ExchangeCrypto;
const cookieSource = readFileSync(new URL('../js/owner-cookies.js', import.meta.url), 'utf8');
const appSource = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const publicCode = 'ABCDEFGHJ';
const privateCode = 'AAAA-BBBB-CCCC-DDDD-EEEE-FFFF';
const otherPublicCode = 'JJJJJJJJJ';

function makeDocument() {
    const jar = new Map();
    const writes = [];
    const document = {
        get cookie() {
            return [...jar.entries()].map(([name, value]) => `${name}=${value}`).join('; ');
        },
        set cookie(serialized) {
            writes.push(serialized);
            const [pair, ...attributes] = serialized.split(';');
            const separator = pair.indexOf('=');
            const name = pair.slice(0, separator);
            const value = pair.slice(separator + 1);
            const maxAge = attributes.find((attribute) => attribute.trim().startsWith('Max-Age='));
            if (maxAge?.trim() === 'Max-Age=0') {
                jar.delete(name);
            } else {
                jar.set(name, value);
            }
        }
    };
    return { document, jar, writes };
}

function loadCookieModule(protocol = 'https:') {
    const { document, jar, writes } = makeDocument();
    const context = vm.createContext({
        document,
        location: { protocol, pathname: '/create.html' },
        ExchangeCrypto: cryptoApi
    });
    vm.runInContext(cookieSource, context);
    return { cookies: context.ExchangeOwnerCookies, jar, writes };
}

function extractAppFunction(startMarker, endMarker) {
    const start = appSource.indexOf(startMarker);
    const end = appSource.indexOf(endMarker, start);
    assert(start >= 0 && end > start, `${startMarker} source must be available`);
    return appSource.slice(start, end);
}

const createSessionSource = extractAppFunction('async function createSecureSession(', '\nasync function updateSecureTree');
const unlockSource = extractAppFunction('async function unlockOwnerTree(', '\nasync function restoreOwnerSession()');
const restoreSource = extractAppFunction('async function restoreOwnerSession()', '\nfunction showDialog');

test('owner cookies save and restore the public and private code pair', () => {
    const { cookies, jar, writes } = loadCookieModule();

    assert.strictEqual(cookies.saveOwnerTree(publicCode, privateCode), true);
    const restored = cookies.readOwnerTree();
    assert.strictEqual(restored.publicAccessCode, publicCode);
    assert.strictEqual(restored.privateAccessCode, privateCode);
    assert.strictEqual(jar.get('abeto-owner-public'), publicCode);
    assert.strictEqual(jar.get('abeto-owner-private'), privateCode);
    assert(writes.every((write) => write.includes('Path=/create.html')));
    assert(writes.every((write) => write.includes('SameSite=Strict')));
    assert(writes.every((write) => write.includes('Secure')));
});

test('owner cookies reject invalid pairs and can be cleared', () => {
    const { cookies, jar } = loadCookieModule('http:');

    assert.strictEqual(cookies.saveOwnerTree('invalid', privateCode), false);
    assert.strictEqual(cookies.readOwnerTree(), null);
    assert.strictEqual(cookies.saveOwnerTree(publicCode, privateCode), true);
    assert(jar.has('abeto-owner-private'));
    cookies.clearOwnerTree();
    assert.strictEqual(cookies.readOwnerTree(), null);
    assert.strictEqual(jar.has('abeto-owner-public'), false);
    assert.strictEqual(jar.has('abeto-owner-private'), false);
});

test('creating a secure tree remembers its owner codes', async () => {
    const calls = [];
    const created = {
        id: 'tree-id',
        treeKey: 'tree-key',
        treeKeyEncoded: 'tree-encoded',
        accessCodeKey: 'access-key',
        publicAccessCode: publicCode,
        privateAccessCode: privateCode,
        ecdhPrivateKey: 'ecdh-private',
        ecdsaPrivateKey: 'ecdsa-private',
        record: { publicEcdhKey: 'ecdh-public', publicEcdsaKey: 'ecdsa-public' }
    };
    const context = vm.createContext({
        secureSession: null,
        ensureSecureModules() {},
        getTreePayload: () => ({}),
        ExchangeCrypto: { createSecureTree: async () => created },
        ExchangeApi: { createTree: async () => ({ ownerToken: 'owner-token' }) },
        ExchangeOwnerCookies: {
            saveOwnerTree: (publicValue, privateValue) => calls.push({ publicValue, privateValue })
        },
        generateTree() {},
        sessionStorage: { setItem() {} },
        showOwnerRecovery() {}
    });
    vm.runInContext(createSessionSource, context);

    await context.createSecureSession({ showRecovery: false });

    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].publicValue, publicCode);
    assert.strictEqual(calls[0].privateValue, privateCode);
    assert.strictEqual(context.secureSession.ownerToken, 'owner-token');
});

function makeUnlockContext(actualPublicCode = publicCode) {
    const calls = [];
    const record = {
        id: 'tree-id',
        publicAccessCodeEncrypted: 'encrypted-public',
        publicAccessCodeIv: 'public-iv',
        publicEcdhKey: 'ecdh-public',
        publicEcdsaKey: 'ecdsa-public',
        giftCount: 0
    };
    const context = vm.createContext({
        secureSession: null,
        window: { prompt: () => null },
        ensureSecureModules() {},
        ExchangeCrypto: {
            ...cryptoApi,
            hashAccessCode: async () => 'private-hash',
            unwrapOwnerKeys: async () => ({
                accessCodeKey: 'access-key',
                treeKey: 'tree-key',
                treeKeyEncoded: 'tree-encoded',
                ecdhPrivateKey: 'ecdh-private',
                ecdsaPrivateKey: 'ecdsa-private'
            }),
            decryptAccessCode: async () => actualPublicCode,
            signChallenge: async () => 'signature',
            decryptTreePayload: async () => ({
                publicEcdhKey: 'ecdh-public',
                publicEcdsaKey: 'ecdsa-public'
            })
        },
        ExchangeApi: {
            unlockTree: async () => record,
            createChallenge: async () => {
                calls.push('challenge');
                return { challengeId: 'challenge-id', nonce: 'nonce' };
            },
            verifyChallenge: async () => ({ token: 'owner-token' })
        },
        ExchangeOwnerCookies: {
            saveOwnerTree: (publicValue, privateValue) => calls.push({ publicValue, privateValue })
        },
        sessionStorage: { setItem() {} },
        applyTreePayload: () => calls.push('apply'),
        generateTree: () => calls.push('render'),
        showToast() {}
    });
    vm.runInContext(unlockSource, context);
    return { context, calls };
}

test('owner unlock opens the tree only when the public code matches', async () => {
    const { context, calls } = makeUnlockContext();

    const session = await context.unlockOwnerTree(privateCode, { expectedPublicCode: publicCode });

    assert.strictEqual(session.id, 'tree-id');
    assert.strictEqual(session.ownerToken, 'owner-token');
    assert(calls.includes('apply'));
    assert(calls.some((call) => call.publicValue === publicCode && call.privateValue === privateCode));
});

test('owner unlock rejects mismatched cookie codes before creating a session', async () => {
    const { context, calls } = makeUnlockContext(publicCode);

    await assert.rejects(
        context.unlockOwnerTree(privateCode, { expectedPublicCode: otherPublicCode }),
        (error) => error.code === 'OWNER_CODE_MISMATCH'
    );
    assert.strictEqual(calls.includes('challenge'), false);
    assert.strictEqual(calls.includes('apply'), false);
});

test('create page restores cookies unless an explicit owner code was requested', async () => {
    const calls = [];
    const storage = new Map([['abeto-owner-code', privateCode]]);
    const context = vm.createContext({
        sessionStorage: {
            getItem: (key) => storage.get(key) || null,
            removeItem: (key) => storage.delete(key)
        },
        ExchangeOwnerCookies: {
            readOwnerTree: () => ({ publicAccessCode: otherPublicCode, privateAccessCode: otherPublicCode }),
            clearOwnerTree() {}
        },
        unlockOwnerTree: async (accessCode, options) => calls.push({ accessCode, options }),
        showToast() {}
    });
    vm.runInContext(restoreSource, context);

    await context.restoreOwnerSession();

    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].accessCode, privateCode);
    assert.strictEqual(calls[0].options.expectedPublicCode, null);
    assert.strictEqual(storage.has('abeto-owner-code'), false);
});

test('create page uses the saved cookie pair for automatic owner restoration', async () => {
    const calls = [];
    const context = vm.createContext({
        sessionStorage: { getItem: () => null, removeItem() {} },
        ExchangeOwnerCookies: {
            readOwnerTree: () => ({ publicAccessCode: publicCode, privateAccessCode: privateCode }),
            clearOwnerTree() {}
        },
        unlockOwnerTree: async (accessCode, options) => calls.push({ accessCode, options }),
        showToast() {}
    });
    vm.runInContext(restoreSource, context);

    await context.restoreOwnerSession();

    assert.strictEqual(calls.length, 1);
    assert.strictEqual(calls[0].accessCode, privateCode);
    assert.strictEqual(calls[0].options.expectedPublicCode, publicCode);
});
