import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadSaved, writeSaved, type Slots } from '../src/lib/saved';
const disk = (d: { main?: string; next?: string; old?: string }, fail?: 'write' | 'swap') => {
  const io: Slots = {
    main: async () => d.main ?? null, next: async () => d.next ?? null, old: async () => d.old ?? null,
    writeNext: async s => { if (fail === 'write') { d.next = s.slice(0, 3); throw new Error('full'); } d.next = s; },
    swap: async () => { if (fail === 'swap') { delete d.main; throw new Error('killed'); } d.main = d.next; delete d.next; },
    dropOld: async () => { delete d.old; },
  };
  return { d, io };
};
test('data from the first version moves to the file', async () => { const { d, io } = disk({ old: '{"a":1}' }); const s = await loadSaved(io); assert.equal(s, '{"a":1}'); await writeSaved(io, s!); assert.deepEqual(d, { main: '{"a":1}' }); });
test('a new phone has nothing saved', async () => assert.equal(await loadSaved(disk({}).io), null));
test('a failed write keeps the last good copy', async () => { const { io } = disk({ main: '{"a":1}' }, 'write'); await assert.rejects(writeSaved(io, '{"a":2}')); assert.equal(await loadSaved(io), '{"a":1}'); });
test('a crash during the swap keeps the new copy', async () => { const { io } = disk({ main: '{"a":1}' }, 'swap'); await assert.rejects(writeSaved(io, '{"a":2}')); assert.equal(await loadSaved(io), '{"a":2}'); });
test('damaged data is reported, not treated as empty', async () => { await assert.rejects(loadSaved(disk({ main: '{"a"' }).io)); });
