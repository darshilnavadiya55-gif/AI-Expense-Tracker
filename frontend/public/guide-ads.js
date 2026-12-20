const key = 'guide-ads-choice'
const nonce = document.currentScript.nonce
const panel = document.createElement('aside')
panel.className = 'ad-choice'
panel.innerHTML = `
  <button type="button" hidden>Ad choices</button>
  <div>
    <p>Allow Google and its partners to use cookies and browsing activity for personalised ads and measurement on Money guides? You can read every guide either way. <a href="/privacy">Privacy policy</a></p>
    <button type="button">Allow ads</button>
    <button type="button">Decline</button>
  </div>`
document.querySelector('main nav').after(panel)
const [edit, allow, decline] = panel.querySelectorAll('button')
const details = panel.querySelector('div')
let choice
try {
  choice = sessionStorage.getItem(key)
} catch {
  // Storage is optional. Never infer permission from an unavailable preference.
}

function renderChoice() {
  edit.hidden = !choice
  details.hidden = !!choice
}

function loadAds() {
  const publisher = document.querySelector('meta[name="google-adsense-account"]').content
  const script = document.createElement('script')
  script.async = true
  script.crossOrigin = 'anonymous'
  script.nonce = nonce
  script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + publisher
  document.head.append(script)
}

function choose(next) {
  const previous = choice
  choice = next
  try {
    sessionStorage.setItem(key, next)
  } catch {
    // Apply the choice to this page only.
  }
  renderChoice()
  if (previous === next) return
  if (choice === 'allow') loadAds()
  else if (previous === 'allow') location.reload()
}

edit.onclick = () => {
  edit.hidden = true
  details.hidden = false
  allow.focus()
}
allow.onclick = () => choose('allow')
decline.onclick = () => choose('decline')
renderChoice()
if (choice === 'allow') loadAds()
