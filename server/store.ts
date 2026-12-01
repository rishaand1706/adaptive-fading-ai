// Where study records live. On Vercel: a PRIVATE Blob store, readable only with the
// project's BLOB_READ_WRITE_TOKEN (server side). In tests: an in-memory map.
//
// Server files use explicit .js extensions in relative imports because Vercel runs
// them as Node ES modules.

import { del, get, list, put } from '@vercel/blob';

export interface StoredFile {
  pathname: string;
  url: string;
}

export interface Store {
  read(pathname: string): Promise<unknown | null>;
  write(pathname: string, data: unknown): Promise<void>;
  list(prefix: string): Promise<StoredFile[]>;
  remove(files: StoredFile[]): Promise<void>;
}

function blobStore(): Store {
  return {
    async read(pathname) {
      try {
        const r = await get(pathname, { access: 'private', useCache: false });
        if (!r || r.statusCode !== 200 || !r.stream) return null;
        return JSON.parse(await new Response(r.stream).text());
      } catch (e) {
        if (e instanceof Error && /not.?found/i.test(`${e.name} ${e.message}`)) return null;
        throw e;
      }
    },
    async write(pathname, data) {
      await put(pathname, JSON.stringify(data), {
        access: 'private',
        addRandomSuffix: false,
        allowOverwrite: true,
        contentType: 'application/json',
        cacheControlMaxAge: 60,
      });
    },
    async list(prefix) {
      const out: StoredFile[] = [];
      let cursor: string | undefined;
      do {
        const page = await list({ prefix, cursor, limit: 1000 });
        out.push(...page.blobs.map((b) => ({ pathname: b.pathname, url: b.url })));
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      return out;
    },
    async remove(files) {
      if (files.length) await del(files.map((f) => f.url));
    },
  };
}

const memory = new Map<string, string>();

/** For tests: same interface, nothing leaves the process. */
export function memoryStore(): Store {
  return {
    async read(pathname) {
      const v = memory.get(pathname);
      return v === undefined ? null : JSON.parse(v);
    },
    async write(pathname, data) {
      memory.set(pathname, JSON.stringify(data));
    },
    async list(prefix) {
      return [...memory.keys()].filter((k) => k.startsWith(prefix)).map((k) => ({ pathname: k, url: `memory://${k}` }));
    },
    async remove(files) {
      for (const f of files) memory.delete(f.pathname);
    },
  };
}

export function clearMemoryStore(): void {
  memory.clear();
}

export function getStore(): Store {
  return process.env.STUDY_STORE === 'memory' ? memoryStore() : blobStore();
}
