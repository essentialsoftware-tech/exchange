(() => {
    const root = globalThis;
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    const pbkdfIterations = 210000;
    const accessAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    function cryptoProvider() {
        if (!root.crypto?.subtle) {
            throw new Error('Web Crypto is not available in this context');
        }
        return root.crypto;
    }

    function bytesToBase64Url(buffer) {
        const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
        let binary = '';
        for (const byte of bytes) {
            binary += String.fromCharCode(byte);
        }
        return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
    }

    function base64UrlToBytes(value) {
        if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) {
            throw new Error('Invalid base64url value');
        }
        const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
        const binary = atob(padded);
        return Uint8Array.from(binary, (character) => character.charCodeAt(0));
    }

    function randomBytes(length) {
        return cryptoProvider().getRandomValues(new Uint8Array(length));
    }

    function randomId(length = 16) {
        return bytesToBase64Url(randomBytes(length));
    }

    function generateAccessCode() {
        const bytes = randomBytes(15);
        let output = '';
        let buffer = 0;
        let bits = 0;
        for (const byte of bytes) {
            buffer = (buffer << 8) | byte;
            bits += 8;
            while (bits >= 5) {
                bits -= 5;
                output += accessAlphabet[(buffer >> bits) & 31];
                buffer &= (1 << bits) - 1;
            }
        }
        return output.match(/.{4}/g).join('-');
    }

    function normalizeAccessCode(accessCode) {
        const normalized = String(accessCode || '').replace(/[\s-]/g, '').toUpperCase();
        if (normalized.length !== 24 || ![...normalized].every((character) => accessAlphabet.includes(character))) {
            throw new Error('Invalid access code');
        }
        return normalized;
    }

    async function exportKey(format, key) {
        return bytesToBase64Url(await cryptoProvider().subtle.exportKey(format, key));
    }

    async function importEcdhPublicKey(encoded) {
        return cryptoProvider().subtle.importKey(
            'spki',
            base64UrlToBytes(encoded),
            { name: 'ECDH', namedCurve: 'P-256' },
            false,
            []
        );
    }

    async function generateOwnerMaterial() {
        const subtle = cryptoProvider().subtle;
        const [ecdhKeyPair, ecdsaKeyPair, treeKey] = await Promise.all([
            subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']),
            subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']),
            subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
        ]);
        const [publicEcdhKey, publicEcdsaKey, ecdhPrivateKey, ecdsaPrivateKey, treeKeyEncoded] = await Promise.all([
            exportKey('spki', ecdhKeyPair.publicKey),
            exportKey('spki', ecdsaKeyPair.publicKey),
            exportKey('pkcs8', ecdhKeyPair.privateKey),
            exportKey('pkcs8', ecdsaKeyPair.privateKey),
            exportKey('raw', treeKey)
        ]);
        return {
            ecdhKeyPair,
            ecdsaKeyPair,
            treeKey,
            publicEcdhKey,
            publicEcdsaKey,
            ecdhPrivateKey,
            ecdsaPrivateKey,
            treeKeyEncoded
        };
    }

    async function deriveWrappingKey(accessCode, wrapSalt) {
        const subtle = cryptoProvider().subtle;
        const material = await subtle.importKey(
            'raw',
            encoder.encode(normalizeAccessCode(accessCode)),
            'PBKDF2',
            false,
            ['deriveKey']
        );
        return subtle.deriveKey(
            {
                name: 'PBKDF2',
                salt: base64UrlToBytes(wrapSalt),
                iterations: pbkdfIterations,
                hash: 'SHA-256'
            },
            material,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt']
        );
    }

    async function wrapOwnerKeys({ accessCode, ecdhPrivateKey, ecdsaPrivateKey, treeKey }) {
        const wrapSaltBytes = randomBytes(16);
        const wrapSalt = bytesToBase64Url(wrapSaltBytes);
        const wrappingKey = await deriveWrappingKey(accessCode, wrapSalt);
        const bundle = {
            version: 1,
            ecdhPrivateKey: await exportKey('pkcs8', ecdhPrivateKey),
            ecdsaPrivateKey: await exportKey('pkcs8', ecdsaPrivateKey),
            treeKey: await exportKey('raw', treeKey)
        };
        const wrapIvBytes = randomBytes(12);
        const ciphertext = await cryptoProvider().subtle.encrypt(
            { name: 'AES-GCM', iv: wrapIvBytes },
            wrappingKey,
            encoder.encode(JSON.stringify(bundle))
        );
        return {
            wrappedOwnerKeys: bytesToBase64Url(ciphertext),
            wrapSalt,
            wrapIv: bytesToBase64Url(wrapIvBytes)
        };
    }

    async function unwrapOwnerKeys({ accessCode, wrappedOwnerKeys, wrapSalt, wrapIv }) {
        const wrappingKey = await deriveWrappingKey(accessCode, wrapSalt);
        const plaintext = await cryptoProvider().subtle.decrypt(
            { name: 'AES-GCM', iv: base64UrlToBytes(wrapIv) },
            wrappingKey,
            base64UrlToBytes(wrappedOwnerKeys)
        );
        const bundle = JSON.parse(decoder.decode(plaintext));
        const subtle = cryptoProvider().subtle;
        const [ecdhPrivateKey, ecdsaPrivateKey, treeKey] = await Promise.all([
            subtle.importKey(
                'pkcs8',
                base64UrlToBytes(bundle.ecdhPrivateKey),
                { name: 'ECDH', namedCurve: 'P-256' },
                false,
                ['deriveKey']
            ),
            subtle.importKey(
                'pkcs8',
                base64UrlToBytes(bundle.ecdsaPrivateKey),
                { name: 'ECDSA', namedCurve: 'P-256' },
                false,
                ['sign']
            ),
            subtle.importKey(
                'raw',
                base64UrlToBytes(bundle.treeKey),
                { name: 'AES-GCM', length: 256 },
                false,
                ['encrypt', 'decrypt']
            )
        ]);
        return { ecdhPrivateKey, ecdsaPrivateKey, treeKey, treeKeyEncoded: bundle.treeKey };
    }

    async function encryptTreePayload(payload, treeKey) {
        const iv = randomBytes(12);
        const ciphertext = await cryptoProvider().subtle.encrypt(
            { name: 'AES-GCM', iv },
            treeKey,
            encoder.encode(JSON.stringify(payload))
        );
        return { treeCiphertext: bytesToBase64Url(ciphertext), treeIv: bytesToBase64Url(iv) };
    }

    async function decryptTreePayload(record, treeKey) {
        const plaintext = await cryptoProvider().subtle.decrypt(
            { name: 'AES-GCM', iv: base64UrlToBytes(record.treeIv || record.iv) },
            treeKey,
            base64UrlToBytes(record.treeCiphertext || record.ciphertext)
        );
        return JSON.parse(decoder.decode(plaintext));
    }

    async function importTreeKey(encoded) {
        return cryptoProvider().subtle.importKey(
            'raw',
            base64UrlToBytes(encoded),
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt']
        );
    }

    async function signChallenge(privateKey, data) {
        const signature = await cryptoProvider().subtle.sign(
            { name: 'ECDSA', hash: 'SHA-256' },
            privateKey,
            encoder.encode(data)
        );
        return bytesToBase64Url(signature);
    }

    async function createSecureTree(payload) {
        const material = await generateOwnerMaterial();
        const accessCode = generateAccessCode();
        const encryptedTree = await encryptTreePayload({
            ...payload,
            publicEcdhKey: material.publicEcdhKey,
            publicEcdsaKey: material.publicEcdsaKey
        }, material.treeKey);
        const wrapped = await wrapOwnerKeys({
            accessCode,
            ecdhPrivateKey: material.ecdhKeyPair.privateKey,
            ecdsaPrivateKey: material.ecdsaKeyPair.privateKey,
            treeKey: material.treeKey
        });
        const id = randomId(16);
        const ownerProof = await signChallenge(material.ecdsaKeyPair.privateKey, id);
        const record = {
            id,
            ...encryptedTree,
            publicEcdhKey: material.publicEcdhKey,
            publicEcdsaKey: material.publicEcdsaKey,
            ...wrapped,
            ownerProof
        };
        return {
            id,
            accessCode,
            treeKey: material.treeKey,
            treeKeyEncoded: material.treeKeyEncoded,
            ecdhPrivateKey: material.ecdhKeyPair.privateKey,
            ecdsaPrivateKey: material.ecdsaKeyPair.privateKey,
            record
        };
    }

    async function encryptGift({ senderName, message, color, ribbonColor, size }, recipientPublicKey) {
        const subtle = cryptoProvider().subtle;
        const recipient = typeof recipientPublicKey === 'string'
            ? await importEcdhPublicKey(recipientPublicKey)
            : recipientPublicKey;
        const ephemeralKeyPair = await subtle.generateKey(
            { name: 'ECDH', namedCurve: 'P-256' },
            true,
            ['deriveKey']
        );
        const sharedKey = await subtle.deriveKey(
            { name: 'ECDH', public: recipient },
            ephemeralKeyPair.privateKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt']
        );
        const iv = randomBytes(12);
        const plaintext = encoder.encode(JSON.stringify({
            version: 1,
            senderName,
            message,
            color,
            ribbonColor,
            size,
            sentAt: new Date().toISOString()
        }));
        const ciphertext = await subtle.encrypt({ name: 'AES-GCM', iv }, sharedKey, plaintext);
        return {
            ephemeralPublicKey: await exportKey('spki', ephemeralKeyPair.publicKey),
            ciphertext: bytesToBase64Url(ciphertext),
            iv: bytesToBase64Url(iv)
        };
    }

    async function decryptGift(gift, ownerPrivateKey) {
        const subtle = cryptoProvider().subtle;
        const ephemeralPublicKey = await importEcdhPublicKey(gift.ephemeralPublicKey);
        const sharedKey = await subtle.deriveKey(
            { name: 'ECDH', public: ephemeralPublicKey },
            ownerPrivateKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['decrypt']
        );
        const plaintext = await subtle.decrypt(
            { name: 'AES-GCM', iv: base64UrlToBytes(gift.iv) },
            sharedKey,
            base64UrlToBytes(gift.ciphertext)
        );
        return JSON.parse(decoder.decode(plaintext));
    }

    root.ExchangeCrypto = {
        generateAccessCode,
        normalizeAccessCode,
        bytesToBase64Url,
        base64UrlToBytes,
        randomId,
        generateOwnerMaterial,
        wrapOwnerKeys,
        unwrapOwnerKeys,
        encryptTreePayload,
        decryptTreePayload,
        importTreeKey,
        exportKey,
        signChallenge,
        createSecureTree,
        encryptGift,
        decryptGift
    };
})();
