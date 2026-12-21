(() => {
    const form = document.getElementById('giftForm');
    if (!form) {
        return;
    }

    const nameInput = document.getElementById('giftName');
    const messageInput = document.getElementById('giftMessage');
    const messageCount = document.getElementById('messageCount');
    const confirmation = document.getElementById('giftConfirmation');
    const treeNameElement = document.getElementById('giftTreeName');
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const localTreeName = (params.get('tree') || 'Tu nombre').trim().slice(0, 40) || 'Tu nombre';
    const storageKey = 'abeto-gifts';
    let secureGift = null;
    let secureInitializationError = null;

    treeNameElement.textContent = localTreeName;

    if (!params.get('id') && typeof applySharedTree === 'function') {
        applySharedTree();
    }

    function setConfirmation(message, type = 'success') {
        confirmation.textContent = message;
        confirmation.classList.remove('hidden', 'success', 'error');
        confirmation.classList.add(type);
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
        if (!globalThis.AbetoCrypto || !globalThis.AbetoApi) {
            throw new Error('Los módulos seguros no están disponibles');
        }
        const record = await globalThis.AbetoApi.getTree(treeId);
        const treeKey = await globalThis.AbetoCrypto.importTreeKey(treeKeyEncoded);
        const payload = await globalThis.AbetoCrypto.decryptTreePayload(record, treeKey);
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
        setConfirmation('No se pudo cargar el árbol cifrado. Comprueba el enlace y la conexión con D1.', 'error');
    });

    messageInput.addEventListener('input', () => {
        messageCount.textContent = `${messageInput.value.length} / 500`;
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const name = nameInput.value.trim();
        const message = messageInput.value.trim();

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
                const encrypted = await globalThis.AbetoCrypto.encryptGift(
                    { senderName: name, message },
                    secureGift.recipientPublicKey
                );
                await globalThis.AbetoApi.createGift({
                    treeId: secureGift.treeId,
                    ...encrypted
                });
                setConfirmation(`Gracias, ${name}. Tu regalo fue cifrado y guardado bajo el árbol de ${secureGift.payload.ownerName}.`);
            } else {
                const gift = {
                    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
                    tree: localTreeName,
                    name,
                    message,
                    createdAt: new Date().toISOString()
                };
                const stored = JSON.parse(window.localStorage.getItem(storageKey) || '[]');
                const gifts = Array.isArray(stored) ? stored : [];
                gifts.push(gift);
                window.localStorage.setItem(storageKey, JSON.stringify(gifts));
                setConfirmation(`Gracias, ${name}. Tu regalo quedó guardado bajo el árbol de ${localTreeName}.`);
            }
            form.reset();
            messageCount.textContent = '0 / 500';
        } catch (error) {
            setConfirmation('No se pudo guardar el regalo. Inténtalo de nuevo.', 'error');
        }
    });
})();
