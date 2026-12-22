import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const handlerSource = readFileSync(new URL('../api/index.js', import.meta.url), 'utf8');
const clientSource = readFileSync(new URL('../js/api.js', import.meta.url), 'utf8');
const vercelConfig = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));
const routes = ['trees', 'tree', 'gifts', 'gift-context', 'unlock', 'challenge', 'verify', 'health'];

test('Vercel exposes explicit API endpoints without a dynamic API rewrite', () => {
    assert.match(handlerSource, /export default \{ fetch: handleRequest \};/);
    assert.strictEqual(vercelConfig.rewrites.some((rewrite) => rewrite.source.startsWith('/api')), false);
    for (const route of routes) {
        assert(existsSync(new URL(`../api/${route}.js`, import.meta.url)), `Missing api/${route}.js`);
    }
    assert.deepStrictEqual(vercelConfig.rewrites[0], {
        source: '/:code',
        destination: '/gift.html'
    });
});

test('frontend uses the explicit GET and POST endpoints', () => {
    assert.match(clientSource, /\/tree\?id=/);
    assert.match(clientSource, /\/gifts\?treeId=/);
    assert.match(clientSource, /request\('\/unlock'/);
    assert.match(clientSource, /\/challenge\?treeId=/);
    assert.match(clientSource, /\/verify\?treeId=/);
    assert.doesNotMatch(clientSource, /\/trees\/\$\{encodeURIComponent\(id\)\}/);
});
