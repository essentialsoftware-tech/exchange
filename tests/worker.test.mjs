import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { DatabaseSync } from 'node:sqlite';
import { default as worker } from '../worker/index.mjs';

const require = createRequire(import.meta.url);
require('../js/crypto.js');
const cryptoApi = globalThis.AbetoCrypto;

function createEnvironment() {
    const database = new DatabaseSync(':memory:');
    database.exec(readFileSync(new URL('../worker/schema.sql', import.meta.url), 'utf8'));
    const env = {
        DB: {
            prepare(sql) {
                return {
                    bind(...params) {
                        return {
                            async run() {
                                const result = database.prepare(sql).run(...params);
                                return { meta: { changes: Number(result.changes) } };
                            },
                            async first() {
                                return database.prepare(sql).get(...params);
                            },
                            async all() {
                                return { results: database.prepare(sql).all(...params) };
                            }
                        };
                    }
                };
            }
        }
    };
    return { env, database };
}

async function call(worker, env, path, method = 'GET', body, token) {
    const headers = {};
    if (body !== undefined) headers['content-type'] = 'application/json';
    if (token) headers.authorization = `Bearer ${token}`;
    const response = await worker.fetch(new Request(`https://worker.test${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body)
    }), env);
    return { status: response.status, data: await response.json() };
}

test('D1 stores ciphertext and owner authentication protects gifts', async () => {
    const { env, database } = createEnvironment();
    try {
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
        const createdResponse = await call(worker, env, '/api/trees', 'POST', created.record);
        assert.strictEqual(createdResponse.status, 201);
        const ownerToken = createdResponse.data.ownerToken;
        assert(ownerToken);

        const storedTree = database.prepare('SELECT * FROM trees WHERE id = ?').get(created.id);
        assert(!JSON.stringify(storedTree).includes(payload.ownerName));
        assert(!JSON.stringify(storedTree).includes(created.accessCode));

        const gift = await cryptoApi.encryptGift(
            { senderName: 'Mario', message: 'Feliz Navidad' },
            created.record.publicEcdhKey
        );
        const giftResponse = await call(worker, env, '/api/gifts', 'POST', { treeId: created.id, ...gift });
        assert.strictEqual(giftResponse.status, 201);
        assert(!JSON.stringify(gift).includes('Mario'));
        assert(!JSON.stringify(gift).includes('Feliz Navidad'));

        const unauthorized = await call(worker, env, `/api/trees/${created.id}/gifts`);
        assert.strictEqual(unauthorized.status, 401);
        const giftsResponse = await call(worker, env, `/api/trees/${created.id}/gifts`, 'GET', undefined, ownerToken);
        assert.strictEqual(giftsResponse.status, 200);
        assert.strictEqual(giftsResponse.data.gifts.length, 1);
        const unwrapped = await cryptoApi.unwrapOwnerKeys({ accessCode: created.accessCode, ...created.record });
        const decryptedGift = await cryptoApi.decryptGift(giftsResponse.data.gifts[0], unwrapped.ecdhPrivateKey);
        assert.strictEqual(decryptedGift.senderName, 'Mario');
        assert.strictEqual(decryptedGift.message, 'Feliz Navidad');

        const challengeResponse = await call(worker, env, `/api/trees/${created.id}/challenge`, 'POST', {});
        const signature = await cryptoApi.signChallenge(unwrapped.ecdsaPrivateKey, challengeResponse.data.nonce);
        const verifyResponse = await call(worker, env, `/api/trees/${created.id}/verify`, 'POST', {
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
        const updateResponse = await call(worker, env, `/api/trees/${created.id}`, 'PUT', updatedEncryption, ownerToken);
        assert.strictEqual(updateResponse.status, 200);
        const updatedRecord = await call(worker, env, `/api/trees/${created.id}`);
        const decryptedUpdated = await cryptoApi.decryptTreePayload(updatedRecord.data, created.treeKey);
        assert.strictEqual(decryptedUpdated.ownerName, 'Lucía Actualizada');
    } finally {
        database.close();
    }
});
