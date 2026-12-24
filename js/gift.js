(() => {
    const form = document.getElementById('giftForm');
    if (!form) {
        return;
    }

    const nameInput = document.getElementById('giftName');
    const messageInput = document.getElementById('giftMessage');
    const colorInput = document.getElementById('giftColor');
    const ribbonInput = document.getElementById('giftRibbon');
    const shapeInput = document.getElementById('giftShape');
    const messageCount = document.getElementById('messageCount');
    const confirmation = document.getElementById('giftConfirmation');
    const treeNameElement = document.getElementById('giftTreeName');
    const codeInput = document.getElementById('giftAccessCode');
    const loadCodeButton = document.getElementById('loadGiftTreeBtn');
    const privateCodeInput = document.getElementById('giftPrivateCode');
    const ownerAccessButton = document.getElementById('giftOwnerAccessBtn');
    const params = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams((window.location.hash || '').replace(/^#/, ''));
    const accessCodeUtils = globalThis.ExchangeAccessCode;
    const requestedCode = accessCodeUtils
        ? accessCodeUtils.getCodeFromLocation(window.location)
        : (params.get('code') || hashParams.get('code') || '').trim();
    const legacySecureRequest = params.has('id') || hashParams.has('key');
    const secureRequest = Boolean(requestedCode) || legacySecureRequest || params.has('code') || hashParams.has('code');
    const localDemo = !secureRequest && (
        params.get('demo') === 'local' ||
        hashParams.get('demo') === 'local' ||
        params.has('tree') ||
        hashParams.has('tree')
    );
    const localTreeName = (params.get('tree') || hashParams.get('tree') || 'Tu nombre').trim().slice(0, 40) || 'Tu nombre';
    const storageKey = 'abeto-gifts';
    let secureGift = null;
    let secureInitializationError = null;
    let secureGiftStyles = [];
    let secureGiftCount = 0;

    if (codeInput && requestedCode) {
        codeInput.value = accessCodeUtils
            ? accessCodeUtils.getPublicTreeUrl(requestedCode, window.location.href).toString()
            : requestedCode;
    }
    if (treeNameElement) {
        treeNameElement.textContent = localTreeName;
    }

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
            shape: shapeInput?.value || 'square'
        };
        return globalThis.ExchangeGiftStyle?.normalize?.(style) || {
            color: 'red',
            ribbonColor: 'gold',
            shape: 'square'
        };
    }

    function normalizeGiftCount(value, fallback = 0) {
        const count = Number(value);
        return Number.isFinite(count) && count >= 0 ? Math.floor(count) : fallback;
    }

    function renderGiftModels() {
        let gifts = [];
        let count = 0;
        if (secureRequest) {
            if (!secureGift) {
                return;
            }
            gifts = secureGiftStyles;
            count = secureGiftCount;
        } else if (localDemo) {
            gifts = getLocalGifts().filter((gift) => gift.tree === localTreeName);
            count = gifts.length;
        }
        if (typeof generateTree === 'function') {
            generateTree(gifts, count);
            return;
        }
        const container = document.getElementById('giftContainer');
        if (container && globalThis.ExchangeScene3D) {
            globalThis.ExchangeScene3D.renderGifts(gifts, container);
        }
    }

    renderGiftModels();
    window.addEventListener('storage', renderGiftModels);

    if (localDemo && typeof applySharedTree === 'function') {
        applySharedTree();
    }

    async function initializeSecureGift() {
        if (legacySecureRequest) {
            throw new Error('Los enlaces antiguos ya no son válidos; pide el nuevo código público');
        }
        if (!requestedCode) {
            return;
        }
        if (!globalThis.ExchangeCrypto || !globalThis.ExchangeApi) {
            throw new Error('Los módulos seguros no están disponibles');
        }
        const publicCodeHash = await globalThis.ExchangeCrypto.hashAccessCode(requestedCode, 'public');
        const record = await globalThis.ExchangeApi.getGiftContext(publicCodeHash);
        secureGiftCount = normalizeGiftCount(record.giftCount, 0);
        const { treeKey } = await globalThis.ExchangeCrypto.unwrapTreeKey({
            accessCode: requestedCode,
            ...record
        });
        const payload = await globalThis.ExchangeCrypto.decryptTreePayload(record, treeKey);
        if (payload.publicEcdhKey !== record.publicEcdhKey || payload.publicEcdsaKey !== record.publicEcdsaKey) {
            throw new Error('Owner key mismatch');
        }
        secureGift = {
            treeId: record.id,
            record,
            treeKey,
            payload,
            recipientPublicKey: record.publicEcdhKey,
            publicCodeHash
        };
        if (typeof applyTreePayload === 'function') {
            applyTreePayload(payload);
        }
        if (treeNameElement) {
            treeNameElement.textContent = payload.ownerName || localTreeName;
        }
        renderGiftModels();
    }

    const secureInitialization = initializeSecureGift().catch((error) => {
        secureInitializationError = error;
        setConfirmation('No se pudo cargar el árbol con ese código público. Compruébalo y prueba de nuevo.', 'error');
    });

    loadCodeButton?.addEventListener('click', () => {
        const input = codeInput?.value.trim();
        if (!input) {
            setConfirmation('Escribe el enlace o código público del árbol.', 'error');
            return;
        }
        const code = accessCodeUtils ? accessCodeUtils.extractCode(input) : input;
        if (!code || (accessCodeUtils && !accessCodeUtils.formatCode(code))) {
            setConfirmation('Introduce un enlace o código público válido.', 'error');
            return;
        }
        const url = accessCodeUtils
            ? accessCodeUtils.getPublicTreeUrl(code, window.location.href)
            : new URL(window.location.href);
        if (!accessCodeUtils) {
            url.search = '';
            url.searchParams.set('code', code);
            url.hash = '';
        }
        window.location.assign(url.toString());
    });

    ownerAccessButton?.addEventListener('click', () => {
        const accessCode = privateCodeInput?.value.trim();
        if (!accessCode) {
            setConfirmation('Introduce tu código privado de propietario.', 'error');
            return;
        }
        try {
            globalThis.ExchangeCrypto.normalizeAccessCode(accessCode, 'private');
        } catch (error) {
            setConfirmation('Introduce un código privado válido.', 'error');
            return;
        }
        try {
            window.sessionStorage.setItem('abeto-owner-code', accessCode);
        } catch (error) {
            setConfirmation('No se pudo preparar el acceso de propietario.', 'error');
            return;
        }
        window.location.assign('create.html');
    });

    messageInput.addEventListener('input', () => {
        messageCount.textContent = `${messageInput.value.length} / 500`;
    });

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const name = nameInput.value.trim();
        const message = messageInput.value.trim();
        const style = getGiftStyle();
        const enteredCodeInput = codeInput?.value.trim();
        const enteredCode = accessCodeUtils && enteredCodeInput
            ? accessCodeUtils.extractCode(enteredCodeInput)
            : enteredCodeInput;

        if (!name || !message) {
            setConfirmation('Escribe tu nombre y un mensaje para continuar.', 'error');
            return;
        }
        if (enteredCodeInput && (!enteredCode || enteredCode !== requestedCode)) {
            setConfirmation('Pulsa Abrir árbol para cargar el enlace público antes de enviar el regalo.', 'error');
            return;
        }
        if (secureInitializationError) {
            setConfirmation('No se puede enviar el regalo porque el árbol no está disponible.', 'error');
            return;
        }

        await secureInitialization;
        if (secureInitializationError || (secureRequest && !secureGift)) {
            setConfirmation('No se puede enviar el regalo porque el árbol no está disponible.', 'error');
            return;
        }
        if (!secureGift && !localDemo) {
            setConfirmation('Abre un enlace público del árbol o usa el demo local explícito para dejar un regalo.', 'error');
            return;
        }

        try {
            if (secureGift) {
                const encrypted = await globalThis.ExchangeCrypto.encryptGift(
                    { senderName: name, message, ...style },
                    secureGift.recipientPublicKey
                );
                const result = await globalThis.ExchangeApi.createGift({
                    treeId: secureGift.treeId,
                    publicCodeHash: secureGift.publicCodeHash,
                    ...encrypted
                });
                secureGiftStyles.push(style);
                secureGiftCount = normalizeGiftCount(result?.giftCount, secureGiftCount + 1);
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
