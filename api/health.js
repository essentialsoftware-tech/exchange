import { jsonResponse, errorResponse } from './index.js';

async function fetch(request) {
    if (request.method !== 'GET') {
        return errorResponse('Method not allowed', 405);
    }
    return jsonResponse({ ok: true });
}

export default { fetch };
