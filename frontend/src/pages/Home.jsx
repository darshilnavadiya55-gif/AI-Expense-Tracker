import { Link, Navigate } from 'react-router-dom';
import { ArrowRight, ArrowDown, ScanLine, ChartPie, Sparkles, Wallet, ListFilter, PenLine, Wifi, TrendingDown, Check } from 'lucide-react';
import { PublicHeader } from '../components/PublicHeader';
import { useAuth } from '../context/useAuth';

const features = [
  [ScanLine, 'Receipt scanning', 'Upload a receipt and check the merchant, date and total before saving.'],
  [Wallet, 'Monthly budgets', 'Set a spending limit and see how much of your budget is left this month.'],
  [ChartPie, 'Spending analytics', 'Filter by category, compare monthly trends and see a forecast based on recent spending.'],
  [PenLine, 'Manual entry', 'Log cash and card purchases with a category, payment method and notes.'],
  [ListFilter, 'Transaction history', 'Search by merchant, category or note. Delete mistakes or export your records as a CSV.'],
  [Sparkles, 'Spending assistant', 'Ask which category costs the most or how much you can still spend this month.'],
];

function Preview() {
  return <div className="preview" role="img" aria-label="Example spending summary showing a scanned receipt and a weekly spending chart">
    <div className="bank">
      <svg viewBox="0 0 400 250" aria-hidden="true">
        {Array.from({length:38}, (_,i) => <path key={i} d={`M${65+i*5} 270 Q${75+i*4} ${105+i*4} 260 ${130+i*3} T430 ${-70+i*6}`} />)}
      </svg>
      <div className="flex items-center justify-between"><strong>Antigravity Pay</strong><Wifi className="rotate-90" size="1.4em"/></div>
      <div className="chip"/>
      <div className="digits">•••• &nbsp; •••• &nbsp; •••• &nbsp; 4829</div>
      <div className="rings"/>
    </div>
    <div className="summary">
      <div className="flex justify-between items-center">Weekly spending <span><TrendingDown size="1.1em"/>12%</span></div>
      <strong>₹8,450</strong>
      <div className="bars">{[48,72,37,94,61,80,43].map((value,i) =>
        <div key={i}><i style={{height:value+'%'}}/>{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i]}</div>)}</div>
    </div>
    <div className="verified"><Check size="2.3em" strokeWidth={3}/>Receipt scanned</div>
  </div>;
}

export function Home(props) {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) return <Navigate to="/dashboard" replace/>;
  return <>
    <PublicHeader home {...props}/>
    <main className="landing">
      <section className="hero wrap">
        <div>
          <span className="eyebrow"><Sparkles size={16}/> AI-powered expense tracker</span>
          <h1>Know where<br/>your <em>money goes.</em></h1>
          <p>Scan receipts, track daily expenses and stay on budget with a clear view of your spending.</p>
          <div className="flex gap-3 flex-wrap">
            <Link className="action" to="/register">Get started <ArrowRight size={18}/></Link>
            <a className="action outline-link" href="#guide">How it works <ArrowDown size={17}/></a>
          </div>
        </div>
        <Preview/>
      </section>
      <section id="features"><div className="wrap">
        <h2>Explore the features</h2>
        <div className="feature-grid">{features.map(([Icon,title,body]) =>
          <article key={title}><Icon/><h3>{title}</h3><p>{body}</p></article>)}</div>
      </div></section>
      <section id="guide" className="wrap">
        <h2>How it works</h2>
        <ol>
          <li><h3>Set up your profile</h3><p>Sign up with your name, email and password. Open My Profile to choose your currency, enter a monthly budget and save your changes. Use the sun or moon to switch themes.</p></li>
          <li><h3>Record a purchase</h3><p>Open Add Expense and enter the amount, merchant and date, then choose a category and payment method. Or drop a JPG or PNG up to 5 MB and 16 megapixels into Receipt Scanner. Correct any details and save the expense.</p></li>
          <li><h3>Review your spending</h3><p>Open Dashboard to check your budget, search transactions or select Export CSV. Ask the spending assistant about this month, then open Analytics to compare categories over time.</p></li>
        </ol>
        <Link className="action" to="/register">Create account <ArrowRight size={18}/></Link>
      </section>
    </main>
    <footer className="wrap flex flex-wrap justify-center gap-5 py-10 font-semibold text-[var(--accent)]">
      <a href="/blog">Money guides</a><a href="/calculator">Budget calculator</a>
      <a href="/about">About</a><a href="/privacy">Privacy</a>
      <a href="/terms">Terms</a><a href="/contact">Contact</a>
    </footer>
  </>;
}
