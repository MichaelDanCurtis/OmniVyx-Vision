import { defaultScore, readScore, type Look, type Score } from './score';
import nightglass from './nightglass.json';
import type { Take } from './rehearsal';

export interface Production {
  id: string;
  revision: number;
  score: Score;
  take?: Take;
}
export interface ProductionCard {
  id: string;
  revision?: number;
  title: string;
  brand: string;
  art: Look;
  customArt: boolean;
  scenes: number;
  seconds: number;
  updated: number;
  archived: boolean;
}
export interface StudioControls {
  project: Production;
  openLibrary: () => void;
  save: (score: Score, take?: Take) => Promise<void>;
  create: (score: Score) => Promise<void>;
}
const stores = ['shows', 'cards', 'settings'];
let connection: Promise<IDBDatabase> | undefined;
function request<T>(op: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    op.onsuccess = () => resolve(op.result);
    op.onerror = () => reject(op.error);
  });
}
function committed(tx: IDBTransaction) {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () =>
      reject(tx.error ?? Error('The library change was interrupted.'));
  });
}
function card(project: Production): ProductionCard {
  const { score, id } = project;
  return {
    id,
    revision: project.revision,
    title: score.title,
    brand: score.brand,
    art: score.scenes[0].art,
    customArt: !!score.scenes[0].image,
    scenes: score.scenes.length,
    seconds: score.scenes.reduce((sum, s) => sum + s.seconds, 0),
    updated: Date.now(),
    archived: false,
  };
}
function put(tx: IDBTransaction, project: Production) {
  tx.objectStore('shows').put(project);
  tx.objectStore('cards').put(card(project));
}
function db() {
  if (connection) return connection;
  connection = new Promise<IDBDatabase>((resolve, reject) => {
    const opening = indexedDB.open('omnivyx-productions', 1);
    opening.onupgradeneeded = () => {
      const db = opening.result,
        tx = opening.transaction!;
      db.createObjectStore('shows', { keyPath: 'id' });
      db.createObjectStore('cards', { keyPath: 'id' });
      db.createObjectStore('settings');
      put(tx, { id: 'resonance', revision: 1, score: defaultScore });
      put(tx, { id: 'nightglass', revision: 1, score: nightglass as Score });
      let active = 'resonance';
      try {
        const raw = localStorage.getItem('omnivyx.keynote.score.v1');
        if (raw) {
          const score = readScore(raw);
          if (JSON.stringify(score) !== JSON.stringify(defaultScore)) {
            active = 'imported-draft';
            put(tx, { id: active, revision: 1, score });
          }
        }
      } catch {
        /* The original draft stays available in its original storage. */
      }
      tx.objectStore('settings').put(active, 'active');
    };
    opening.onsuccess = () => {
      const database = opening.result;
      database.onversionchange = () => {
        database.close();
        connection = undefined;
      };
      resolve(database);
    };
    opening.onerror = () => {
      connection = undefined;
      reject(opening.error);
    };
  });
  return connection;
}
export async function catalog() {
  const database = await db();
  const cards: ProductionCard[] = await request(
    database.transaction('cards').objectStore('cards').getAll(),
  );
  return cards.sort(
    (a, b) => b.updated - a.updated || a.title.localeCompare(b.title),
  );
}
export async function loadActive(): Promise<Production> {
  const database = await db();
  const id: string = await request(
    database.transaction('settings').objectStore('settings').get('active'),
  );
  return request(database.transaction('shows').objectStore('shows').get(id));
}
export async function selectProduction(id: string): Promise<Production> {
  const database = await db(),
    tx = database.transaction(stores, 'readwrite'),
    done = committed(tx);
  const showRequest = tx.objectStore('shows').get(id);
  const header = tx.objectStore('cards').get(id);
  header.onsuccess = () => {
    if (showRequest.result && !header.result?.archived)
      tx.objectStore('settings').put(id, 'active');
    else tx.abort();
  };
  await done;
  return showRequest.result;
}
export async function saveProduction(
  score: Score,
  previous?: Production,
  take = previous?.take,
): Promise<Production> {
  const database = await db(),
    tx = database.transaction(stores, 'readwrite'),
    done = committed(tx);
  const project = {
    id: previous?.id ?? crypto.randomUUID(),
    revision: (previous?.revision ?? 0) + 1,
    score,
    take,
  };
  let conflict = false;
  // Check and update the revision under the same write lock in every tab.
  const compareAndSave = (revision: number | undefined, archived: boolean) => {
    if (archived || revision !== previous?.revision) {
      conflict = true;
      tx.abort();
      return;
    }
    put(tx, project);
    tx.objectStore('settings').put(project.id, 'active');
  };
  const get = tx.objectStore('cards').get(project.id);
  get.onsuccess = () => {
    const existing: ProductionCard | undefined = get.result;
    if (existing && existing.revision === undefined) {
      const legacy = tx.objectStore('shows').get(project.id);
      legacy.onsuccess = () =>
        compareAndSave(legacy.result?.revision, existing.archived);
    } else compareAndSave(existing?.revision, existing?.archived ?? false);
  };
  try {
    await done;
  } catch (e) {
    if (conflict)
      throw Error(
        'Another window saved a newer version. Save a copy to keep these edits, or reopen the production.',
      );
    throw e;
  }
  return project;
}
export async function archiveProduction(id: string, archived: boolean) {
  const database = await db(),
    tx = database.transaction(['cards', 'settings'], 'readwrite'),
    done = committed(tx);
  const cards = tx.objectStore('cards'),
    read = cards.get(id),
    active = tx.objectStore('settings').get('active');
  active.onsuccess = () => {
    if (archived && active.result === id) {
      tx.abort();
      return;
    }
    if (read.result) cards.put({ ...read.result, archived });
  };
  await done;
}
