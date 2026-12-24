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

function matches(row, conditions) {
    for (const [key, value] of Object.entries(conditions)) {
        if (String(row[key]) !== String(value)) return false;
    }
    return true;
}

const dbMock = {
    async selectOne(table, conditions) {
        return tables[table].find((row) => matches(row, conditions)) || null;
    },
    async selectRows(table, conditions = {}, orderBy = null) {
        let rows = tables[table].filter((row) => matches(row, conditions));
        if (orderBy) {
            const [column, direction] = orderBy.split(' ');
            rows = [...rows].sort((a, b) => {
                const cmp = String(a[column]).localeCompare(String(b[column]));
                return direction === 'desc' ? -cmp : cmp;
            });
        }
        return rows;
    },
    async countRows(table, conditions = {}) {
        return tables[table].filter((row) => matches(row, conditions)).length;
    },
    async insertRow(table, row) {
        tables[table].push(row);
        return row;
    },
    async updateRow(table, conditions, row) {
        const updated = [];
        for (const existing of tables[table]) {
            if (matches(existing, conditions)) {
                Object.assign(existing, row);
                updated.push(existing);
            }
        }
        return updated;
    },
    async deleteRow(table, conditions) {
        tables[table] = tables[table].filter((row) => !matches(row, conditions));
    }
};

const context = vm.createContext({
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
    setTimeout,
    selectOne: dbMock.selectOne,
    selectRows: dbMock.selectRows,
    countRows: dbMock.countRows,
    insertRow: dbMock.insertRow,
    updateRow: dbMock.updateRow,
    deleteRow: dbMock.deleteRow
});

let source = readFileSync(new URL('../api/index.js', import.meta.url), 'utf8');
source = source.replace(/^import .*$/m, '');
source = source.replace(/export \{[\s\S]*?\};\s*/, '');
source = source.replace('export default { fetch: handleRequest };', 'globalThis.handleRequest = handleRequest;');
vm.runInContext(source, context);
const handler = vm.runInContext('handleRequest', context);

async function call(path, method = 'GET', body, token, rewritten = true) {
    const headers = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const requestUrl = rewritten
        ? `https://vercel.test/api?__path=${encodeURIComponent(path.replace(/^\/+/, ''))}`
        : `https://vercel.test/api${path}`;
    const response = await handler(new Request(requestUrl, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
    }));
    return { status: response.status, data: await response.json() };
}

test('Vercel API handles direct and rewritten health routes', async () => {
    const direct = await call('/health', 'GET', undefined, undefined, false);
    assert.strictEqual(direct.status, 200);
    assert.deepStrictEqual(direct.data, { ok: true });
    const rewritten = await call('/health');
    assert.strictEqual(rewritten.status, 200);
    assert.deepStrictEqual(rewritten.data, { ok: true });
});

test('Vercel API rejects invalid rewritten paths', async () => {
    const response = await handler(new Request('https://vercel.test/api?__path=..%2Ftrees'));
    assert.strictEqual(response.status, 404);
});

test('Vercel API separates public gifting and private owner access', async () => {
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
    assert(created.publicAccessCode);
    assert(created.privateAccessCode);
    assert.notStrictEqual(created.publicAccessCode, created.privateAccessCode);
    assert.strictEqual(created.record.publicAccessCodeHash, await cryptoApi.hashAccessCode(created.publicAccessCode));
    assert.strictEqual(created.record.privateAccessCodeHash, await cryptoApi.hashAccessCode(created.privateAccessCode));
    assert.strictEqual(await cryptoApi.decryptAccessCode({
        encrypted: created.record.publicAccessCodeEncrypted,
        iv: created.record.publicAccessCodeIv,
        accessCodeKey: created.accessCodeKey,
        purpose: 'public'
    }), created.publicAccessCode);
    assert.strictEqual(await cryptoApi.decryptAccessCode({
        encrypted: created.record.privateAccessCodeEncrypted,
        iv: created.record.privateAccessCodeIv,
        accessCodeKey: created.accessCodeKey,
        purpose: 'private'
    }), created.privateAccessCode);

    const createdResponse = await call('/trees', 'POST', created.record);
    assert.strictEqual(createdResponse.status, 201);
    const ownerToken = createdResponse.data.ownerToken;
    assert(ownerToken);
    const storedTree = JSON.stringify(tables.trees[0]);
    assert(!storedTree.includes(payload.ownerName));
    assert(!storedTree.includes(created.publicAccessCode));
    assert(!storedTree.includes(created.privateAccessCode));
    assert(tables.trees[0].public_access_code_hash);
    assert(tables.trees[0].private_access_code_hash);
    assert(tables.trees[0].public_access_code_encrypted);
    assert(tables.trees[0].private_access_code_encrypted);

    const publicContextResponse = await call('/gift-context', 'POST', { code: created.publicAccessCode });
    assert.strictEqual(publicContextResponse.status, 200);
    assert.strictEqual(publicContextResponse.data.id, created.id);
    assert.strictEqual(publicContextResponse.data.giftCount, 0);
    assert(publicContextResponse.data.wrappedTreeKey);
    assert(!('privateAccessCodeHash' in publicContextResponse.data));
    assert(!('privateAccessCodeEncrypted' in publicContextResponse.data));
    assert(!('wrappedOwnerKeys' in publicContextResponse.data));
    const publicContextByHash = await call('/gift-context', 'POST', {
        publicCodeHash: created.record.publicAccessCodeHash
    });
    assert.strictEqual(publicContextByHash.status, 200);
    const wrongPublicContext = await call('/gift-context', 'POST', { code: created.privateAccessCode });
    assert.strictEqual(wrongPublicContext.status, 404);

    const publicKeys = await cryptoApi.unwrapTreeKey({
        accessCode: created.publicAccessCode,
        ...publicContextResponse.data
    });
    const publicPayload = await cryptoApi.decryptTreePayload(publicContextResponse.data, publicKeys.treeKey);
    assert.strictEqual(publicPayload.ownerName, payload.ownerName);
    await assert.rejects(cryptoApi.unwrapOwnerKeys({
        accessCode: created.publicAccessCode,
        ...created.record
    }));
    await assert.rejects(cryptoApi.decryptAccessCode({
        encrypted: created.record.privateAccessCodeEncrypted,
        iv: created.record.privateAccessCodeIv,
        accessCodeKey: created.treeKey,
        purpose: 'private'
    }));

    const gift = await cryptoApi.encryptGift(
        { senderName: 'Mario', message: 'Feliz Navidad', color: 'blue', ribbonColor: 'red', shape: 'heart' },
        publicContextResponse.data.publicEcdhKey
    );
    const giftResponse = await call('/gifts', 'POST', {
        treeId: created.id,
        publicCodeHash: created.record.publicAccessCodeHash,
        ...gift
    });
    assert.strictEqual(giftResponse.status, 201);
    assert.strictEqual(giftResponse.data.giftCount, 1);
    assert(!JSON.stringify(gift).includes('Mario'));
    assert(!JSON.stringify(gift).includes('Feliz Navidad'));
    const giftWithoutCode = await call('/gifts', 'POST', { treeId: created.id, ...gift });
    assert.strictEqual(giftWithoutCode.status, 401);
    const giftWithPrivateCode = await call('/gifts', 'POST', {
        treeId: created.id,
        publicCodeHash: created.record.privateAccessCodeHash,
        ...gift
    });
    assert.strictEqual(giftWithPrivateCode.status, 401);

    const unauthorized = await call(`/trees/${created.id}/gifts`);
    assert.strictEqual(unauthorized.status, 401);
    const lockedGiftsResponse = await call(`/trees/${created.id}/gifts`, 'GET', undefined, ownerToken);
    assert.strictEqual(lockedGiftsResponse.status, 403);
    setCurrentTime('2026-12-25T00:00:00.000Z');

    const wrongUnlock = await call('/trees/unlock', 'POST', {
        privateCodeHash: created.record.publicAccessCodeHash
    });
    assert.strictEqual(wrongUnlock.status, 401);
    const ownerRecordResponse = await call('/trees/unlock', 'POST', {
        privateCodeHash: created.record.privateAccessCodeHash
    });
    assert.strictEqual(ownerRecordResponse.status, 200);
    assert.strictEqual(ownerRecordResponse.data.giftCount, 1);
    assert(ownerRecordResponse.data.wrappedOwnerKeys);
    assert(ownerRecordResponse.data.privateAccessCodeEncrypted);
    const unwrapped = await cryptoApi.unwrapOwnerKeys({
        accessCode: created.privateAccessCode,
        ...ownerRecordResponse.data
    });
    const giftsResponse = await call(`/trees/${created.id}/gifts`, 'GET', undefined, ownerToken);
    assert.strictEqual(giftsResponse.status, 200);
    assert.strictEqual(giftsResponse.data.gifts.length, 1);
    const decryptedGift = await cryptoApi.decryptGift(giftsResponse.data.gifts[0], unwrapped.ecdhPrivateKey);
    assert.strictEqual(decryptedGift.senderName, 'Mario');
    assert.strictEqual(decryptedGift.message, 'Feliz Navidad');
    assert.strictEqual(decryptedGift.color, 'blue');
    assert.strictEqual(decryptedGift.ribbonColor, 'red');
    assert.strictEqual(decryptedGift.shape, 'heart');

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
    const unauthorizedUpdate = await call(`/trees/${created.id}`, 'PUT', updatedEncryption);
    assert.strictEqual(unauthorizedUpdate.status, 401);
    const updateResponse = await call(`/trees/${created.id}`, 'PUT', updatedEncryption, ownerToken);
    assert.strictEqual(updateResponse.status, 200);
    const updatedRecord = await call(`/trees/${created.id}`);
    assert.strictEqual(updatedRecord.data.giftCount, 1);
    assert(!('privateAccessCodeHash' in updatedRecord.data));
    const decryptedUpdated = await cryptoApi.decryptTreePayload(updatedRecord.data, created.treeKey);
    assert.strictEqual(decryptedUpdated.ownerName, 'Lucía Actualizada');
});

test('Vercel API opens gifts on Christmas and Three Kings Day', () => {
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
