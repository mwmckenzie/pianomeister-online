import type { Table } from 'dexie'

import { toPlainData } from './toPlainData'

/**
 * Puts one row in a transaction that is opened, filled and committed before this returns, for an
 * edit the screen already shows: it is stored even if the page is reloaded the next moment.
 *
 * Dexie's own put commits only once the page has handled the write's reply, and a page that is
 * going away never does: on a slow device the edit was lost. The database must be open, which it
 * is for anything on screen; if it isn't, this is an ordinary put.
 */
export async function putAtOnce<T>(table: Table<T, string>, row: T): Promise<void> {
  const { db } = table
  if (!db.isOpen()) {
    await table.put(row)
    return
  }
  const transaction = db.backendDB().transaction(table.name, 'readwrite')
  const stored = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onabort = () => reject(transaction.error ?? new Error('The write was aborted'))
  })
  transaction.objectStore(table.name).put(toPlainData(row))
  transaction.commit()
  await stored
}
