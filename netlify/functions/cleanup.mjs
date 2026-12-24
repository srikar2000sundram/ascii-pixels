import { cleanup } from '../lib/server.mjs';
import { blobs } from '../lib/blobs.mjs';
export default async () => { console.log('Removed', await cleanup(blobs())); };
export const config = { schedule: '@daily' };
