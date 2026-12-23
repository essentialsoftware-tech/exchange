import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../js/app.js', import.meta.url), 'utf8');
const start = source.indexOf('async function shareTree(');
const end = source.indexOf('\nfunction toggleFullscreen', start);
assert(start >= 0 && end > start, 'shareTree source must be available');
const shareTreeSource = source.slice(start, end);

function makeContext(overrides = {}) {
    const calls = [];
    let context;
    context = vm.createContext({
        secureSession: { id: 'tree', publicAccessCode: 'ABCDEFGHJ', privateAccessCode: 'PRIVATE' },
        window: { location: { protocol: 'https:' } },
        URL,
        getStoredTreeId: () => null,
        unlockOwnerTree: async () => ({}),
        updateSecureTree: async () => calls.push('update'),
        createSecureSession: async (options) => {
            calls.push({ create: options });
            context.secureSession = { id: 'tree', publicAccessCode: 'ABCDEFGHJ', privateAccessCode: 'PRIVATE' };
        },
        getGiftUrl: () => new URL('https://exchange.test/ABCDEFGHJ'),
        getLocalGiftUrl: () => new URL('https://exchange.test/gift.html?tree=Local'),
        showToast: (message, type) => calls.push({ toast: { message, type } }),
        showPrivateAccessCode: async () => calls.push('private'),
        showDialog: (title, buildContent) => {
            calls.push({ dialog: title });
            buildContent({});
        },
        appendAccessCodeField: (...args) => calls.push({ field: args }),
        presentShareUrl: async (url) => calls.push({ shared: url }),
        ...overrides
    });
    vm.runInContext(shareTreeSource, context);
    return { context, calls };
}

test('public URL action shows the URL without native sharing', async () => {
    const { context, calls } = makeContext();
    await context.shareTree({ showUrl: true });
    assert(calls.some((call) => call.dialog === 'URL pública del árbol'));
    const field = calls.find((call) => call.field);
    assert.strictEqual(field.field[2], 'https://exchange.test/ABCDEFGHJ');
    assert(!calls.some((call) => call.shared));
});

test('private action shows owner recovery without showing the public share dialog', async () => {
    const { context, calls } = makeContext();
    await context.shareTree({ showPrivate: true });
    assert(calls.includes('private'));
    assert(!calls.some((call) => call.dialog || call.shared));
});

test('new secure sessions do not open recovery when an action button is used', async () => {
    const { context, calls } = makeContext({ secureSession: null });
    await context.shareTree({ showUrl: true });
    const creation = calls.find((call) => call.create);
    assert.strictEqual(creation.create.showRecovery, false);
});

test('server failures never fall back to a local sharing URL', async () => {
    for (const protocol of ['http:', 'https:']) {
        let localFallbackUsed = false;
        const { context, calls } = makeContext({
            secureSession: null,
            window: { location: { protocol } },
            createSecureSession: async () => {
                throw new Error('Server unavailable');
            },
            getLocalGiftUrl: () => {
                localFallbackUsed = true;
                return new URL('https://exchange.test/gift.html?tree=Local');
            }
        });

        await context.shareTree({ showUrl: true });

        assert.strictEqual(localFallbackUsed, false);
        assert(!calls.some((call) => call.dialog || call.shared));
        assert(calls.some((call) => call.toast?.type === 'error' && /No se pudo guardar en el servidor/.test(call.toast.message)));
    }
});
