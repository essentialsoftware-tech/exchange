(() => {
    const form = document.getElementById('giftForm');
    if (!form) {
        return;
    }

    const nameInput = document.getElementById('giftName');
    const messageInput = document.getElementById('giftMessage');
    const colorInput = document.getElementById('giftColor');
    const ribbonInput = document.getElementById('giftRibbon');
    const sizeInput = document.getElementById('giftSize');
    const messageCount = document.getElementById('messageCount');
    const confirmation = document.getElementById('giftConfirmation');
    const treeNameElement = document.getElementById('giftTreeName');
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
    const localTreeName = (params.get('tree') || 'Tu nombre').trim().slice(0, 40) || 'Tu nombre';
    const storageKey = 'abeto-gifts';
    let secureGift = null;
    let secureInitializationError = null;
    let secureGiftStyles = [];

    treeNameElement.textContent = localTreeName;

    function setConfirmation(message, type = 'info') {
        confirmation.textContent = message;
        confirmation.classList.remove('hidden', 'success', 'error');
        confirmation.classList.add(type);
    }

    function getLocalGifts() {
        try {
            const stored = JSON.parse(window.localStorage.getItem(storageKey) || '[]');
            return Array.isArray(stored) ? stored : [];
        } catch (error) {
            return [];
        }
    }

    function getGiftStyle() {
        const style = {
            color: colorInput?.value || 'red',
            ribbonColor: ribbonInput?.value || 'gold',
            size: sizeInput?.value || 'medium'
        };
        return globalThis.ExchangeGiftStyle?.normalize?.(style) || {
            color: 'red',
            ribbonColor: 'gold',
            size: 'medium'
        };
    }

    function renderGiftModels() {
        const container = document.getElementById('giftContainer');
        if (!container || !globalThis.ExchangeScene3D) {
            return;
        }
        if (params.get('id')) {
            globalThis.ExchangeScene3D.renderGifts(secureGiftStyles, container);
            return;
        }
        const gifts = getLocalGifts().filter((gift) => gift.tree === localTreeName);
        globalThis.ExchangeScene3D.renderGifts(gifts, container);
    }

    renderGiftModels();
    window.addEventListener('storage', renderGiftModels);

    if (!params.get('id') && typeof applySharedTree === 'function') {
        applySharedTree();
    }

    async function initializeSecureGift() {
        const treeId = params.get('id');
        const treeKeyEncoded = hashParams.get('key');
        if (!treeId || !treeKeyEncoded) {
            if (treeId) {
                throw new Error('Falta la clave del árbol en el enlace');
            }
            return;
        }
        if (!globalThis.ExchangeCrypto || !globalThis.ExchangeApi) {
            throw new Error('Los módulos seguros no están disponibles');
        }
        const record = await globalThis.ExchangeApi.getTree(treeId);
        const treeKey = await globalThis.ExchangeCrypto.importTreeKey(treeKeyEncoded);
        const payload = await globalThis.ExchangeCrypto.decryptTreePayload(record, treeKey);
        if (payload.publicEcdhKey !== record.publicEcdhKey || payload.publicEcdsaKey !== record.publicEcdsaKey) {
            throw new Error('Owner key mismatch');
        }
        secureGift = { treeId, record, treeKey, payload, recipientPublicKey: payload.publicEcdhKey };
        if (typeof applyTreePayload === 'function') {
            applyTreePayload(payload);
        }
        treeNameElement.textContent = payload.ownerName || localTreeName;
    }

    const secureInitialization = initializeSecureGift().catch((error) => {
        secureInitializationError = error;
        setConfirmation('No se pudo cargar el árbol cifrado. Comprueba el enlace y la conexión con Supabase.', 'error');
    });

    messageInput.addEventListener('input', () => {
        messageCount.textContent = `${messageInput.value.length} / 500`;
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const name = nameInput.value.trim();
        const message = messageInput.value.trim();
        const style = getGiftStyle();

        if (!name || !message) {
            setConfirmation('Escribe tu nombre y un mensaje para continuar.', 'error');
            return;
        }
        if (secureInitializationError) {
            setConfirmation('No se puede enviar el regalo porque el árbol cifrado no está disponible.', 'error');
            return;
        }

        await secureInitialization;
        if (secureInitializationError) {
            setConfirmation('No se puede enviar el regalo porque el árbol cifrado no está disponible.', 'error');
            return;
        }

        try {
            if (secureGift) {
                const encrypted = await globalThis.ExchangeCrypto.encryptGift(
                    { senderName: name, message, ...style },
                    secureGift.recipientPublicKey
                );
                await globalThis.ExchangeApi.createGift({
                    treeId: secureGift.treeId,
                    ...encrypted
                });
                secureGiftStyles.push(style);
                renderGiftModels();
                setConfirmation(`Gracias, ${name}. Tu regalo fue cifrado y guardado bajo el árbol de ${secureGift.payload.ownerName}.`, 'success');
            } else {
                const gift = {
                    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
                    tree: localTreeName,
                    name,
                    message,
                    ...style,
                    createdAt: new Date().toISOString()
                };
                const gifts = getLocalGifts();
                gifts.push(gift);
                window.localStorage.setItem(storageKey, JSON.stringify(gifts));
                renderGiftModels();
                setConfirmation(`Gracias, ${name}. Tu regalo quedó guardado bajo el árbol de ${localTreeName}.`, 'success');
            }
            form.reset();
            messageCount.textContent = '0 / 500';
        } catch (error) {
            setConfirmation('No se pudo guardar el regalo. Inténtalo de nuevo.', 'error');
        }
    });
})();
