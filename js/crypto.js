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

    function formatAccessCode(normalized) {
        return normalized.length === 24 ? normalized.match(/.{4}/g).join('-') : normalized;
    }

    function generateAccessCode(length = 24) {
        const bytes = randomBytes(Math.ceil(length * 5 / 8));
        let output = '';
        let buffer = 0;
        let bits = 0;
        for (const byte of bytes) {
            buffer = (buffer << 8) | byte;
            bits += 8;
            while (bits >= 5 && output.length < length) {
                bits -= 5;
                output += accessAlphabet[(buffer >> bits) & 31];
                buffer &= (1 << bits) - 1;
            }
        }
        return formatAccessCode(output.slice(0, length));
    }

    function generatePublicAccessCode() {
        return generateAccessCode(9);
    }

    function generatePrivateAccessCode() {
        return generateAccessCode(24);
    }

    function normalizeAccessCode(accessCode, kind) {
        const normalized = String(accessCode || '').replace(/[\s-]/g, '').toUpperCase();
        const validLength = kind === 'private'
            ? normalized.length === 24
            : normalized.length === 9 || normalized.length === 24;
        if (!validLength || ![...normalized].every((character) => accessAlphabet.includes(character))) {
            throw new Error('Invalid access code');
        }
        return normalized;
    }

    async function hashAccessCode(accessCode, kind) {
        const digest = await cryptoProvider().subtle.digest(
            'SHA-256',
            encoder.encode(normalizeAccessCode(accessCode, kind))
        );
        return bytesToBase64Url(digest);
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
        const [ecdhKeyPair, ecdsaKeyPair, treeKey, accessCodeKey] = await Promise.all([
            subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey']),
            subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']),
            subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']),
            subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt'])
        ]);
        const [publicEcdhKey, publicEcdsaKey, ecdhPrivateKey, ecdsaPrivateKey, treeKeyEncoded, accessCodeKeyEncoded] = await Promise.all([
            exportKey('spki', ecdhKeyPair.publicKey),
            exportKey('spki', ecdsaKeyPair.publicKey),
            exportKey('pkcs8', ecdhKeyPair.privateKey),
            exportKey('pkcs8', ecdsaKeyPair.privateKey),
            exportKey('raw', treeKey),
            exportKey('raw', accessCodeKey)
        ]);
        return {
            ecdhKeyPair,
            ecdsaKeyPair,
            treeKey,
            accessCodeKey,
            publicEcdhKey,
            publicEcdsaKey,
            ecdhPrivateKey,
            ecdsaPrivateKey,
            treeKeyEncoded,
            accessCodeKeyEncoded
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

    async function wrapOwnerKeys({ accessCode, ecdhPrivateKey, ecdsaPrivateKey, treeKey, accessCodeKey }) {
        const wrapSaltBytes = randomBytes(16);
        const wrapSalt = bytesToBase64Url(wrapSaltBytes);
        const wrappingKey = await deriveWrappingKey(accessCode, wrapSalt);
        const bundle = {
            version: 1,
            ecdhPrivateKey: await exportKey('pkcs8', ecdhPrivateKey),
            ecdsaPrivateKey: await exportKey('pkcs8', ecdsaPrivateKey),
            treeKey: await exportKey('raw', treeKey),
            accessCodeKey: accessCodeKey ? await exportKey('raw', accessCodeKey) : undefined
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
        const imports = [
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
        ];
        if (bundle.accessCodeKey) {
            imports.push(subtle.importKey(
                'raw',
                base64UrlToBytes(bundle.accessCodeKey),
                { name: 'AES-GCM', length: 256 },
                false,
                ['encrypt', 'decrypt']
            ));
        }
        const [ecdhPrivateKey, ecdsaPrivateKey, treeKey, accessCodeKey] = await Promise.all(imports);
        return {
            ecdhPrivateKey,
            ecdsaPrivateKey,
            treeKey,
            treeKeyEncoded: bundle.treeKey,
            accessCodeKey: accessCodeKey || null,
            accessCodeKeyEncoded: bundle.accessCodeKey || null
        };
    }

    async function encryptAccessCode(accessCode, accessCodeKey, purpose) {
        const iv = randomBytes(12);
        const ciphertext = await cryptoProvider().subtle.encrypt(
            {
                name: 'AES-GCM',
                iv,
                additionalData: encoder.encode(`exchange-access-code-v1:${purpose}`)
            },
            accessCodeKey,
            encoder.encode(normalizeAccessCode(accessCode))
        );
        return { encrypted: bytesToBase64Url(ciphertext), iv: bytesToBase64Url(iv) };
    }

    async function decryptAccessCode({ encrypted, iv, accessCodeKey, purpose }) {
        const plaintext = await cryptoProvider().subtle.decrypt(
            {
                name: 'AES-GCM',
                iv: base64UrlToBytes(iv),
                additionalData: encoder.encode(`exchange-access-code-v1:${purpose}`)
            },
            accessCodeKey,
            base64UrlToBytes(encrypted)
        );
        return formatAccessCode(normalizeAccessCode(decoder.decode(plaintext)));
    }

    async function wrapTreeKey({ accessCode, treeKey }) {
        const wrapSaltBytes = randomBytes(16);
        const wrapSalt = bytesToBase64Url(wrapSaltBytes);
        const wrappingKey = await deriveWrappingKey(accessCode, wrapSalt);
        const wrapIvBytes = randomBytes(12);
        const treeKeyEncoded = await exportKey('raw', treeKey);
        const ciphertext = await cryptoProvider().subtle.encrypt(
            { name: 'AES-GCM', iv: wrapIvBytes },
            wrappingKey,
            encoder.encode(treeKeyEncoded)
        );
        return {
            wrappedTreeKey: bytesToBase64Url(ciphertext),
            publicWrapSalt: wrapSalt,
            publicWrapIv: bytesToBase64Url(wrapIvBytes)
        };
    }

    async function unwrapTreeKey({ accessCode, wrappedTreeKey, publicWrapSalt, publicWrapIv }) {
        const wrappingKey = await deriveWrappingKey(accessCode, publicWrapSalt);
        const plaintext = await cryptoProvider().subtle.decrypt(
            { name: 'AES-GCM', iv: base64UrlToBytes(publicWrapIv) },
            wrappingKey,
            base64UrlToBytes(wrappedTreeKey)
        );
        const treeKeyEncoded = decoder.decode(plaintext);
        const treeKey = await importTreeKey(treeKeyEncoded);
        return { treeKey, treeKeyEncoded };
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
        const publicAccessCode = generatePublicAccessCode();
        let privateAccessCode = generatePrivateAccessCode();
        while (privateAccessCode === publicAccessCode) {
            privateAccessCode = generatePrivateAccessCode();
        }
        const encryptedTree = await encryptTreePayload({
            ...payload,
            publicEcdhKey: material.publicEcdhKey,
            publicEcdsaKey: material.publicEcdsaKey
        }, material.treeKey);
        const [publicAccessCodeHash, privateAccessCodeHash, publicEncrypted, privateEncrypted, wrapped, wrappedTree] = await Promise.all([
            hashAccessCode(publicAccessCode, 'public'),
            hashAccessCode(privateAccessCode, 'private'),
            encryptAccessCode(publicAccessCode, material.accessCodeKey, 'public'),
            encryptAccessCode(privateAccessCode, material.accessCodeKey, 'private'),
            wrapOwnerKeys({
                accessCode: privateAccessCode,
                ecdhPrivateKey: material.ecdhKeyPair.privateKey,
                ecdsaPrivateKey: material.ecdsaKeyPair.privateKey,
                treeKey: material.treeKey,
                accessCodeKey: material.accessCodeKey
            }),
            wrapTreeKey({ accessCode: publicAccessCode, treeKey: material.treeKey })
        ]);
        const id = randomId(16);
        const ownerProof = await signChallenge(material.ecdsaKeyPair.privateKey, id);
        const record = {
            id,
            ...encryptedTree,
            publicEcdhKey: material.publicEcdhKey,
            publicEcdsaKey: material.publicEcdsaKey,
            publicAccessCodeHash,
            publicAccessCodeEncrypted: publicEncrypted.encrypted,
            publicAccessCodeIv: publicEncrypted.iv,
            privateAccessCodeHash,
            privateAccessCodeEncrypted: privateEncrypted.encrypted,
            privateAccessCodeIv: privateEncrypted.iv,
            wrappedTreeKey: wrappedTree.wrappedTreeKey,
            publicWrapSalt: wrappedTree.publicWrapSalt,
            publicWrapIv: wrappedTree.publicWrapIv,
            ...wrapped,
            ownerProof
        };
        return {
            id,
            accessCode: privateAccessCode,
            publicAccessCode,
            privateAccessCode,
            treeKey: material.treeKey,
            treeKeyEncoded: material.treeKeyEncoded,
            accessCodeKey: material.accessCodeKey,
            accessCodeKeyEncoded: material.accessCodeKeyEncoded,
            ecdhPrivateKey: material.ecdhKeyPair.privateKey,
            ecdsaPrivateKey: material.ecdsaKeyPair.privateKey,
            record
        };
    }

    async function encryptGift({ senderName, message, color, ribbonColor, shape }, recipientPublicKey) {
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
            shape,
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
        generatePublicAccessCode,
        generatePrivateAccessCode,
        normalizeAccessCode,
        formatAccessCode,
        hashAccessCode,
        bytesToBase64Url,
        base64UrlToBytes,
        randomId,
        generateOwnerMaterial,
        wrapOwnerKeys,
        unwrapOwnerKeys,
        encryptAccessCode,
        decryptAccessCode,
        wrapTreeKey,
        unwrapTreeKey,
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
