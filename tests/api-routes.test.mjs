import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function loadRoute(name, mocks) {
    let source = readFileSync(new URL(`../api/${name}.js`, import.meta.url), 'utf8');
    source = source.replace(/import \{([^}]+)\} from '\.\/index\.js';/, 'const {$1} = globalThis;');
    source = source.replace('export default { fetch };', 'globalThis.routeHandler = fetch;');
    const context = vm.createContext({ URL, Request, Response, JSON, console, ...mocks });
    vm.runInContext(source, context);
    return context.routeHandler;
}

function setup(name) {
    const calls = [];
    const record = (handlerName) => async (...args) => {
        calls.push({ name: handlerName, args });
        return new Response('{}', { status: 200 });
    };
    const mocks = {
        createTree: record('createTree'),
        getTree: record('getTree'),
        unlockTree: record('unlockTree'),
        resolvePublicTree: record('resolvePublicTree'),
        updateTree: record('updateTree'),
        createChallenge: record('createChallenge'),
        verifyChallenge: record('verifyChallenge'),
        listGifts: record('listGifts'),
        createGift: record('createGift'),
        errorResponse: (message, status = 400) => new Response(JSON.stringify({ error: message }), { status }),
        jsonResponse: (data, status = 200) => new Response(JSON.stringify(data), { status })
    };
    return { handler: loadRoute(name, mocks), calls };
}

test('tree endpoints dispatch POST, GET and PUT with the tree id', async () => {
    let { handler, calls } = setup('trees');
    let response = await handler(new Request('https://vercel.test/api/trees', { method: 'POST', body: '{}' }));
    assert.strictEqual(response.status, 200);
    assert.deepStrictEqual(calls.map((call) => call.name), ['createTree']);

    ({ handler, calls } = setup('trees'));
    response = await handler(new Request('https://vercel.test/api/trees'));
    assert.strictEqual(response.status, 405);
    assert.strictEqual(calls.length, 0);

    ({ handler, calls } = setup('tree'));
    response = await handler(new Request('https://vercel.test/api/tree?id=abc'));
    assert.strictEqual(calls[0].name, 'getTree');
    assert.strictEqual(calls[0].args[0], 'abc');

    ({ handler, calls } = setup('tree'));
    response = await handler(new Request('https://vercel.test/api/tree?id=abc', { method: 'PUT', body: '{}' }));
    assert.strictEqual(calls[0].name, 'updateTree');
    assert.strictEqual(calls[0].args[1], 'abc');

    ({ handler, calls } = setup('tree'));
    response = await handler(new Request('https://vercel.test/api/tree'));
    assert.strictEqual(response.status, 400);
    assert.strictEqual(calls.length, 0);
});

test('gift endpoints dispatch POST and GET with treeId', async () => {
    let { handler, calls } = setup('gifts');
    await handler(new Request('https://vercel.test/api/gifts', { method: 'POST', body: '{}' }));
    assert.deepStrictEqual(calls.map((call) => call.name), ['createGift']);

    ({ handler, calls } = setup('gifts'));
    await handler(new Request('https://vercel.test/api/gifts?treeId=abc'));
    assert.strictEqual(calls[0].name, 'listGifts');
    assert.strictEqual(calls[0].args[1], 'abc');

    ({ handler, calls } = setup('gifts'));
    const response = await handler(new Request('https://vercel.test/api/gifts'));
    assert.strictEqual(response.status, 400);
    assert.strictEqual(calls.length, 0);
});

test('owner and gift-context endpoints use their explicit routes', async () => {
    const cases = [
        ['gift-context', 'https://vercel.test/api/gift-context', 'resolvePublicTree'],
        ['unlock', 'https://vercel.test/api/unlock', 'unlockTree'],
        ['challenge', 'https://vercel.test/api/challenge?treeId=abc', 'createChallenge'],
        ['verify', 'https://vercel.test/api/verify?treeId=abc', 'verifyChallenge']
    ];
    for (const [route, url, expected] of cases) {
        const { handler, calls } = setup(route);
        await handler(new Request(url, { method: 'POST', body: '{}' }));
        assert.strictEqual(calls[0].name, expected, route);
        if (route === 'challenge') assert.strictEqual(calls[0].args[0], 'abc');
        if (route === 'verify') assert.strictEqual(calls[0].args[1], 'abc');
    }
});

test('health endpoint answers GET and rejects other methods', async () => {
    const { handler } = setup('health');
    const response = await handler(new Request('https://vercel.test/api/health'));
    assert.deepStrictEqual(await response.json(), { ok: true });
    const rejected = await handler(new Request('https://vercel.test/api/health', { method: 'POST' }));
    assert.strictEqual(rejected.status, 405);
});
