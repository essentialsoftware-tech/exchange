import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/api.js', import.meta.url), 'utf8');

function loadApi(response) {
    const context = vm.createContext({
        fetch: async () => response,
        Response,
        JSON,
        console
    });
    vm.runInContext(source, context);
    return context.ExchangeApi;
}

test('API client rejects HTML responses instead of accepting an empty session', async () => {
    const api = loadApi(new Response('<html>login</html>', { status: 200 }));
    await assert.rejects(api.createTree({}), (error) => {
        assert.strictEqual(error.status, 200);
        assert.match(error.message, /invalid JSON/);
        return true;
    });
});

test('API client preserves JSON error messages and statuses', async () => {
    const api = loadApi(new Response(JSON.stringify({ error: 'Database unavailable' }), { status: 503 }));
    await assert.rejects(api.createTree({}), (error) => {
        assert.strictEqual(error.status, 503);
        assert.strictEqual(error.message, 'Database unavailable');
        return true;
    });
});

test('API client returns valid JSON sessions', async () => {
    const api = loadApi(new Response(JSON.stringify({ ownerToken: 'token' }), { status: 201 }));
    const result = await api.createTree({});
    assert.strictEqual(result.ownerToken, 'token');
});
