import { unlockTree, errorResponse } from './index.js';

async function fetch(request) {
    if (request.method !== 'POST') {
        return errorResponse('Method not allowed', 405);
    }
    return unlockTree(request);
}

export default { fetch };
