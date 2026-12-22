import { getTree, updateTree, errorResponse } from './index.js';

async function fetch(request) {
    const id = new URL(request.url).searchParams.get('id');
    if (!id) {
        return errorResponse('Missing tree id', 400);
    }
    if (request.method === 'GET') {
        return getTree(id);
    }
    if (request.method === 'PUT') {
        return updateTree(request, id);
    }
    return errorResponse('Method not allowed', 405);
}

export default { fetch };
