# Budgetly: smart money for university students in Jordan

**Live demo: [ferasalmomani.github.io/budgetly](https://ferasalmomani.github.io/budgetly/)**. It opens with a full demo profile, so there's nothing to sign up for.

Budgetly is a personal-finance web app built for students in Jordan. It tracks spending in Jordanian dinars, finds recurring subscriptions you may have forgotten, links bank accounts and e-wallets through a simulated Open Finance consent flow, and turns your numbers into plain-language insights. The UI comes in English and Arabic, with full right-to-left support.

![Budgetly dashboard](docs/dashboard.png)

| Arabic · RTL · dark | Mobile | Open Finance consent (sandbox) |
| --- | --- | --- |
| ![Arabic RTL dark mode](docs/dashboard-ar-dark.png) | ![Mobile layout](docs/mobile.png) | ![Link account consent screen](docs/link-account.png) |

## Background: FinTech Rally 2025

Budgetly started as a team project at **FinTech Rally 2025, Universities Edition**. That hackathon was run by **JoPACC** (Jordan Payments and Clearing Company) through the **JOIN Fincubator**, and the finals were in July 2025. About 30 teams from 11 Jordanian universities took part.

The idea we pitched was a smart finance platform for university students with four parts:

- expense tracking
- subscription management
- bank-account linking through Open Finance APIs
- LLM-powered spending insights

The original hackathon code is lost. This repository is a full rebuild of the same idea as a working, production-quality app.

Originally built with teammates at FinTech Rally 2025.

## Features

- **Dashboard:** shows your balance, spending this month against your budget, a "safe to spend per day" figure until your next allowance, savings-goal progress, a 6-month income/spending trend, a category donut chart, upcoming bills and subscriptions, and your top insights.
- **Transactions:**
  - Add, edit and delete transactions, sorted into 9 student categories: Food, Transport, Uni fees, Books, Subscriptions, Entertainment, Shopping, Bills and Other.
  - Search and filter by category or month. Merchant names are auto-categorised.
  - **CSV import/export:** reads Budgetly's own format as well as typical bank exports (`DD/MM/YYYY` dates, debit/credit columns).
- **Subscriptions manager:**
  - Detects recurring charges on its own: the same merchant charged weekly, monthly or yearly at a stable amount.
  - Shows monthly and annual cost, plus the next renewal date for each one.
  - Flags **cancel candidates**: plans that overlap (Spotify + Anghami, Netflix + Shahid) and plans you mark as rarely used. It also flags price increases.
- **Account linking (simulated Open Finance):**
  - Choose a Jordanian bank (Arab Bank, Housing Bank, Jordan Islamic Bank, and more), an e-wallet (Orange Money, Zain Cash, Dinarak) or a **CliQ alias**.
  - Review a read-only consent screen, then pass a sandbox OTP step.
  - Budgetly imports realistic local transactions: Careem, Talabat, JETT, Carrefour, the uni cafeteria, telecom top-ups and so on.
  - The whole flow is clearly labelled **"Demo — sandbox data"**.
- **Smart insights:** a rule-based engine that runs entirely in the browser. It covers:
  - safe-to-spend per day, after bills that are about to renew
  - spending pace compared with the same day last month
  - category spikes against your 3-month average
  - budget alerts at 80% and 100%
  - subscription waste
  - price increases
  - savings-goal projections, including whether you'll hit the deadline
  - your top merchant
- **Optional AI summary:** paste your own key for any OpenAI-compatible endpoint (endpoint URL, model and key fields) to get a written monthly summary.
  - The key is stored only in `localStorage` and is never included in backups.
  - Only aggregated totals are sent, never raw transactions.
  - The app works fully without a key.
- **Budgets and goals:** set a monthly limit per category, with progress bars and alerts. Savings goals have progress rings, deadlines and quick contributions.
- **Bilingual EN/AR:** full RTL layout, Arabic number formatting and dinar formatting (`JD 12.500` / `١٢٫٥٠٠ د.أ`).
- **PWA:** installable, with a manifest, icons and an offline-capable service worker. The layout is mobile-first, with a bottom tab bar and an add button on phones.
- **Accessible:**
  - semantic landmarks and a skip link
  - labelled form controls
  - focus-trapped dialogs that close with Escape
  - visible focus rings
  - `prefers-reduced-motion` support
  - light, dark and system themes

All data stays in your browser (`localStorage`). Use **Settings → Export backup** to save a JSON copy.

## Architecture

```
src/
├── providers/              Open Finance adapter layer
│   ├── types.ts            FinanceProvider interface (institutions, consent, accounts, transactions, revoke)
│   ├── mockProvider.ts     Deterministic sandbox provider with Jordanian banks, wallets and CliQ
│   └── index.ts            Active provider + mappers to app models
├── lib/
│   ├── insights.ts         Rule-based insights engine (pure, unit-tested)
│   ├── subscriptions.ts    Recurring-charge detection, duplicate/unused/price-rise flags (pure, unit-tested)
│   ├── analytics.ts        Monthly/category aggregations, allowance cycle
│   ├── llm.ts              Optional OpenAI-compatible summary (aggregated payload only)
│   ├── csv.ts              CSV import/export
│   ├── demo.ts             Seeded 6-month student demo dataset
│   ├── i18n.ts             English/Arabic dictionaries
│   └── format.ts           JOD formatting, dates, merchant normalisation
├── components/             Layout, charts (Chart.js), dialogs, link-account flow
├── pages/                  Dashboard, Transactions, Subscriptions, Budgets, Insights, Accounts, Settings, Onboarding
├── store.tsx               App state (React context) persisted to localStorage
└── context.ts              useApp() hook
```

**Plugging in a real Open Finance API.** The UI only ever talks to the `FinanceProvider` interface:

```ts
interface FinanceProvider {
  listInstitutions(): Promise<Institution[]>
  authorize(request: ConsentRequest, credentials: { username: string; otp: string }): Promise<Consent>
  fetchAccounts(consent: Consent): Promise<ProviderAccount[]>
  fetchTransactions(consent: Consent, accountId: string, range: { from: string; to: string }): Promise<ProviderTransaction[]>
  revoke(consentId: string): Promise<void>
}
```

A production version would implement this interface against a bank's account-information API. A small backend would hold the client credentials and run the redirect-based consent. To switch, replace the `provider` export in `src/providers/index.ts`.

**The insights engine** is a pure function: `generateInsights(state, today)` returns a list of `Insight` objects. Each one has a `kind`, a `severity`, raw `params` and a `priority`. The UI handles localisation and money formatting, which keeps the engine language-agnostic and easy to test.

## Tech stack

React 19, TypeScript, Vite, Chart.js (`react-chartjs-2`), lucide icons and hand-written CSS with design tokens (no UI framework). Tests use Vitest and linting uses oxlint. GitHub Actions builds, tests and deploys the app to GitHub Pages.

## Run locally

```bash
git clone https://github.com/FerasAlmomani/budgetly.git
cd budgetly
npm install
npm run dev        # http://localhost:5173/budgetly/
```

```bash
npm test           # unit tests (insights engine, subscription detection, CSV)
npm run lint       # oxlint
npm run build      # type-check + production build into dist/
```

No environment variables or API keys are needed. The optional AI summary is set up from the app's Settings page at runtime.

## Tests

`src/lib/*.test.ts` covers:

- **Subscription detection:** monthly, yearly and inactive plans; merchant-name variants; rejecting food orders and irregular purchases; price-increase, duplicate and rarely-used flags.
- **Insights engine:** safe-to-spend with upcoming renewals subtracted, month-over-month pace, budget thresholds, category spikes, subscription waste, and on-track/off-track savings projections.
- **CSV:** round-trips with quotes and commas, and bank-style debit/credit exports.

## License

MIT
