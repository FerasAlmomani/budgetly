export type ToastTone = 'success' | 'error' | 'info'
export interface ToastMessage {
  id: number
  text: string
  tone: ToastTone
}

type Listener = (t: ToastMessage) => void
const listeners = new Set<Listener>()
let seq = 0

export function toast(text: string, tone: ToastTone = 'success'): void {
  const msg = { id: ++seq, text, tone }
  listeners.forEach((l) => l(msg))
}

export function onToast(l: Listener): () => void {
  listeners.add(l)
  return () => {
    listeners.delete(l)
  }
}
