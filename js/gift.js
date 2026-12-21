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
            confirmation.textContent = 'Escribe tu nombre y un mensaje para continuar.';
            confirmation.classList.remove('hidden');
            confirmation.classList.add('error');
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
            form.reset();
            messageCount.textContent = '0 / 500';
            confirmation.textContent = `Gracias, ${name}. Tu regalo quedó guardado bajo el árbol de ${treeName}.`;
            confirmation.classList.remove('hidden', 'error');
            confirmation.classList.add('success');
        } catch (error) {
            confirmation.textContent = 'No pudimos guardar el regalo en este navegador. Inténtalo de nuevo.';
            confirmation.classList.remove('hidden', 'success');
            confirmation.classList.add('error');
        }
    });
})();
