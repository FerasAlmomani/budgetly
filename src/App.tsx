import { Layout } from './components/Layout'
import { Toaster } from './components/ui'
import { useApp } from './context'
import { useRoute } from './lib/router'
import { Accounts } from './pages/Accounts'
import { Budgets } from './pages/Budgets'
import { Dashboard } from './pages/Dashboard'
import { Insights } from './pages/Insights'
import { Onboarding } from './pages/Onboarding'
import { Settings } from './pages/Settings'
import { Subscriptions } from './pages/Subscriptions'
import { Transactions } from './pages/Transactions'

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
          <Page />
        </Layout>
      ) : (
        <Onboarding />
      )}
      <Toaster />
    </>
  )
}
