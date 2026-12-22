(() => {
    const root = globalThis;
    const apiBase = String(root.EXCHANGE_API_URL || '/api').replace(/\/+$/, '');

    async function request(path, options = {}) {
        const headers = { ...options.headers };
        if (options.body !== undefined) {
            headers['Content-Type'] = 'application/json';
        }
        const response = await fetch(`${apiBase}${path}`, {
            method: options.method || 'GET',
            headers,
            body: options.body
        });
        const text = await response.text();
        let data = {};
        let invalidJson = false;
        if (text) {
            try {
                data = JSON.parse(text);
            } catch (error) {
                invalidJson = true;
            }
        }
        if (!response.ok) {
            const failure = new Error(data.error || `Request failed (${response.status})`);
            failure.status = response.status;
            throw failure;
        }
        if (invalidJson) {
            const failure = new Error(`Request returned invalid JSON (${response.status})`);
            failure.status = response.status;
            throw failure;
        }
        return data;
    }

    function authorized(token) {
        return { Authorization: `Bearer ${token}` };
    }

    root.ExchangeApi = {
        createTree(record) {
            return request('/trees', { method: 'POST', body: JSON.stringify(record) });
        },
        getTree(id) {
            return request(`/trees/${encodeURIComponent(id)}`);
        },
        getGiftContext(publicCodeHash) {
            return request('/gift-context', {
                method: 'POST',
                body: JSON.stringify({ publicCodeHash })
            });
        },
        getTreeByPublicCode(code) {
            return request('/gift-context', { method: 'POST', body: JSON.stringify({ code }) });
        },
        unlockTree(privateCodeHash) {
            return request('/trees/unlock', {
                method: 'POST',
                body: JSON.stringify({ privateCodeHash })
            });
        },
        getOwnerTree(privateCodeHash) {
            return request('/trees/unlock', {
                method: 'POST',
                body: JSON.stringify({ privateCodeHash })
            });
        },
        updateTree(id, token, payload) {
            return request(`/trees/${encodeURIComponent(id)}`, {
                method: 'PUT',
                headers: authorized(token),
                body: JSON.stringify(payload)
            });
        },
        createChallenge(id) {
            return request(`/trees/${encodeURIComponent(id)}/challenge`, {
                method: 'POST',
                body: '{}'
            });
        },
        verifyChallenge(id, payload) {
            return request(`/trees/${encodeURIComponent(id)}/verify`, {
                method: 'POST',
                body: JSON.stringify(payload)
            });
        },
        listGifts(id, token) {
            return request(`/trees/${encodeURIComponent(id)}/gifts`, {
                headers: authorized(token)
            });
        },
        createGift(record) {
            return request('/gifts', { method: 'POST', body: JSON.stringify(record) });
        }
    };
})();
