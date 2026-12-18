import { useEffect, useState } from 'react'

export type Route = 'dashboard' | 'transactions' | 'subscriptions' | 'budgets' | 'insights' | 'accounts' | 'settings'

const ROUTES: Route[] = ['dashboard', 'transactions', 'subscriptions', 'budgets', 'insights', 'accounts', 'settings']

function read(): Route {
  const h = window.location.hash.replace(/^#\/?/, '').split('?')[0] as Route
  return ROUTES.includes(h) ? h : 'dashboard'
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(read)
  useEffect(() => {
    const on = () => {
      setRoute(read())
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export function navigate(route: Route): void {
  window.location.hash = `/${route}`
}
