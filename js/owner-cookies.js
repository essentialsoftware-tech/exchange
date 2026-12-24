(() => {
    const root = globalThis;
    const publicCookieName = 'abeto-owner-public';
    const privateCookieName = 'abeto-owner-private';
    const maxAgeSeconds = 60 * 60 * 24 * 365;

    function cookiePath() {
        const pathname = String(root.location?.pathname || '/create.html');
        return pathname.endsWith('/create.html') ? pathname : '/create.html';
    }

    function secureAttribute() {
        return root.location?.protocol === 'https:' ? '; Secure' : '';
    }

    function writeCookie(name, value, maxAge = maxAgeSeconds) {
        root.document.cookie = `${name}=${encodeURIComponent(value)}; Path=${cookiePath()}; Max-Age=${maxAge}; SameSite=Strict${secureAttribute()}`;
    }

    function readCookie(name) {
        const prefix = `${name}=`;
        const entry = String(root.document?.cookie || '')
            .split(';')
            .map((cookie) => cookie.trim())
            .find((cookie) => cookie.startsWith(prefix));
        if (!entry) {
            return '';
        }
        try {
            return decodeURIComponent(entry.slice(prefix.length));
        } catch (error) {
            return '';
        }
    }

    function normalizePair(publicCode, privateCode) {
        if (!root.ExchangeCrypto) {
            throw new Error('Access code module is not loaded');
        }
        const publicNormalized = root.ExchangeCrypto.normalizeAccessCode(publicCode, 'public');
        const privateNormalized = root.ExchangeCrypto.normalizeAccessCode(privateCode, 'private');
        return {
            publicAccessCode: root.ExchangeCrypto.formatAccessCode(publicNormalized),
            privateAccessCode: root.ExchangeCrypto.formatAccessCode(privateNormalized)
        };
    }

    function saveOwnerTree(publicCode, privateCode) {
        try {
            const pair = normalizePair(publicCode, privateCode);
            writeCookie(publicCookieName, pair.publicAccessCode);
            writeCookie(privateCookieName, pair.privateAccessCode);
            return true;
        } catch (error) {
            return false;
        }
    }

    function readOwnerTree() {
        try {
            const publicCode = readCookie(publicCookieName);
            const privateCode = readCookie(privateCookieName);
            if (!publicCode || !privateCode) {
                return null;
            }
            return normalizePair(publicCode, privateCode);
        } catch (error) {
            return null;
        }
    }

    function clearOwnerTree() {
        try {
            writeCookie(publicCookieName, '', 0);
            writeCookie(privateCookieName, '', 0);
        } catch (error) {
        }
    }

    root.ExchangeOwnerCookies = {
        saveOwnerTree,
        readOwnerTree,
        clearOwnerTree
    };
})();
