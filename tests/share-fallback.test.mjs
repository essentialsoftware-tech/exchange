import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const start = source.indexOf('async function shareTree()');
const end = source.indexOf('\nfunction toggleFullscreen', start);
assert(start >= 0 && end > start, 'shareTree source must be available');
const shareTreeSource = source.slice(start, end);

function makeContext() {
    const shared = [];
    const toasts = [];
    const context = vm.createContext({
        secureSession: null,
        window: { location: { protocol: 'https:' } },
        URL,
        getStoredTreeId: () => null,
        createSecureSession: async () => {
            throw new Error('Server unavailable');
        },
        updateSecureTree: async () => {},
        unlockOwnerTree: async () => null,
        getGiftUrl: () => {
            throw new Error('Secure URL should not be used after a fallback');
        },
        getLocalGiftUrl: () => new URL('https://exchange.test/gift.html?tree=Local'),
        presentShareUrl: async (url) => shared.push(url),
        showToast: (message, type) => toasts.push({ message, type })
    });
    vm.runInContext(shareTreeSource, context);
    return { context, shared, toasts };
}

test('a new tree uses the local sharing fallback without an error toast on HTTPS', async () => {
    const { context, shared, toasts } = makeContext();
    await context.shareTree();
    assert.deepStrictEqual(shared, ['https://exchange.test/gift.html?tree=Local']);
    assert.strictEqual(toasts.length, 1);
    assert.strictEqual(toasts[0].type, 'info');
    assert.match(toasts[0].message, /modo local/);
    assert(!toasts.some((toast) => toast.type === 'error'));
});

test('an existing secure tree still requires owner recovery instead of falling back', async () => {
    const { context, shared, toasts } = makeContext();
    context.secureSession = { id: 'tree-id' };
    context.updateSecureTree = async () => {
        throw new Error('Update failed');
    };
    await context.shareTree();
    assert.deepStrictEqual(shared, []);
    assert.strictEqual(toasts.length, 1);
    assert.strictEqual(toasts[0].type, 'error');
    assert.match(toasts[0].message, /código privado/);
});
