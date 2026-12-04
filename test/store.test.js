// -----------------------------------------------------------------------------
// FileStore on a real temporary directory: the daily count reaches the disk through
// a temporary file synced, a rename, and a sync of the directory (without it
// the rename may be lost on a power cut).
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, open, readFile, readdir, rename, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { FileStore, StoreUnreadable } from '../src/store.js';

test('save: temporary file synced, renamed, then the directory synced; mode 0600', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'postmark-resend-store-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const events = [];
  const fs = {
    readFile,
    rename: async (from, to) => {
      events.push([
        'rename',
        from === join(dir, 'postmark-resend.json.tmp') && to === join(dir, 'postmark-resend.json'),
      ]);
      return rename(from, to);
    },
    open: async (path, ...args) => {
      const handle = await open(path, ...args);
      const kind = path === dir ? 'dir' : 'file';
      const sync = handle.sync.bind(handle);
      handle.sync = async () => {
        events.push(['sync', kind]);
        return sync();
      };
      return handle;
    },
  };
  const store = new FileStore({ dir, fs });
  await store.save({ sends: [42] });
  assert.deepEqual(events, [
    ['sync', 'file'],
    ['rename', true],
    ['sync', 'dir'],
  ]);
  assert.deepEqual(await store.load(), { sends: [42] });
  assert.deepEqual(await readdir(dir), ['postmark-resend.json']);
  assert.equal((await stat(join(dir, 'postmark-resend.json'))).mode & 0o777, 0o600);
  assert.equal(JSON.parse(await readFile(join(dir, 'postmark-resend.json'), 'utf8')).sends[0], 42);
});

test('load: missing is empty; torn is set aside; unreadable or too large is NOT empty', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'postmark-resend-store-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const store = new FileStore({ dir });
  assert.deepEqual(await store.load(), {});
  await writeFile(join(dir, 'postmark-resend.json'), '{"sends":[1');
  assert.deepEqual(await store.load(), { corrupt: true });
  assert.deepEqual((await readdir(dir)).sort(), ['postmark-resend.json.bad']);
  await writeFile(join(dir, 'postmark-resend.json'), '[1,2]');
  assert.deepEqual(await store.load(), { corrupt: true });
  await writeFile(join(dir, 'postmark-resend.json'), '42');
  assert.deepEqual(await store.load(), { corrupt: true });
  await writeFile(join(dir, 'postmark-resend.json'), ' '.repeat(1024 * 1024 + 1));
  await assert.rejects(store.load(), StoreUnreadable);
  const denied = new FileStore({
    dir,
    fs: {
      readFile: async () => {
        throw Object.assign(new Error('denied'), { code: 'EACCES' });
      },
    },
  });
  await assert.rejects(denied.load(), /unreadable \(EACCES\)/);
});

test('load: EIO, a directory (EISDIR) and a rename that fails are unreadable, never empty', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'postmark-resend-store-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const eio = new FileStore({
    dir,
    fs: {
      readFile: async () => {
        throw Object.assign(new Error('io'), { code: 'EIO' });
      },
    },
  });
  await assert.rejects(eio.load(), /unreadable \(EIO\)/);
  await mkdir(join(dir, 'postmark-resend.json'));
  await assert.rejects(new FileStore({ dir }).load(), /unreadable \(EISDIR\)/);
  await rm(join(dir, 'postmark-resend.json'), { recursive: true });
  await writeFile(join(dir, 'postmark-resend.json'), '{"sends":[');
  const stuck = new FileStore({
    dir,
    fs: {
      readFile,
      rename: async () => {
        throw Object.assign(new Error('ro'), { code: 'EROFS' });
      },
    },
  });
  await assert.rejects(stuck.load(), /unreadable \(EROFS\)/);
  assert.equal(await readFile(join(dir, 'postmark-resend.json'), 'utf8'), '{"sends":[');
});
