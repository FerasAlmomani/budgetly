import { CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useApp } from '../context'
import { categoryMeta } from '../lib/categories'
import { onToast, type ToastMessage } from '../lib/toast'
import type { CategoryId } from '../types'
import { CATEGORY_ICONS } from './categoryIcons'

export function CategoryAvatar({ category, size = 40 }: { category: CategoryId; size?: number }) {
  const meta = categoryMeta(category)
  const Icon = CATEGORY_ICONS[category]
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, background: `color-mix(in srgb, ${meta.color} 16%, transparent)`, color: meta.color }}
    >
      <Icon size={Math.round(size * 0.45)} strokeWidth={2.2} />
    </span>
  )
}

export function Modal({
  title,
  onClose,
  children,
  footer,
  labelledBy,
}: {
  title: ReactNode
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  labelledBy?: string
}) {
  const { t } = useApp()
  const ref = useRef<HTMLDivElement>(null)
  const autoId = useId()
  const titleId = labelledBy ?? autoId
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    const el = ref.current
    const first = el?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])')
    first?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && el) {
        const items = [...el.querySelectorAll<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
          (n) => !n.hasAttribute('disabled'),
        )
        if (!items.length) return
        const a = items[0]
        const z = items[items.length - 1]
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault()
          z.focus()
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault()
          a.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
      prev?.focus?.()
    }
  }, [onClose])

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby={titleId} ref={ref}>
        <div className="modal-head">
          <h2 id={titleId}>{title}</h2>
          <button className="btn btn-ghost btn-icon btn-sm" onClick={onClose} aria-label={t('common.close')} data-close>
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  )
}

export function Progress({ value, max, tone, label, light }: { value: number; max: number; tone?: 'ok' | 'warn' | 'over'; label: string; light?: boolean }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0
  return (
    <div
      className={`progress ${tone ?? ''} ${light ? 'light' : ''}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <span style={{ width: `${pct}%` }} />
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
  full,
}: {
  value: T
  options: { value: T; label: ReactNode }[]
  onChange: (v: T) => void
  label: string
  full?: boolean
}) {
  return (
    <div className={`segmented ${full ? 'full' : ''}`} role="group" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function Toaster() {
  const [items, setItems] = useState<ToastMessage[]>([])
  useEffect(
    () =>
      onToast((m) => {
        setItems((xs) => [...xs, m])
        setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== m.id)), 3200)
      }),
    [],
  )
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((m) => (
        <div key={m.id} className="toast">
          {m.tone === 'success' ? <CheckCircle2 size={18} /> : m.tone === 'error' ? <XCircle size={18} /> : <Info size={18} />}
          {m.text}
        </div>
      ))}
    </div>
  )
}
