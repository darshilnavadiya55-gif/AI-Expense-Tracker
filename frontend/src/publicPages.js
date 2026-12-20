import { guides } from './guides.js'

const origin = 'https://ai-expense-tracker-fuaz.onrender.com'
const links = { blog: 'Money guides', calculator: 'Budget calculator', about: 'About', privacy: 'Privacy', terms: 'Terms', contact: 'Contact' }
const nav = Object.entries(links).map(([path, label]) => `<a href="/${path}">${label}</a>`).join('')
const cards = Object.entries(guides).map(([slug, [title, summary]], i) =>
  `<a class="card" href="/blog/${slug}"><small>GUIDE ${String(i + 1).padStart(2, '0')} ↗</small><strong>${title}</strong>${summary}</a>`).join('')

function publicFiles(email) {
  const pages = {
    blog: ['Money guides', 'Practical ways to plan a month, check receipts and understand everyday spending.', `<section>${cards}</section>`],
    calculator: ['Monthly budget calculator', 'Try a 50/30/20 split using your monthly take-home pay. Your input stays in this browser.',
      `<label for="pay">Monthly income (₹)</label>
       <input id="pay" type="number" min="0" max="999999999" step="0.01" value="40000">
       <output for="pay"></output><p><a href="/blog/budget-split">How to adjust the split →</a></p>
       <script src="/budget.js" defer></script>`],
    about: ['About Antigravity Pay', 'Antigravity Pay is a personal expense tracker for people who want to understand their spending.',
      '<p>Record purchases by hand or scan a receipt, review category totals and compare spending with your budget. You can export your records as a CSV.</p><p>Start with our free guides and calculator without an account, or <a href="/register">create an account</a> to keep a spending history.</p>'],
    privacy: ['Privacy policy', 'This page explains how Antigravity Pay uses information when you track expenses.',
      `<h2>Account and records</h2><p>We store your name, email, password hash, preferences and expenses in MongoDB to operate your account and generate reports. Session cookies keep you signed in. Browser storage helps synchronise sessions across tabs. Our hosting provider Render processes requests including IP addresses.</p>
       <h2>Receipts and analysis</h2><p>The server processes uploaded images to extract text. When AI features are configured, Google Gemini may receive receipt text or details such as recent expenses, category totals and your budget to produce results. Remove sensitive details before uploading. You can enter purchases manually.</p>
       <h2>Your controls</h2><p>Export expenses from the dashboard or delete individual entries. Deleting an expense does not close your account. See <a href="/contact">Contact</a> for support availability. </p>
       <h2>Advertising on Money guides</h2><p>If you allow ads, Google AdSense and its partners may use cookies, IP addresses, device identifiers and browsing activity to display, personalise and measure ads. We do not send your expense records to Google for advertising. The tracker and calculator do not load the ad script.</p>
       <p>Your choice is stored for this browser tab. Select Ad choices on any guide to change it. Declining stops future ad requests after reload. To remove existing cookies use your browser settings. Learn <a href="https://policies.google.com/technologies/partner-sites">how Google uses data</a> or review <a href="https://myadcenter.google.com/">Google ad settings</a>.</p>`],
    terms: ['Terms of use', 'Use Antigravity Pay to organise your own spending records.',
      '<h2>Using your account</h2><p>Keep your credentials private. Only upload information you have permission to use. Do not attempt to access another account or disrupt the service.</p><h2>Checking results</h2><p>Receipt extraction and forecasts can be inaccurate. Verify entries before saving and keep copies of important records. Guides and calculator results are educational examples. They do not provide personalised financial advice.</p>'],
    contact: ['Contact', 'For help, describe the page, what you expected and what happened.',
      (email && /^[\w.+-]+@[\w.-]+\.\w+$/.test(email) ? `<p><a href="mailto:${email}">${email}</a></p>` : '<p>Private support is currently unavailable. For public feedback, see the <a href="https://github.com/darshilnavadiya55-gif/AI-Expense-Tracker/issues">project issue tracker</a>.</p>') +
      '<p>Never post personal details, passwords, screenshots of transactions or receipts in public.</p>']
  }
  for (const [slug, [title, summary, ...steps]] of Object.entries(guides)) {
    pages['blog/' + slug] = [title, summary, steps.map((step, i) => `<p><b>0${i + 1}</b> ${step}</p>`).join('') +
      '<p><a href="/blog">← All guides</a> · <a href="/calculator">Try the calculator →</a></p>']
  }
  const files = {
    'robots.txt': `User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`,
    'sitemap.xml': `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${['', ...Object.keys(pages)].map(path => `<url><loc>${origin}/${path}</loc></url>`).join('')}</urlset>`
  }
  for (const [path, [title, summary, body]] of Object.entries(pages)) {
    files[path + '.html'] = `<!doctype html><html lang="en"><head><meta charset="utf-8">
      <meta name="google-adsense-account" content="ca-pub-3859689268325901">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      ${path === 'blog' || path.startsWith('blog/') ? '<!--guide-ads-->' : ''}
      <title>${title} | Antigravity Pay</title><meta name="description" content="${summary}">
      <link rel="canonical" href="${origin}/${path}"><link rel="stylesheet" href="/reading.css">
      <link rel="icon" href="/favicon.svg"></head><body>
      <header><a href="/"><img src="/favicon.svg" width="32" alt="">Antigravity Pay</a><a href="/login">Sign in →</a></header>
      <main><nav>${nav}</nav><h1>${title}</h1><p class="intro">${summary}</p>${body}</main></body></html>`
  }
  return files
}

export function publicPages() {
  let files
  return {
    name: 'public-pages',
    configResolved(config) { files = publicFiles(config.env.VITE_SUPPORT_EMAIL) },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url.split('?')[0].slice(1)
        const html = files[path + '.html']
        if (!html && !['robots.txt', 'sitemap.xml'].includes(path)) return next()
        res.setHeader('Content-Type', html ? 'text/html; charset=utf-8' : path.endsWith('xml') ? 'application/xml' : 'text/plain')
        res.end(html || files[path])
      })
    },
    generateBundle() {
      for (const [fileName, source] of Object.entries(files)) this.emitFile({ type: 'asset', fileName, source })
    }
  }
}
