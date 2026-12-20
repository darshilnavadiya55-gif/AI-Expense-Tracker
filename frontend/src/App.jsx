import { Home } from './pages/Home';
import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { ToastProvider } from './components/ui/Toast';
import { AuthProvider } from './context/AuthContext';
import { useAuth } from './context/useAuth';
import { AppLayout } from './layouts/AppLayout';
import { useExpenses } from './hooks/useExpenses';

// Pages
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { Dashboard } from './pages/Dashboard';
import { AddExpense } from './pages/AddExpense';
import { ReceiptUpload } from './pages/ReceiptUpload';
import { Analytics } from './pages/Analytics';
import { Profile } from './pages/Profile';

// ---------------------------------------------------------------------------
// ProtectedRoute — redirects unauthenticated users to /login
// ---------------------------------------------------------------------------
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return children;
};

// ---------------------------------------------------------------------------
// AuthListener — listens for the 'auth:logout' event dispatched by api.js
// when a 401 is received, and forces a React-aware redirect to /login.
// ---------------------------------------------------------------------------
const AuthListener = () => {
  const { expire } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const handler = () => {
      expire();
      navigate('/login', { replace: true });
    };
    window.addEventListener('auth:logout', handler);
    return () => window.removeEventListener('auth:logout', handler);
  }, [expire, navigate]);

  return null;
};

// ---------------------------------------------------------------------------
// Inner app shell — needs to be inside BrowserRouter for hooks to work
// ---------------------------------------------------------------------------
function AppShell() {
  const { isAuthenticated } = useAuth();
  return <SessionRoutes key={String(isAuthenticated)} />;
}

function SessionRoutes() {
  const { loading, loadError, expenses, profile, addExpense, deleteExpense, updateProfile, clearAllData } = useExpenses();

  const theme = { darkMode: profile.darkMode, toggleTheme: () => updateProfile({ darkMode: !profile.darkMode }) };
  return (
    <>
      <AuthListener />
      <Routes>
        <Route path="/" element={<Home {...theme} />} />
        <Route path="/login" element={<Login {...theme} />} />
        <Route path="/register" element={<Register {...theme} />} />

        {/* Protected Routes */}
        <Route

          element={
            <ProtectedRoute>
              {loadError ? <main className="p-8">Could not load your account. {loadError}
                <button onClick={() => window.location.reload()}>Retry</button></main>
                : loading ? <div className="p-8">Loading account…</div>
                : <AppLayout profile={profile} updateProfile={updateProfile} expenses={expenses} />}
            </ProtectedRoute>
          }
        >

          <Route
            path="dashboard"
            element={
              <Dashboard
                loading={loading}
                expenses={expenses}
                deleteExpense={deleteExpense}
                profile={profile}
              />
            }
          />
          <Route
            path="add-expense"
            element={<AddExpense currency={profile.currency} addExpense={addExpense} />}
          />
          <Route
            path="receipts"
            element={<ReceiptUpload currency={profile.currency} addExpense={addExpense} />}
          />
          <Route
            path="analytics"
            element={<Analytics expenses={expenses} profile={profile} />}
          />
          <Route
            path="profile"
            element={
              <Profile
                profile={profile}
                updateProfile={updateProfile}
                clearAllData={clearAllData}
              />
            }
          />
        </Route>

        {/* Catch-all */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </>
  );
}

// ---------------------------------------------------------------------------
// Root App
// ---------------------------------------------------------------------------
function App() {
  return (
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
