import { useState, useEffect } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth, signInWithGoogle, logOut } from './lib/firebase';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import Syllabus from './components/Syllabus';
import Analytics from './components/Analytics';
import Profile from './components/Profile';
import Pomodoro from './components/Pomodoro';
import { Layout, LogIn } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('dashboard');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="glass-card p-10 max-w-md w-full"
        >
          <div className="bg-blue-500/20 w-16 h-16 rounded-2xl flex items-center justify-center mx-auto mb-6">
            <Layout className="text-blue-500 w-8 h-8" />
          </div>
          <h1 className="text-3xl font-bold mb-2">Sarothi Online</h1>
          <p className="text-slate-400 mb-8">The ultimate dashboard for SSC CGL aspirants. Track your progress, stay focused, and crack the exam.</p>
          <button
            onClick={signInWithGoogle}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-6 rounded-xl flex items-center justify-center gap-3 transition-all"
          >
            <LogIn className="w-5 h-5" />
            Sign in with Google
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex">
      {/* Sidebar - Desktop */}
      <Sidebar activeTab={activeTab} setActiveTab={setActiveTab} />
      
      {/* Main Content */}
      <main className="flex-1 lg:ml-64 p-6 lg:p-10 mb-20 lg:mb-0">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, x: 10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -10 }}
            transition={{ duration: 0.2 }}
          >
            {activeTab === 'dashboard' && <Dashboard user={user} />}
            {activeTab === 'subjects' && <Syllabus user={user} />}
            {activeTab === 'pomodoro' && <Pomodoro user={user} />}
            {activeTab === 'stats' && <Analytics user={user} />}
            {activeTab === 'profile' && <Profile user={user} onLogout={logOut} />}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Mobile Navigation - Bottom Bar */}
      <nav className="lg:hidden fixed bottom-6 left-6 right-6 glass-card px-4 py-3 flex items-center justify-around z-50">
        <NavButton icon={<Layout />} label="Home" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
        <NavButton icon={<Layout />} label="Syllabus" active={activeTab === 'subjects'} onClick={() => setActiveTab('subjects')} />
        <NavButton icon={<Layout />} label="Timer" active={activeTab === 'pomodoro'} onClick={() => setActiveTab('pomodoro')} />
        <NavButton icon={<Layout />} label="Stats" active={activeTab === 'stats'} onClick={() => setActiveTab('stats')} />
        <NavButton icon={<Layout />} label="User" active={activeTab === 'profile'} onClick={() => setActiveTab('profile')} />
      </nav>
    </div>
  );
}

function NavButton({ icon, label, active, onClick }: { icon: any, label: string, active: boolean, onClick: () => void }) {
  return (
    <button onClick={onClick} className={`p-2 rounded-lg flex flex-col items-center gap-1 transition-all ${active ? 'text-blue-500 bg-blue-500/10' : 'text-slate-400'}`}>
      {icon}
      <span className="text-[10px] font-medium">{label}</span>
    </button>
  );
}
