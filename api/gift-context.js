import { resolvePublicTree, errorResponse } from './index.js';

async function fetch(request) {
    if (request.method !== 'POST') {
        return errorResponse('Method not allowed', 405);
    }
    return resolvePublicTree(request);
}

export default { fetch };
