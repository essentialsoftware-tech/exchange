const encoder = new TextEncoder();
const sessionDuration = 60 * 60 * 1000;
const challengeDuration = 5 * 60 * 1000;

function encodeBase64Url(buffer) {
    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (const byte of bytes) {
        binary += String.fromCharCode(byte);
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function decodeBase64Url(value) {
    if (typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) {
        throw new Error('Invalid encoding');
    }
    const base64 = value.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const binary = atob(padded);
    return Uint8Array.from(binary, (character) => character.charCodeAt(0));
}

function randomId(byteLength = 16) {
    const bytes = crypto.getRandomValues(new Uint8Array(byteLength));
    return encodeBase64Url(bytes);
}

function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'content-type': 'application/json; charset=utf-8',
            'access-control-allow-origin': '*',
            'access-control-allow-headers': 'Content-Type, Authorization',
            'access-control-allow-methods': 'GET, POST, PUT, OPTIONS'
        }
    });
}

function errorResponse(message, status = 400) {
    return jsonResponse({ error: message }, status);
}

async function readJson(request) {
    const text = await request.text();
    if (text.length > 200000) {
        throw new Error('Request too large');
    }
    return JSON.parse(text);
}

function validId(value) {
    return typeof value === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(value);
}

function validText(value, maximum = 100000) {
    return typeof value === 'string' && value.length >= 8 && value.length <= maximum && /^[A-Za-z0-9_-]+$/.test(value);
}

function validTreeInput(body) {
    return body && validId(body.id) && validText(body.treeCiphertext) && validText(body.treeIv, 128) &&
        validText(body.publicEcdhKey, 4096) && validText(body.publicEcdsaKey, 4096) &&
        validText(body.wrappedOwnerKeys) && validText(body.wrapSalt, 128) &&
        validText(body.wrapIv, 128) && validText(body.ownerProof, 1024);
}

function mapTree(row) {
    return {
        id: row.id,
        treeCiphertext: row.tree_ciphertext,
        treeIv: row.tree_iv,
        publicEcdhKey: row.public_ecdh_key,
        publicEcdsaKey: row.public_ecdsa_key,
        wrappedOwnerKeys: row.wrapped_owner_keys,
        wrapSalt: row.wrap_salt,
        wrapIv: row.wrap_iv,
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

function mapGift(row) {
    return {
        id: row.id,
        treeId: row.tree_id,
        ephemeralPublicKey: row.ephemeral_public_key,
        ciphertext: row.ciphertext,
        iv: row.iv,
        createdAt: row.created_at
    };
}

async function getTreeRow(env, id) {
    return env.DB.prepare('SELECT * FROM trees WHERE id = ?').bind(id).first();
}

async function importEcdsaPublicKey(encoded) {
    return crypto.subtle.importKey(
        'spki',
        decodeBase64Url(encoded),
        { name: 'ECDSA', namedCurve: 'P-256' },
        false,
        ['verify']
    );
}

export async function verifySignature(publicKey, data, signature) {
    try {
        const key = await importEcdsaPublicKey(publicKey);
        return await crypto.subtle.verify(
            { name: 'ECDSA', hash: 'SHA-256' },
            key,
            decodeBase64Url(signature),
            encoder.encode(data)
        );
    } catch (error) {
        return false;
    }
}

async function hashToken(token) {
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(token));
    return encodeBase64Url(digest);
}

async function createSession(env, treeId) {
    const token = randomId(32);
    const tokenHash = await hashToken(token);
    const expiresAt = Date.now() + sessionDuration;
    await env.DB.prepare('INSERT INTO sessions (token_hash, tree_id, expires_at) VALUES (?, ?, ?)')
        .bind(tokenHash, treeId, expiresAt)
        .run();
    return { token, expiresAt };
}

async function requireSession(request, env, treeId) {
    const authorization = request.headers.get('authorization') || '';
    if (!authorization.startsWith('Bearer ')) {
        return false;
    }
    const token = authorization.slice(7);
    const tokenHash = await hashToken(token);
    const session = await env.DB.prepare('SELECT tree_id, expires_at FROM sessions WHERE token_hash = ?')
        .bind(tokenHash)
        .first();
    return Boolean(session && session.tree_id === treeId && Number(session.expires_at) > Date.now());
}

async function createTree(request, env) {
    let body;
    try {
        body = await readJson(request);
    } catch (error) {
        return errorResponse('Invalid JSON');
    }
    if (!validTreeInput(body)) {
        return errorResponse('Invalid encrypted tree payload');
    }
    if (!await verifySignature(body.publicEcdsaKey, body.id, body.ownerProof)) {
        return errorResponse('Invalid owner proof');
    }
    const now = new Date().toISOString();
    await env.DB.prepare(`INSERT INTO trees
        (id, tree_ciphertext, tree_iv, public_ecdh_key, public_ecdsa_key, wrapped_owner_keys, wrap_salt, wrap_iv, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(body.id, body.treeCiphertext, body.treeIv, body.publicEcdhKey, body.publicEcdsaKey,
            body.wrappedOwnerKeys, body.wrapSalt, body.wrapIv, now, now)
        .run();
    const session = await createSession(env, body.id);
    return jsonResponse({ id: body.id, ownerToken: session.token, expiresAt: session.expiresAt }, 201);
}

async function getTree(request, env, id) {
    const row = await getTreeRow(env, id);
    if (!row) {
        return errorResponse('Tree not found', 404);
    }
    return jsonResponse(mapTree(row));
}

async function updateTree(request, env, id) {
    if (!await requireSession(request, env, id)) {
        return errorResponse('Unauthorized', 401);
    }
    let body;
    try {
        body = await readJson(request);
    } catch (error) {
        return errorResponse('Invalid JSON');
    }
    if (!body || !validText(body.treeCiphertext) || !validText(body.treeIv, 128)) {
        return errorResponse('Invalid encrypted tree payload');
    }
    const result = await env.DB.prepare('UPDATE trees SET tree_ciphertext = ?, tree_iv = ?, updated_at = ? WHERE id = ?')
        .bind(body.treeCiphertext, body.treeIv, new Date().toISOString(), id)
        .run();
    if (!result.meta.changes) {
        return errorResponse('Tree not found', 404);
    }
    return jsonResponse({ ok: true });
}

async function createChallenge(request, env, id) {
    if (!await getTreeRow(env, id)) {
        return errorResponse('Tree not found', 404);
    }
    const challengeId = randomId(16);
    const nonce = randomId(32);
    const expiresAt = Date.now() + challengeDuration;
    await env.DB.prepare('INSERT INTO challenges (id, tree_id, nonce, expires_at) VALUES (?, ?, ?, ?)')
        .bind(challengeId, id, nonce, expiresAt)
        .run();
    return jsonResponse({ challengeId, nonce, expiresAt }, 201);
}

async function verifyChallenge(request, env, id) {
    let body;
    try {
        body = await readJson(request);
    } catch (error) {
        return errorResponse('Invalid JSON');
    }
    if (!body || typeof body.challengeId !== 'string' || !validText(body.signature, 1024)) {
        return errorResponse('Invalid challenge response');
    }
    const challenge = await env.DB.prepare('SELECT * FROM challenges WHERE id = ? AND tree_id = ?')
        .bind(body.challengeId, id)
        .first();
    if (!challenge || Number(challenge.expires_at) <= Date.now()) {
        return errorResponse('Invalid or expired challenge', 401);
    }
    const tree = await getTreeRow(env, id);
    if (!tree) {
        return errorResponse('Tree not found', 404);
    }
    const valid = await verifySignature(tree.public_ecdsa_key, challenge.nonce, body.signature);
    await env.DB.prepare('DELETE FROM challenges WHERE id = ?').bind(challenge.id).run();
    if (!valid) {
        return errorResponse('Invalid signature', 401);
    }
    const session = await createSession(env, id);
    return jsonResponse({ token: session.token, expiresAt: session.expiresAt });
}

async function listGifts(request, env, id) {
    if (!await requireSession(request, env, id)) {
        return errorResponse('Unauthorized', 401);
    }
    const rows = await env.DB.prepare('SELECT * FROM gifts WHERE tree_id = ? ORDER BY created_at ASC').bind(id).all();
    return jsonResponse({ gifts: rows.results.map(mapGift) });
}

async function createGift(request, env) {
    let body;
    try {
        body = await readJson(request);
    } catch (error) {
        return errorResponse('Invalid JSON');
    }
    if (!body || !validId(body.treeId) || !validText(body.ephemeralPublicKey, 4096) ||
        !validText(body.ciphertext) || !validText(body.iv, 128)) {
        return errorResponse('Invalid encrypted gift payload');
    }
    if (!await getTreeRow(env, body.treeId)) {
        return errorResponse('Tree not found', 404);
    }
    const id = randomId(16);
    const createdAt = new Date().toISOString();
    await env.DB.prepare('INSERT INTO gifts (id, tree_id, ephemeral_public_key, ciphertext, iv, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(id, body.treeId, body.ephemeralPublicKey, body.ciphertext, body.iv, createdAt)
        .run();
    return jsonResponse({ id, createdAt }, 201);
}

export default {
    async fetch(request, env) {
        if (request.method === 'OPTIONS') {
            return new Response(null, {
                status: 204,
                headers: {
                    'access-control-allow-origin': '*',
                    'access-control-allow-headers': 'Content-Type, Authorization',
                    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS'
                }
            });
        }

        const url = new URL(request.url);
        const path = url.pathname;
        try {
            if (path === '/api/health' && request.method === 'GET') {
                return jsonResponse({ ok: true });
            }
            if (path === '/api/trees' && request.method === 'POST') {
                return await createTree(request, env);
            }
            if (path === '/api/gifts' && request.method === 'POST') {
                return await createGift(request, env);
            }

            const match = path.match(/^\/api\/trees\/([A-Za-z0-9_-]+)(?:\/(challenge|verify|gifts))?$/);
            if (!match) {
                return errorResponse('Not found', 404);
            }
            const [, id, action] = match;
            if (!action && request.method === 'GET') {
                return await getTree(request, env, id);
            }
            if (!action && request.method === 'PUT') {
                return await updateTree(request, env, id);
            }
            if (action === 'challenge' && request.method === 'POST') {
                return await createChallenge(request, env, id);
            }
            if (action === 'verify' && request.method === 'POST') {
                return await verifyChallenge(request, env, id);
            }
            if (action === 'gifts' && request.method === 'GET') {
                return await listGifts(request, env, id);
            }
            return errorResponse('Not found', 404);
        } catch (error) {
            return errorResponse('Request failed', 500);
        }
    }
};
