import { handle } from '../lib/server.mjs';
import { blobs } from '../lib/blobs.mjs';
export default request => handle(request, blobs());
export const config = { path: ['/api/*', '/g/*'], rateLimit: { windowLimit: 60, windowSize: 60, aggregateBy: ['ip', 'domain'] } };
