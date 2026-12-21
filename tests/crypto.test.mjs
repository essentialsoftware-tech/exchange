import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { verifySignature } from '../worker/index.mjs';

const require = createRequire(import.meta.url);
require('../js/crypto.js');
const cryptoApi = globalThis.AbetoCrypto;

test('tree, owner keys, gifts and signatures remain encrypted', async () => {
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
    const serializedRecord = JSON.stringify(created.record);
    assert(!serializedRecord.includes(payload.ownerName));
    assert(!serializedRecord.includes(created.accessCode));
    assert(!serializedRecord.includes('privateKey'));

    const decryptedTree = await cryptoApi.decryptTreePayload(created.record, created.treeKey);
    const { publicEcdhKey, publicEcdsaKey, ...decryptedPayload } = decryptedTree;
    assert.deepEqual(decryptedPayload, payload);
    assert.strictEqual(publicEcdhKey, created.record.publicEcdhKey);
    assert.strictEqual(publicEcdsaKey, created.record.publicEcdsaKey);
    const unwrapped = await cryptoApi.unwrapOwnerKeys({ accessCode: created.accessCode, ...created.record });
    assert.strictEqual(unwrapped.treeKeyEncoded, created.treeKeyEncoded);

    const gift = await cryptoApi.encryptGift(
        { senderName: 'Mario', message: 'Feliz Navidad, Lucía' },
        created.record.publicEcdhKey
    );
    const giftRecord = { id: 'gift-test-1234', treeId: created.id, ...gift };
    const serializedGift = JSON.stringify(giftRecord);
    assert(!serializedGift.includes('Mario'));
    assert(!serializedGift.includes('Feliz Navidad'));
    const decryptedGift = await cryptoApi.decryptGift(giftRecord, unwrapped.ecdhPrivateKey);
    assert.strictEqual(decryptedGift.senderName, 'Mario');
    assert.strictEqual(decryptedGift.message, 'Feliz Navidad, Lucía');

    assert(await verifySignature(created.record.publicEcdsaKey, created.id, created.record.ownerProof));
    await assert.rejects(
        cryptoApi.unwrapOwnerKeys({ accessCode: cryptoApi.generateAccessCode(), ...created.record })
    );
});
