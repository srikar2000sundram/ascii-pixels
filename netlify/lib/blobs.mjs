import { getStore } from '@netlify/blobs';
export const blobs = () => {
  const s = getStore({ name: 'gifts', consistency: 'strong' });
  return { get: name => s.get(name, { type: 'text' }), set: (name, value) => s.set(name, value), delete: name => s.delete(name), list: async prefix => (await s.list({ prefix })).blobs.map(b => b.key) };
};
