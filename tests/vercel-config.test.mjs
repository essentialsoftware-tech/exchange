import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const handlerSource = readFileSync(new URL('../api/index.js', import.meta.url), 'utf8');
const vercelConfig = JSON.parse(readFileSync(new URL('../vercel.json', import.meta.url), 'utf8'));

test('Vercel exposes the shared API through a fetch handler and API rewrite', () => {
    assert.match(handlerSource, /export default \{ fetch: handleRequest \};/);
    assert.match(handlerSource, /searchParams\.get\('__path'\)/);
    assert.deepStrictEqual(vercelConfig.rewrites[0], {
        source: '/api/:path*',
        destination: '/api?__path=:path*'
    });
    assert.deepStrictEqual(vercelConfig.rewrites[1], {
        source: '/:code',
        destination: '/gift.html'
    });
});
