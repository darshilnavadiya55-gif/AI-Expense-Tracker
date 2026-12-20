import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'

const vite = await createServer({
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true },
})
try {
  const load = path => vite.ssrLoadModule('/src/' + path)
  const { AuthContext } = await load('context/useAuth.js')
  const { ToastProvider } = await load('components/ui/Toast.jsx')
  const { AppLayout } = await load("layouts/AppLayout.jsx")
  const profile = { name: 'Tester', budget: 500, currency: 'INR', email: 'tester@example.com', avatar: '/test.png' }
  const entries = [{ id: 'one', amount: 24.5, date: new Date().toISOString().slice(0,10),
    category: 'Food', vendor: 'Local Cafe', notes: '', paymentMethod: 'Cash' }]
  for (const name of ['Home', 'Login', 'Register', 'Dashboard', 'AddExpense', 'Analytics', 'Profile', 'ReceiptUpload']) {
    const Page = (await load('pages/' + name + '.jsx'))[name]
    const paths = { Dashboard: '/dashboard', AddExpense: '/add-expense', Analytics: '/analytics', Profile: '/profile', ReceiptUpload: '/receipts' }
    const path = paths[name]
    for (const darkMode of [false, true]) {
      for (const expenses of [[], entries]) {
        const props = { profile: { ...profile, darkMode }, expenses, currency: profile.currency, darkMode }
        const page = h(Page, props)
        const content = path ? h(Routes, null, h(Route, { element: h(AppLayout, props) },
          h(Route, { path, element: page }))) : page
        const html = renderToStaticMarkup(h('div', { className: darkMode ? 'dark' : '' },
          h(MemoryRouter, { initialEntries: [path || '/'] },
            h(AuthContext.Provider, { value: { isAuthenticated: Boolean(path) } },
              h(ToastProvider, null, content)))))
        assert.ok(html.length > 200, name)
        assert.ok(html.includes(darkMode ? 'Use light mode' : 'Use dark mode'))
        if (path) {
          assert.ok(html.includes('aria-current="page"'))
          assert.ok(html.includes('<main'))
        }
        if (name === 'Dashboard' && expenses.length) {
          assert.match(html, /Local Cafe/)
          assert.match(html, /Export CSV/)
          assert.match(html, /₹24.50/)
        }
      }
    }
    console.log(name, 'passed in light and dark modes')
  }
  const { getAIAdvisorResponse } = await load('services/mockAi.js')
  assert.match(getAIAdvisorResponse('categories', entries, 500, 'INR'), /Food/)
  assert.match(getAIAdvisorResponse('budget', entries, 500, 'INR'), /475.50/)
  assert.match(getAIAdvisorResponse('save', entries, 500, 'INR'), /2.45/)
  console.log('Assistant passed')
} finally {
  await vite.close()
}
