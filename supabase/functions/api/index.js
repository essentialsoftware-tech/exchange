const encoder = new TextEncoder();
const sessionDuration = 60 * 60 * 1000;
const challengeDuration = 5 * 60 * 1000;
const accessAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function canOpenGifts(now = new Date()) {
    const month = now.getUTCMonth();
    const day = now.getUTCDate();
    return (month === 11 && day === 25) || (month === 0 && day === 6);
}

const corsHeaders = {
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'Content-Type, Authorization',
    'access-control-allow-methods': 'GET, POST, PUT, OPTIONS'
};

function jsonResponse(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'content-type': 'application/json; charset=utf-8',
            ...corsHeaders
        }
    });
}

function errorResponse(message, status = 400) {
    return jsonResponse({ error: message }, status);
}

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
    return encodeBase64Url(crypto.getRandomValues(new Uint8Array(byteLength)));
}

function validId(value) {
    return typeof value === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(value);
}

function validText(value, maximum = 100000) {
    return typeof value === 'string' && value.length >= 8 && value.length <= maximum && /^[A-Za-z0-9_-]+$/.test(value);
}

function validAccessCodeHash(value) {
    return typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
}

function normalizeAccessCode(accessCode) {
    const normalized = String(accessCode || '').replace(/[\s-]/g, '').toUpperCase();
    if (normalized.length !== 24 || ![...normalized].every((character) => accessAlphabet.includes(character))) {
        throw new Error('Invalid access code');
    }
    return normalized;
}

async function hashAccessCode(accessCode) {
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(normalizeAccessCode(accessCode)));
    return encodeBase64Url(digest);
}

async function requestedAccessCodeHash(body, kind) {
    if (!body || typeof body !== 'object') {
        throw new Error('Missing access code');
    }
    const hashKeys = kind === 'public'
        ? ['publicCodeHash', 'publicAccessCodeHash']
        : ['privateCodeHash', 'privateAccessCodeHash'];
    for (const key of hashKeys) {
        if (body[key] !== undefined) {
            if (!validAccessCodeHash(body[key])) {
                throw new Error('Invalid access code hash');
            }
            return body[key];
        }
    }
    const codeKeys = kind === 'public'
        ? ['publicCode', 'publicAccessCode', 'code', 'accessCode']
        : ['privateCode', 'privateAccessCode', 'code', 'accessCode'];
    for (const key of codeKeys) {
        if (typeof body[key] === 'string' && body[key]) {
            return hashAccessCode(body[key]);
        }
    }
    throw new Error('Missing access code');
}

function validTreeInput(body) {
    return body && validId(body.id) && validText(body.treeCiphertext) && validText(body.treeIv, 128) &&
        validText(body.publicEcdhKey, 4096) && validText(body.publicEcdsaKey, 4096) &&
        validAccessCodeHash(body.publicAccessCodeHash) && validText(body.publicAccessCodeEncrypted) &&
        validText(body.publicAccessCodeIv, 128) && validAccessCodeHash(body.privateAccessCodeHash) &&
        validText(body.privateAccessCodeEncrypted) && validText(body.privateAccessCodeIv, 128) &&
        validText(body.wrappedTreeKey) && validText(body.publicWrapSalt, 128) && validText(body.publicWrapIv, 128) &&
        validText(body.wrappedOwnerKeys) && validText(body.wrapSalt, 128) && validText(body.wrapIv, 128) &&
        validText(body.ownerProof, 1024);
}

function mapTree(row) {
    return {
        id: row.id,
        treeCiphertext: row.tree_ciphertext,
        treeIv: row.tree_iv,
        publicEcdhKey: row.public_ecdh_key,
        publicEcdsaKey: row.public_ecdsa_key,
        publicAccessCodeHash: row.public_access_code_hash,
        publicAccessCodeEncrypted: row.public_access_code_encrypted,
        publicAccessCodeIv: row.public_access_code_iv,
        privateAccessCodeHash: row.private_access_code_hash,
        privateAccessCodeEncrypted: row.private_access_code_encrypted,
        privateAccessCodeIv: row.private_access_code_iv,
        wrappedTreeKey: row.wrapped_tree_key,
        publicWrapSalt: row.public_wrap_salt,
        publicWrapIv: row.public_wrap_iv,
        wrappedOwnerKeys: row.wrapped_owner_keys,
        wrapSalt: row.wrap_salt,
        wrapIv: row.wrap_iv,
        createdAt: row.created_at,
        updatedAt: row.updated_at
    };
}

function mapPublicTree(row) {
    return {
        id: row.id,
        treeCiphertext: row.tree_ciphertext,
        treeIv: row.tree_iv,
        publicEcdhKey: row.public_ecdh_key,
        publicEcdsaKey: row.public_ecdsa_key,
        wrappedTreeKey: row.wrapped_tree_key,
        publicWrapSalt: row.public_wrap_salt,
        publicWrapIv: row.public_wrap_iv,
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

async function readJson(request) {
    const text = await request.text();
    if (text.length > 200000) {
        throw new Error('Request too large');
    }
    return JSON.parse(text);
}

async function dbRequest(path, options = {}) {
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) {
        throw new Error('Supabase environment is not configured');
    }
    const response = await fetch(`${url}/rest/v1/${path}`, {
        method: options.method || 'GET',
        headers: {
            apikey: key,
            Authorization: `Bearer ${key}`,
            'Content-Type': 'application/json',
            ...options.headers
        },
        body: options.body
    });
    const text = await response.text();
    let data = null;
    if (text) {
        try {
            data = JSON.parse(text);
        } catch (error) {
            data = text;
        }
    }
    if (!response.ok) {
        throw new Error(`Database request failed (${response.status})`);
    }
    return data;
}

async function selectOne(table, query) {
    const rows = await dbRequest(`${table}?${query}&select=*`);
    return Array.isArray(rows) && rows.length ? rows[0] : null;
}

async function selectRows(table, query) {
    const rows = await dbRequest(`${table}?${query}&select=*`);
    return Array.isArray(rows) ? rows : [];
}

async function insertRow(table, row) {
    const result = await dbRequest(table, {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(row)
    });
    return Array.isArray(result) ? result[0] : result;
}

async function updateRow(table, query, row) {
    const result = await dbRequest(`${table}?${query}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(row)
    });
    return Array.isArray(result) ? result : [];
}

async function deleteRow(table, query) {
    await dbRequest(`${table}?${query}`, { method: 'DELETE' });
}

async function getTreeRow(id) {
    return selectOne('trees', `id=eq.${encodeURIComponent(id)}`);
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

async function verifySignature(publicKey, data, signature) {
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

async function createSession(treeId) {
    const token = randomId(32);
    const tokenHash = await hashToken(token);
    const expiresAt = Date.now() + sessionDuration;
    await insertRow('sessions', {
        token_hash: tokenHash,
        tree_id: treeId,
        expires_at: expiresAt
    });
    return { token, expiresAt };
}

async function requireSession(request, treeId) {
    const authorization = request.headers.get('authorization') || '';
    if (!authorization.startsWith('Bearer ')) {
        return false;
    }
    const tokenHash = await hashToken(authorization.slice(7));
    const session = await selectOne('sessions', `token_hash=eq.${encodeURIComponent(tokenHash)}`);
    return Boolean(session && session.tree_id === treeId && Number(session.expires_at) > Date.now());
}

async function createTree(request) {
    let body;
    try {
        body = await readJson(request);
    } catch (error) {
        return errorResponse('Invalid JSON');
    }
    if (!validTreeInput(body)) {
        return errorResponse('Invalid encrypted tree payload');
    }
    if (body.publicAccessCodeHash === body.privateAccessCodeHash) {
        return errorResponse('Public and private access codes must be different');
    }
    if (!await verifySignature(body.publicEcdsaKey, body.id, body.ownerProof)) {
        return errorResponse('Invalid owner proof');
    }
    const now = new Date().toISOString();
    await insertRow('trees', {
        id: body.id,
        tree_ciphertext: body.treeCiphertext,
        tree_iv: body.treeIv,
        public_ecdh_key: body.publicEcdhKey,
        public_ecdsa_key: body.publicEcdsaKey,
        public_access_code_hash: body.publicAccessCodeHash,
        public_access_code_encrypted: body.publicAccessCodeEncrypted,
        public_access_code_iv: body.publicAccessCodeIv,
        private_access_code_hash: body.privateAccessCodeHash,
        private_access_code_encrypted: body.privateAccessCodeEncrypted,
        private_access_code_iv: body.privateAccessCodeIv,
        wrapped_tree_key: body.wrappedTreeKey,
        public_wrap_salt: body.publicWrapSalt,
        public_wrap_iv: body.publicWrapIv,
        wrapped_owner_keys: body.wrappedOwnerKeys,
        wrap_salt: body.wrapSalt,
        wrap_iv: body.wrapIv,
        created_at: now,
        updated_at: now
    });
    const session = await createSession(body.id);
    return jsonResponse({ id: body.id, ownerToken: session.token, expiresAt: session.expiresAt }, 201);
}

async function getTree(id) {
    const row = await getTreeRow(id);
    if (!row) {
        return errorResponse('Tree not found', 404);
    }
    return jsonResponse(mapPublicTree(row));
}

async function unlockTree(request) {
    let body;
    try {
        body = await readJson(request);
    } catch (error) {
        return errorResponse('Invalid JSON');
    }
    let privateCodeHash;
    try {
        privateCodeHash = await requestedAccessCodeHash(body, 'private');
    } catch (error) {
        return errorResponse('Invalid private access code', 401);
    }
    const row = await selectOne(
        'trees',
        `private_access_code_hash=eq.${encodeURIComponent(privateCodeHash)}`
    );
    if (!row || row.private_access_code_hash !== privateCodeHash) {
        return errorResponse('Invalid private access code', 401);
    }
    return jsonResponse(mapTree(row));
}

async function resolvePublicTree(request) {
    let body;
    try {
        body = await readJson(request);
    } catch (error) {
        return errorResponse('Invalid JSON');
    }
    let publicCodeHash;
    try {
        publicCodeHash = await requestedAccessCodeHash(body, 'public');
    } catch (error) {
        return errorResponse('Invalid public access code', 401);
    }
    const row = await selectOne(
        'trees',
        `public_access_code_hash=eq.${encodeURIComponent(publicCodeHash)}`
    );
    if (!row || row.public_access_code_hash !== publicCodeHash) {
        return errorResponse('Invalid public access code', 404);
    }
    return jsonResponse(mapPublicTree(row));
}

async function updateTree(request, id) {
    if (!await requireSession(request, id)) {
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
    const rows = await updateRow('trees', `id=eq.${encodeURIComponent(id)}`, {
        tree_ciphertext: body.treeCiphertext,
        tree_iv: body.treeIv,
        updated_at: new Date().toISOString()
    });
    if (!rows.length) {
        return errorResponse('Tree not found', 404);
    }
    return jsonResponse({ ok: true });
}

async function createChallenge(id) {
    if (!await getTreeRow(id)) {
        return errorResponse('Tree not found', 404);
    }
    const challengeId = randomId(16);
    const nonce = randomId(32);
    const expiresAt = Date.now() + challengeDuration;
    await insertRow('challenges', {
        id: challengeId,
        tree_id: id,
        nonce,
        expires_at: expiresAt
    });
    return jsonResponse({ challengeId, nonce, expiresAt }, 201);
}

async function verifyChallenge(request, id) {
    let body;
    try {
        body = await readJson(request);
    } catch (error) {
        return errorResponse('Invalid JSON');
    }
    if (!body || typeof body.challengeId !== 'string' || !validText(body.signature, 1024)) {
        return errorResponse('Invalid challenge response');
    }
    const challenge = await selectOne(
        'challenges',
        `id=eq.${encodeURIComponent(body.challengeId)}&tree_id=eq.${encodeURIComponent(id)}`
    );
    if (!challenge || Number(challenge.expires_at) <= Date.now()) {
        return errorResponse('Invalid or expired challenge', 401);
    }
    const tree = await getTreeRow(id);
    if (!tree) {
        return errorResponse('Tree not found', 404);
    }
    const valid = await verifySignature(tree.public_ecdsa_key, challenge.nonce, body.signature);
    await deleteRow('challenges', `id=eq.${encodeURIComponent(challenge.id)}`);
    if (!valid) {
        return errorResponse('Invalid signature', 401);
    }
    const session = await createSession(id);
    return jsonResponse({ token: session.token, expiresAt: session.expiresAt });
}

async function listGifts(request, id) {
    if (!await requireSession(request, id)) {
        return errorResponse('Unauthorized', 401);
    }
    if (!canOpenGifts()) {
        return errorResponse('Gifts can be opened on December 25 and January 6', 403);
    }
    const rows = await selectRows('gifts', `tree_id=eq.${encodeURIComponent(id)}&order=created_at.asc`);
    return jsonResponse({ gifts: rows.map(mapGift) });
}

async function createGift(request) {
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
    let publicCodeHash;
    try {
        publicCodeHash = await requestedAccessCodeHash(body, 'public');
    } catch (error) {
        return errorResponse('Invalid public access code', 401);
    }
    const tree = await getTreeRow(body.treeId);
    if (!tree) {
        return errorResponse('Tree not found', 404);
    }
    if (!tree.public_access_code_hash || tree.public_access_code_hash !== publicCodeHash) {
        return errorResponse('Invalid public access code', 401);
    }
    const id = randomId(16);
    const createdAt = new Date().toISOString();
    await insertRow('gifts', {
        id,
        tree_id: body.treeId,
        ephemeral_public_key: body.ephemeralPublicKey,
        ciphertext: body.ciphertext,
        iv: body.iv,
        created_at: createdAt
    });
    return jsonResponse({ id, createdAt }, 201);
}

async function handleRequest(request) {
    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: corsHeaders });
    }
    const url = new URL(request.url);
    let path = url.pathname;
    const functionPrefix = '/functions/v1/api';
    if (path.startsWith(functionPrefix)) {
        path = path.slice(functionPrefix.length) || '/';
    }
    if (path.startsWith('/api/')) {
        path = path.slice(4);
    }

    try {
        if (path === '/health' && request.method === 'GET') {
            return jsonResponse({ ok: true });
        }
        if (path === '/trees' && request.method === 'POST') {
            return await createTree(request);
        }
        if ((path === '/gift-context' || path === '/trees/resolve') && request.method === 'POST') {
            return await resolvePublicTree(request);
        }
        if (path === '/trees/unlock' && request.method === 'POST') {
            return await unlockTree(request);
        }
        if (path === '/gifts' && request.method === 'POST') {
            return await createGift(request);
        }
        const match = path.match(/^\/trees\/([A-Za-z0-9_-]+)(?:\/(challenge|verify|gifts))?$/);
        if (!match) {
            return errorResponse('Not found', 404);
        }
        const [, id, action] = match;
        if (!action && request.method === 'GET') {
            return await getTree(id);
        }
        if (!action && request.method === 'PUT') {
            return await updateTree(request, id);
        }
        if (action === 'challenge' && request.method === 'POST') {
            return await createChallenge(id);
        }
        if (action === 'verify' && request.method === 'POST') {
            return await verifyChallenge(request, id);
        }
        if (action === 'gifts' && request.method === 'GET') {
            return await listGifts(request, id);
        }
        return errorResponse('Not found', 404);
    } catch (error) {
        return errorResponse('Request failed', 500);
    }
}

if (typeof Deno !== 'undefined') {
    Deno.serve(handleRequest);
}
