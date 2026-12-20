import { Outlet } from 'react-router-dom';
import { Sidebar } from '../components/Sidebar';
import { Navbar } from '../components/Navbar';

export const AppLayout = ({ profile, updateProfile, expenses }) => {
  return (
    <div className="workspace min-h-screen bg-slate-50 dark:bg-slate-950 font-sans text-slate-800 dark:text-slate-100 flex relative overflow-hidden transition-colors duration-300">
      
      <Sidebar profile={profile} />

      {/* Main Content Workspace */}
      <div className="flex-1 flex flex-col min-h-screen relative z-10 overflow-hidden">
        
        {/* Top Navbar */}
        <Navbar expenses={expenses} profile={profile} updateProfile={updateProfile} />
        
        {/* Page Inner Container */}
        <main className="flex-1 overflow-y-auto px-6 py-8">
          <div className="max-w-7xl mx-auto w-full">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
