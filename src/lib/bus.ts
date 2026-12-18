import type { Transaction } from '../types'

type Handler = (tx?: Transaction) => void
const handlers = new Set<Handler>()

/** Opens the add/edit transaction sheet from anywhere in the app. */
export function openTransaction(tx?: Transaction): void {
  handlers.forEach((h) => h(tx))
}

export function onOpenTransaction(h: Handler): () => void {
  handlers.add(h)
  return () => {
    handlers.delete(h)
  }
}
