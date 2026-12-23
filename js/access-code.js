(() => {
    const root = globalThis;
    const accessAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    function normalizeCode(value) {
        const normalized = String(value || '').replace(/[\s-]/g, '').toUpperCase();
        if ((normalized.length !== 9 && normalized.length !== 24) || ![...normalized].every((character) => accessAlphabet.includes(character))) {
            return null;
        }
        return normalized;
    }

    function formatCode(value) {
        const normalized = normalizeCode(value);
        if (!normalized) {
            return '';
        }
        return normalized.length === 24 ? normalized.match(/.{4}/g).join('-') : normalized;
    }

    function extractCode(value) {
        const input = String(value || '').trim();
        if (!input) {
            return '';
        }
        const directCode = formatCode(input);
        if (directCode) {
            return directCode;
        }
        let url;
        try {
            url = new URL(input, 'https://exchange.invalid/');
        } catch (error) {
            return '';
        }
        const params = new URLSearchParams(url.search);
        const hashParams = new URLSearchParams((url.hash || '').replace(/^#/, ''));
        const candidates = [params.get('code'), hashParams.get('code')];
        const segments = url.pathname.split('/').filter(Boolean);
        if (segments.length) {
            try {
                candidates.push(decodeURIComponent(segments[segments.length - 1]));
            } catch (error) {
                candidates.push(segments[segments.length - 1]);
            }
        }
        for (const candidate of candidates) {
            const code = formatCode(candidate);
            if (code) {
                return code;
            }
        }
        return '';
    }

    function getCodeFromLocation(location) {
        const params = new URLSearchParams(location.search || '');
        const hashParams = new URLSearchParams((location.hash || '').replace(/^#/, ''));
        const queryCode = extractCode(params.get('code') || hashParams.get('code'));
        if (queryCode) {
            return queryCode;
        }
        const segments = (location.pathname || '').split('/').filter(Boolean);
        if (!segments.length) {
            return '';
        }
        try {
            return extractCode(decodeURIComponent(segments[segments.length - 1]));
        } catch (error) {
            return extractCode(segments[segments.length - 1]);
        }
    }

    function getPublicTreeUrl(code, baseUrl) {
        const formattedCode = formatCode(code);
        if (!formattedCode) {
            throw new Error('Invalid access code');
        }
        const url = new URL(baseUrl);
        url.pathname = `/${encodeURIComponent(formattedCode)}`;
        url.search = '';
        url.hash = '';
        return url;
    }

    root.ExchangeAccessCode = {
        normalizeCode,
        formatCode,
        extractCode,
        getCodeFromLocation,
        getPublicTreeUrl
    };
})();
