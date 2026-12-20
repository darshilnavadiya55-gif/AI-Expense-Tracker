import { PublicHeader } from '../components/PublicHeader';
import { useState } from 'react';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import { Mail, Lock, User as UserIcon, UserPlus } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent } from '../components/ui/Card';
import { useToast } from '../components/ui/useToast';
import { useAuth } from '../context/useAuth';
import { api } from '../services/api';

export const Register = (theme) => {
  const navigate = useNavigate();
  const toast = useToast();
  const { login, isAuthenticated } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  // Redirect if already logged in
  if (isAuthenticated) return <Navigate to="/dashboard" replace />;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.register(name.trim(), email.trim(), password);
      // Save the visitor's theme before the dashboard loads the new profile.
      try {
        await api.updateProfile({ darkMode: theme.darkMode });
      } catch {
        toast.error('Could not save your theme. You can change it in My Profile.');
      }
      login();
      toast.success('Account created successfully! Welcome to Antigravity Pay.');
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.message || 'Failed to create account.');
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
                Create your account
              </h3>
              <p className="text-xs text-slate-400 mt-1 font-medium">
                Start tracking your expenses and monthly budget.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Full name"
                id="name"
                minLength={2}
                maxLength={50}
                autoComplete="name"
                type="text"
                placeholder="John Doe"
                value={name}
                onChange={(e) => setName(e.target.value)}
                icon={UserIcon}
                required
              />

              <Input
                label="Email address"
                id="email"
                type="email"
                autoComplete="email"
                placeholder="john@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                icon={Mail}
                required
              />

              <Input
                label="Password (15–72 characters, up to 72 bytes)"
                minLength={15}
                maxLength={72}
                autoComplete="new-password"
                id="password"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                icon={Lock}
                required
              />

              <div className="flex items-center text-xs font-semibold py-1">
                <label className="flex items-center text-slate-400 select-none cursor-pointer">
                  <input
                    type="checkbox"
                    required
                    className="mr-2 rounded border-slate-700 bg-slate-800 text-indigo-600 focus:ring-indigo-600"
                  />
                  I agree to the Terms and Privacy Policy
                </label>
              </div>

              <Button
                type="submit"
                variant="primary"
                disabled={loading}
                className="w-full mt-2 cursor-pointer"
                icon={UserPlus}
              >
                {loading ? 'Registering...' : 'Get Started'}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-sm mt-5">
          <a className="underline" href="/terms">Terms of use</a> · <a className="underline" href="/privacy">Privacy policy</a>
        </p>
        <p className="text-center text-slate-400 text-sm mt-6 font-medium">
          Already have an account?{' '}
          <Link to="/login" className="text-indigo-600 dark:text-indigo-300 hover:underline font-semibold">
            Sign In
          </Link>
        </p>
      </main>
    </>
  );
};
