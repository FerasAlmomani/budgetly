import {
  ArcElement,
  BarController,
  BarElement,
  DoughnutController,
  LineController,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineElement,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js'
import { useMemo } from 'react'
import { Bar, Doughnut } from 'react-chartjs-2'
import { useApp } from '../context'
import { categoryMeta } from '../lib/categories'
import type { CategoryId } from '../types'

ChartJS.register(ArcElement, BarController, BarElement, DoughnutController, LineController, CategoryScale, LinearScale, LineElement, PointElement, Tooltip, Legend, Filler)

function cssVar(name: string): string {
  return getComputedStyle(document.documentElement).getPropertyValue(name).trim()
}

function withAlpha(hex: string, a: number): string {
  const m = hex.match(/^#([0-9a-f]{6})$/i)
  if (!m) return hex
  const n = parseInt(m[1], 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

export function TrendChart({ labels, spend, income }: { labels: string[]; spend: number[]; income: number[] }) {
  const { t, money, state } = useApp()
  const theme = state.settings.theme
  const rtl = state.settings.lang === 'ar'

  const { data, options } = useMemo(() => {
    void theme // recompute colours when the theme changes
    const brand = cssVar('--brand') || '#5046e5'
    const mint = cssVar('--mint') || '#10b981'
    const grid = cssVar('--border') || '#e5e7f0'
    const text = cssVar('--text-3') || '#6b7190'
    const data: ChartData<'bar' | 'line', number[], string> = {
      labels,
      datasets: [
        {
          type: 'bar' as const,
          label: t('dash.trendSpend'),
          data: spend,
          backgroundColor: spend.map((_, i) => (i === spend.length - 1 ? brand : withAlpha(brand, 0.35))),
          borderRadius: 8,
          borderSkipped: false,
          maxBarThickness: 38,
          order: 2,
        },
        {
          type: 'line' as const,
          label: t('dash.trendIncome'),
          data: income,
          borderColor: mint,
          backgroundColor: mint,
          borderWidth: 2.5,
          pointRadius: 3.5,
          pointHoverRadius: 5,
          tension: 0.35,
          order: 1,
        },
      ],
    }
    const options: ChartOptions<'bar'> = {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 700 },
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          position: 'top',
          align: 'end',
          rtl,
          labels: { color: text, usePointStyle: true, pointStyle: 'rectRounded', boxWidth: 8, boxHeight: 8, font: { size: 12, weight: 600 } },
        },
        tooltip: {
          rtl,
          padding: 10,
          cornerRadius: 10,
          callbacks: { label: (ctx) => ` ${ctx.dataset.label}: ${money(Number(ctx.raw))}` },
        },
      },
      scales: {
        x: { reverse: rtl, grid: { display: false }, border: { display: false }, ticks: { color: text, font: { size: 12 } } },
        y: {
          position: rtl ? 'right' : 'left',
          grid: { color: grid },
          border: { display: false },
          ticks: { color: text, font: { size: 11 }, maxTicksLimit: 5, callback: (v) => money(Number(v), { compact: true }) },
        },
      },
    }
    return { data, options }
  }, [labels, spend, income, t, money, theme, rtl])

  return (
    <div className="chart-box">
      <Bar data={data as ChartData<'bar', number[], string>} options={options} aria-label={t('dash.trend')} role="img" />
    </div>
  )
}

export function CategoryDonut({ data: values, total }: { data: [CategoryId, number][]; total: number }) {
  const { t, money, state } = useApp()
  const theme = state.settings.theme
  const { data, options } = useMemo(() => {
    void theme
    const surface = cssVar('--surface') || '#fff'
    const data: ChartData<'doughnut', number[], string> = {
      labels: values.map(([c]) => t(`cat.${c}`)),
      datasets: [
        {
          data: values.map(([, v]) => v),
          backgroundColor: values.map(([c]) => categoryMeta(c).color),
          borderColor: surface,
          borderWidth: 3,
          hoverOffset: 6,
          borderRadius: 4,
        },
      ],
    }
    const options: ChartOptions<'doughnut'> = {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '72%',
      animation: { animateRotate: true, duration: 800 },
      plugins: {
        legend: { display: false },
        tooltip: { padding: 10, cornerRadius: 10, callbacks: { label: (ctx) => ` ${money(Number(ctx.raw))}` } },
      },
    }
    return { data, options }
  }, [values, t, money, theme])

  return (
    <div className="donut-wrap">
      <div className="donut-box">
        <Doughnut data={data} options={options} aria-label={t('dash.categories')} role="img" />
        <div className="donut-center">
          <strong className="num">{money(total, { compact: true })}</strong>
          <span>{t('dash.spent')}</span>
        </div>
      </div>
      <ul className="legend">
        {values.slice(0, 6).map(([c, v]) => (
          <li key={c}>
            <span className="dot" style={{ background: categoryMeta(c).color }} />
            <span>{t(`cat.${c}`)}</span>
            <span className="num">{money(v, { compact: true })}</span>
            <span className="pct num">{total > 0 ? Math.round((v / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
