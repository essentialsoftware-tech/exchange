(() => {
    const root = globalThis;
    const meta = typeof document !== 'undefined'
        ? document.querySelector('meta[name="abeto-api"]')
        : null;
    const apiBase = String(root.ABETO_API_BASE || meta?.content || '').replace(/\/+$/, '');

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
        if (text) {
            try {
                data = JSON.parse(text);
            } catch (error) {
                data = {};
            }
        }
        if (!response.ok) {
            const failure = new Error(data.error || `Request failed (${response.status})`);
            failure.status = response.status;
            throw failure;
        }
        return data;
    }

    function authorized(token) {
        return { Authorization: `Bearer ${token}` };
    }

    root.AbetoApi = {
        createTree(record) {
            return request('/api/trees', { method: 'POST', body: JSON.stringify(record) });
        },
        getTree(id) {
            return request(`/api/trees/${encodeURIComponent(id)}`);
        },
        updateTree(id, token, payload) {
            return request(`/api/trees/${encodeURIComponent(id)}`, {
                method: 'PUT',
                headers: authorized(token),
                body: JSON.stringify(payload)
            });
        },
        createChallenge(id) {
            return request(`/api/trees/${encodeURIComponent(id)}/challenge`, {
                method: 'POST',
                body: '{}'
            });
        },
        verifyChallenge(id, payload) {
            return request(`/api/trees/${encodeURIComponent(id)}/verify`, {
                method: 'POST',
                body: JSON.stringify(payload)
            });
        },
        listGifts(id, token) {
            return request(`/api/trees/${encodeURIComponent(id)}/gifts`, {
                headers: authorized(token)
            });
        },
        createGift(record) {
            return request('/api/gifts', { method: 'POST', body: JSON.stringify(record) });
        }
    };
})();
