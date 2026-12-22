import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const require = createRequire(import.meta.url);
require('../js/crypto.js');
const cryptoApi = globalThis.ExchangeCrypto;
const tables = { trees: [], gifts: [], challenges: [], sessions: [] };
const RealDate = Date;
let currentTime = RealDate.parse('2026-12-24T23:30:00.000Z');

class MockDate extends RealDate {
    constructor(...args) {
        super(...(args.length ? args : [currentTime]));
    }

    static now() {
        return currentTime;
    }
}

function setCurrentTime(value) {
    currentTime = RealDate.parse(value);
}

function matches(row, params) {
    for (const [key, value] of params) {
        if (key === 'select' || key === 'order') continue;
        if (value.startsWith('eq.') && String(row[key]) !== value.slice(3)) return false;
    }
    return true;
}

async function mockFetch(input, options = {}) {
    const url = new URL(input);
    const table = url.pathname.split('/').pop();
    const method = options.method || 'GET';
    if (!tables[table]) throw new Error(`Unknown table ${table}`);
    if (method === 'GET') {
        const rows = tables[table].filter((row) => matches(row, url.searchParams));
        return new Response(JSON.stringify(rows), { status: 200 });
    }
    if (method === 'POST') {
        const row = JSON.parse(options.body);
        tables[table].push(row);
        return new Response(JSON.stringify([row]), { status: 201 });
    }
    if (method === 'PATCH') {
        const body = JSON.parse(options.body);
        const updated = [];
        for (const row of tables[table]) {
            if (matches(row, url.searchParams)) {
                Object.assign(row, body);
                updated.push(row);
            }
        }
        return new Response(JSON.stringify(updated), { status: 200 });
    }
    if (method === 'DELETE') {
        tables[table] = tables[table].filter((row) => !matches(row, url.searchParams));
        return new Response(null, { status: 204 });
    }
    throw new Error(`Unsupported method ${method}`);
}

const context = vm.createContext({
    Deno: {
        env: {
            get(key) {
                if (key === 'SUPABASE_URL') return 'https://supabase.test';
                if (key === 'SUPABASE_SERVICE_ROLE_KEY') return 'service-key';
                return undefined;
            }
        },
        serve() {}
    },
    fetch: mockFetch,
    crypto: globalThis.crypto,
    TextEncoder,
    TextDecoder,
    btoa,
    atob,
    URL,
    URLSearchParams,
    Request,
    Response,
    Date: MockDate,
    Math,
    JSON,
    console,
    setTimeout
});
vm.runInContext(readFileSync(new URL('../supabase/functions/api/index.js', import.meta.url), 'utf8'), context);
const handler = vm.runInContext('handleRequest', context);

async function call(path, method = 'GET', body, token) {
    const headers = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const response = await handler(new Request(`https://supabase.test/functions/v1/api${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
    }));
    return { status: response.status, data: await response.json() };
}

test('Supabase Edge Function preserves E2EE and owner authentication', async () => {
const payload = {
    ownerName: 'Lucía',
    treeType: 'classic',
    treeColor: '#7a4540',
    ornamentType: 'mixed',
    ornamentColor: 'multi',
    lights: 'warm',
    topper: 'star',
    background: 'paper',
    snow: 'none'
};
const created = await cryptoApi.createSecureTree(payload);
const createdResponse = await call('/trees', 'POST', created.record);
assert.strictEqual(createdResponse.status, 201);
const ownerToken = createdResponse.data.ownerToken;
assert(ownerToken);
assert(!JSON.stringify(tables.trees[0]).includes(payload.ownerName));
assert(!JSON.stringify(tables.trees[0]).includes(created.accessCode));

const gift = await cryptoApi.encryptGift(
    { senderName: 'Mario', message: 'Feliz Navidad', color: 'blue', ribbonColor: 'red', size: 'large' },
    created.record.publicEcdhKey
);
const giftResponse = await call('/gifts', 'POST', { treeId: created.id, ...gift });
assert.strictEqual(giftResponse.status, 201);
assert(!JSON.stringify(gift).includes('Mario'));
assert(!JSON.stringify(gift).includes('Feliz Navidad'));

const unauthorized = await call(`/trees/${created.id}/gifts`);
assert.strictEqual(unauthorized.status, 401);
const lockedGiftsResponse = await call(`/trees/${created.id}/gifts`, 'GET', undefined, ownerToken);
assert.strictEqual(lockedGiftsResponse.status, 403);
setCurrentTime('2026-12-25T00:00:00.000Z');
const giftsResponse = await call(`/trees/${created.id}/gifts`, 'GET', undefined, ownerToken);
assert.strictEqual(giftsResponse.status, 200);
assert.strictEqual(giftsResponse.data.gifts.length, 1);
const unwrapped = await cryptoApi.unwrapOwnerKeys({ accessCode: created.accessCode, ...created.record });
const decryptedGift = await cryptoApi.decryptGift(giftsResponse.data.gifts[0], unwrapped.ecdhPrivateKey);
assert.strictEqual(decryptedGift.senderName, 'Mario');
assert.strictEqual(decryptedGift.message, 'Feliz Navidad');
assert.strictEqual(decryptedGift.color, 'blue');
assert.strictEqual(decryptedGift.ribbonColor, 'red');
assert.strictEqual(decryptedGift.size, 'large');

const challengeResponse = await call(`/trees/${created.id}/challenge`, 'POST', {});
assert.strictEqual(challengeResponse.status, 201);
const signature = await cryptoApi.signChallenge(unwrapped.ecdsaPrivateKey, challengeResponse.data.nonce);
const verifyResponse = await call(`/trees/${created.id}/verify`, 'POST', {
    challengeId: challengeResponse.data.challengeId,
    signature
});
assert.strictEqual(verifyResponse.status, 200);
assert(verifyResponse.data.token);

const updatedPayload = {
    ...payload,
    ownerName: 'Lucía Actualizada',
    publicEcdhKey: created.record.publicEcdhKey,
    publicEcdsaKey: created.record.publicEcdsaKey
};
const updatedEncryption = await cryptoApi.encryptTreePayload(updatedPayload, created.treeKey);
const updateResponse = await call(`/trees/${created.id}`, 'PUT', updatedEncryption, ownerToken);
assert.strictEqual(updateResponse.status, 200);
const updatedRecord = await call(`/trees/${created.id}`);
const decryptedUpdated = await cryptoApi.decryptTreePayload(updatedRecord.data, created.treeKey);
assert.strictEqual(decryptedUpdated.ownerName, 'Lucía Actualizada');

});

test('Supabase Edge Function opens gifts on Christmas and Three Kings Day', () => {
    const canOpenGifts = vm.runInContext('canOpenGifts', context);
    const cases = [
        ['2026-12-24T23:59:59.999Z', false],
        ['2026-12-25T00:00:00.000Z', true],
        ['2026-12-26T00:00:00.000Z', false],
        ['2027-01-05T23:59:59.999Z', false],
        ['2027-01-06T00:00:00.000Z', true],
        ['2027-01-07T00:00:00.000Z', false]
    ];

    for (const [date, expected] of cases) {
        assert.strictEqual(canOpenGifts(new RealDate(date)), expected, date);
    }
});
