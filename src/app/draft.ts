import { Injectable } from '@angular/core';

export interface Draft {
  data: {
    clientName: string;
    socialName: string;
    phone: string;
    birthDate: string;
    idea: string;
    bodyPart: string;
    widthCm: number | null;
    heightCm: number | null;
    color: boolean;
    shading: boolean;
    privacy: boolean;
  };
  photos: File[];
}

const day = 24 * 60 * 60 * 1000;

/**
 * O pedido ainda não enviado, guardado no navegador para sobreviver ao login: entrar sai da página e o
 * cadastro volta por um link do e-mail. IndexedDB porque guarda as fotos. Vale um dia.
 */
@Injectable({ providedIn: 'root' })
export class Drafts {
  async load(slug: string): Promise<Draft | null> {
    const saved = await this.run<(Draft & { savedAt: number }) | undefined>('readonly', (store) =>
      store.get(slug),
    );
    return saved && Date.now() - saved.savedAt < day ? saved : null;
  }

  async save(slug: string, draft: Draft) {
    await this.run('readwrite', (store) => store.put({ ...draft, savedAt: Date.now() }, slug));
  }

  async clear(slug: string) {
    await this.run('readwrite', (store) => store.delete(slug));
  }

  /** Sem IndexedDB (navegação anônima de alguns navegadores), o formulário funciona sem guardar. */
  private async run<T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest,
  ): Promise<T | undefined> {
    try {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const open = indexedDB.open('nankora', 1);
        open.onupgradeneeded = () => open.result.createObjectStore('drafts');
        open.onsuccess = () => resolve(open.result);
        open.onerror = () => reject(open.error);
      });
      return await new Promise<T>((resolve, reject) => {
        const transaction = db.transaction('drafts', mode);
        const request = action(transaction.objectStore('drafts'));
        transaction.oncomplete = () => resolve(request.result as T);
        transaction.onerror = () => reject(transaction.error);
      }).finally(() => db.close());
    } catch {
      return undefined;
    }
  }
}
