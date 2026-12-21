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
    const treeName = (params.get('tree') || 'Tu nombre').trim().slice(0, 40) || 'Tu nombre';
    const storageKey = 'abeto-gifts';

    treeNameElement.textContent = treeName;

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

    function renderGiftModels() {
        const container = document.getElementById('giftContainer');
        if (!container || !globalThis.ExchangeScene3D) {
            return;
        }
        const gifts = getLocalGifts().filter((gift) => gift.tree === treeName);
        globalThis.ExchangeScene3D.renderGifts(gifts, container);
    }

    renderGiftModels();
    window.addEventListener('storage', renderGiftModels);

    if (typeof applySharedTree === 'function') {
        applySharedTree();
    }

    messageInput.addEventListener('input', () => {
        messageCount.textContent = `${messageInput.value.length} / 500`;
    });

    form.addEventListener('submit', (event) => {
        event.preventDefault();
        const name = nameInput.value.trim();
        const message = messageInput.value.trim();

        if (!name || !message) {
            setConfirmation('Escribe tu nombre y un mensaje para continuar.', 'error');
            return;
        }

        const gift = {
            id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
            tree: treeName,
            name,
            message,
            createdAt: new Date().toISOString()
        };

        try {
            const stored = JSON.parse(window.localStorage.getItem(storageKey) || '[]');
            const gifts = Array.isArray(stored) ? stored : [];
            gifts.push(gift);
            window.localStorage.setItem(storageKey, JSON.stringify(gifts));
            renderGiftModels();
            form.reset();
            messageCount.textContent = '0 / 500';
            setConfirmation(`Gracias, ${name}. Tu regalo quedó guardado bajo el árbol de ${treeName}.`, 'success');
        } catch (error) {
            setConfirmation('No pudimos guardar el regalo en este navegador. Inténtalo de nuevo.', 'error');
        }
    });
})();
