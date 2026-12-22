import { createGift, listGifts, errorResponse } from './index.js';

async function fetch(request) {
    if (request.method === 'POST') {
        return createGift(request);
    }
    if (request.method === 'GET') {
        const treeId = new URL(request.url).searchParams.get('treeId');
        if (!treeId) {
            return errorResponse('Missing tree id', 400);
        }
        return listGifts(request, treeId);
    }
    return errorResponse('Method not allowed', 405);
}

export default { fetch };
