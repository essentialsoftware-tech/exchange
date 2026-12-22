import { verifyChallenge, errorResponse } from './index.js';

async function fetch(request) {
    if (request.method !== 'POST') {
        return errorResponse('Method not allowed', 405);
    }
    const treeId = new URL(request.url).searchParams.get('treeId');
    if (!treeId) {
        return errorResponse('Missing tree id', 400);
    }
    return verifyChallenge(request, treeId);
}

export default { fetch };
