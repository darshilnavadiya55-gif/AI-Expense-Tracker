import { PublicHeader } from '../components/PublicHeader';
import { useState } from 'react';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import { Mail, Lock, LogIn } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent } from '../components/ui/Card';
import { useToast } from '../components/ui/useToast';
import { useAuth } from '../context/useAuth';
import { api } from '../services/api';

export const Login = (theme) => {
  const navigate = useNavigate();
  const toast = useToast();
  const { login, isAuthenticated } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);

  // If already authenticated, skip login page
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.login(email.trim(), password, remember);
      login();
      toast.success('Successfully signed in! Welcome back.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message || 'Incorrect email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <PublicHeader {...theme}/>
      <main className="auth max-w-md mx-auto px-4 py-12 md:py-20">
        <Card>
          <CardContent className="p-8">
            <div className="mb-6">
              <h3 className="text-3xl font-bold">
                Sign in to your account
              </h3>
              <p className="text-xs text-slate-400 mt-1 font-medium">
                Enter your email and password to view your expenses.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Email address"
                id="email"
                type="email"
                autoComplete="username"
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                icon={Mail}
                required
              />

              <Input
                label="Password"
                id="password"
                type="password"
                autoComplete="current-password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                icon={Lock}
                required
              />

              <div className="flex items-center justify-between text-xs font-semibold py-1">
                <label className="flex items-center text-slate-400 select-none cursor-pointer">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={e => setRemember(e.target.checked)}
                    className="mr-2 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-600"
                  />
                  Remember me
                </label>
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={loading}
                className="w-full mt-2 cursor-pointer"
                icon={LogIn}
              >
                {loading ? 'Authenticating...' : 'Sign In'}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Footer Link */}
        <p className="text-center text-slate-400 text-sm mt-6 font-medium">
          Don't have an account?{' '}
          <Link to="/register" className="text-indigo-600 dark:text-indigo-300 hover:underline font-semibold">
            Create account
          </Link>
        </p>
      </main>
    </>
  );
};
