import { Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useApp } from '../context'
import { EXPENSE_CATEGORIES, guessCategory } from '../lib/categories'
import { round3, toISODate, uid } from '../lib/format'
import { toast } from '../lib/toast'
import type { CategoryId, Transaction, TxKind } from '../types'
import { CATEGORY_ICONS } from './categoryIcons'
import { Modal, Segmented } from './ui'

export function TransactionForm({ initial, onClose }: { initial?: Transaction; onClose: () => void }) {
  const { t, update } = useApp()
  const [kind, setKind] = useState<TxKind>(initial?.kind ?? 'expense')
  const [amount, setAmount] = useState(initial ? String(initial.amount) : '')
  const [merchant, setMerchant] = useState(initial?.merchant ?? '')
  const [date, setDate] = useState(() => initial?.date ?? toISODate(new Date()))
  const [category, setCategory] = useState<CategoryId>(initial?.category ?? 'food')
  const [note, setNote] = useState(initial?.note ?? '')
  const [touchedCat, setTouchedCat] = useState(Boolean(initial))
  const [error, setError] = useState('')

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const value = Number(amount.replace(',', '.'))
    if (!Number.isFinite(value) || value <= 0) {
      setError(t('tx.amount'))
      return
    }
    const tx: Transaction = {
      id: initial?.id ?? uid('tx'),
      date,
      amount: round3(value),
      kind,
      merchant: merchant.trim() || (kind === 'income' ? t('tx.income') : t(`cat.${category}`)),
      category: kind === 'income' ? 'income' : category,
      note: note.trim() || undefined,
      accountId: initial?.accountId,
    }
    update((s) => ({
      ...s,
      transactions: (initial ? s.transactions.map((x) => (x.id === tx.id ? tx : x)) : [tx, ...s.transactions]).sort((a, b) =>
        b.date.localeCompare(a.date),
      ),
    }))
    toast(t('set.saved'))
    onClose()
  }

  const remove = () => {
    if (!initial || !confirm(t('tx.deleteConfirm'))) return
    update((s) => ({ ...s, transactions: s.transactions.filter((x) => x.id !== initial.id) }))
    onClose()
  }

  return (
    <Modal
      title={initial ? t('tx.editTitle') : t('tx.add')}
      onClose={onClose}
      footer={
        <>
          {initial && (
            <button type="button" className="btn btn-danger" onClick={remove}>
              <Trash2 size={16} /> {t('common.delete')}
            </button>
          )}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            {t('common.cancel')}
          </button>
          <button type="submit" form="tx-form" className="btn btn-primary">
            {t('common.save')}
          </button>
        </>
      }
    >
      <form id="tx-form" onSubmit={submit} className="stack">
        <Segmented
          full
          label={t('tx.category')}
          value={kind}
          onChange={setKind}
          options={[
            { value: 'expense', label: t('tx.expense') },
            { value: 'income', label: t('tx.income') },
          ]}
        />
        <label className="field">
          <span>{t('tx.amount')}</span>
          <input
            className="input amount-input num"
            inputMode="decimal"
            placeholder="0.000"
            value={amount}
            onChange={(e) => {
              setAmount(e.target.value)
              setError('')
            }}
            aria-invalid={Boolean(error)}
            required
          />
        </label>
        <div className="grid-2">
          <label className="field">
            <span>{t('tx.merchant')}</span>
            <input
              className="input"
              value={merchant}
              onChange={(e) => {
                setMerchant(e.target.value)
                if (!touchedCat && kind === 'expense') {
                  const g = guessCategory(e.target.value)
                  if (g !== 'other' && g !== 'income') setCategory(g)
                }
              }}
              placeholder="Talabat"
            />
          </label>
          <label className="field">
            <span>{t('tx.date')}</span>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </label>
        </div>
        {kind === 'expense' && (
          <div className="field">
            <span className="field-label" id="cat-label">
              {t('tx.category')}
            </span>
            <div className="cat-picker" role="group" aria-labelledby="cat-label">
              {EXPENSE_CATEGORIES.map((c) => {
                const Icon = CATEGORY_ICONS[c.id]
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={category === c.id}
                    style={{ ['--c' as string]: c.color }}
                    onClick={() => {
                      setCategory(c.id)
                      setTouchedCat(true)
                    }}
                  >
                    <Icon size={18} />
                    {t(`cat.${c.id}`)}
                  </button>
                )
              })}
            </div>
          </div>
        )}
        <label className="field">
          <span>
            {t('tx.note')} <small>({t('common.optional')})</small>
          </span>
          <input className="input" value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
      </form>
    </Modal>
  )
}
