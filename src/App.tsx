import { lazy, Suspense } from 'react'
import { Layout } from './components/Layout'
import { Toaster } from './components/ui'
import { useApp } from './context'
import { useRoute } from './lib/router'
import { Dashboard } from './pages/Dashboard'

// The dashboard is the landing route and ships in the main bundle; every other
// page is split into its own chunk and fetched on first visit.
const Transactions = lazy(() => import('./pages/Transactions').then((m) => ({ default: m.Transactions })))
const Subscriptions = lazy(() => import('./pages/Subscriptions').then((m) => ({ default: m.Subscriptions })))
const Budgets = lazy(() => import('./pages/Budgets').then((m) => ({ default: m.Budgets })))
const Insights = lazy(() => import('./pages/Insights').then((m) => ({ default: m.Insights })))
const Accounts = lazy(() => import('./pages/Accounts').then((m) => ({ default: m.Accounts })))
const Settings = lazy(() => import('./pages/Settings').then((m) => ({ default: m.Settings })))
const Onboarding = lazy(() => import('./pages/Onboarding').then((m) => ({ default: m.Onboarding })))

const PAGES = {
  dashboard: Dashboard,
  transactions: Transactions,
  subscriptions: Subscriptions,
  budgets: Budgets,
  insights: Insights,
  accounts: Accounts,
  settings: Settings,
}

export default function App() {
  const { state } = useApp()
  const route = useRoute()
  const Page = PAGES[route]

  return (
    <>
      {state.onboarded ? (
        <Layout route={route}>
          <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
            <Page />
          </Suspense>
        </Layout>
      ) : (
        <Suspense fallback={null}>
          <Onboarding />
        </Suspense>
      )}
      <Toaster />
    </>
  )
}
