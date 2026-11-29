import { mkdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

const ID = /^[a-z0-9]{10}$/;
const PROFILE_KEY = /^[a-z0-9._-]{1,80}$/;
const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';

export function newId() {
  return [...randomBytes(10)].map((b) => ALPHABET[b % ALPHABET.length]).join('');
}

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

async function writeJson(path, value) {
  const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, JSON.stringify(value, null, 2));
  await rename(tmp, path);
}

export function createStore(dataDir) {
  const visits = join(dataDir, 'visits');
  const roasts = join(dataDir, 'roasts');
  const ready = Promise.all([mkdir(visits, { recursive: true }), mkdir(roasts, { recursive: true })]);
  const key = (profile) => {
    const k = String(profile).toLowerCase();
    return PROFILE_KEY.test(k) ? k : null;
  };

  return {
    async getVisit(profile) {
      const k = key(profile);
      if (!k) return null;
      await ready;
      return readJson(join(visits, `${k}.json`));
    },
    async saveVisit(profile, visit) {
      const k = key(profile);
      if (!k) throw new Error(`invalid profile key: ${profile}`);
      await ready;
      await writeJson(join(visits, `${k}.json`), visit);
    },
    async saveRoast(roast, id = newId()) {
      if (!ID.test(String(id))) throw new Error(`invalid roast id: ${id}`);
      await ready;
      await writeJson(join(roasts, `${id}.json`), roast);
      return id;
    },
    async getRoast(id) {
      if (!ID.test(String(id))) return null;
      await ready;
      return readJson(join(roasts, `${id}.json`));
    },
  };
}
