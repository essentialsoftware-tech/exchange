import { createTree, errorResponse } from './index.js';

async function fetch(request) {
    if (request.method !== 'POST') {
        return errorResponse('Method not allowed', 405);
    }
    return createTree(request);
}

export default { fetch };
