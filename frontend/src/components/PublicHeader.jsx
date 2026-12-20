import { Link } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';

export function PublicHeader({ darkMode, toggleTheme, home = false }) {
  return <header className="public-header">
    <div className="wrap">
      <Link className="brand" to="/"><img src="/favicon.svg" alt="" />Antigravity Pay</Link>
      {home && <nav><a href="#features">Features</a><a href="#guide">How it works</a><a href="/blog">Guides</a><a href="/calculator">Calculator</a></nav>}
      <div className="actions">
        <button aria-label={darkMode ? 'Use light mode' : 'Use dark mode'} onClick={toggleTheme}>
          {darkMode ? <Sun size={19}/> : <Moon size={19}/>}
        </button>
        {home && <><Link className="sign" to="/login">Sign in</Link><Link className="action" to="/register">Sign up</Link></>}
      </div>
    </div>
  </header>;
}
