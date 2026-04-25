import { LayoutDashboard, BookOpen, Clock, BarChart3, User, LogOut } from 'lucide-react';
import { motion } from 'motion/react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export default function Sidebar({ activeTab, setActiveTab }: SidebarProps) {
  const menuItems = [
    { id: 'dashboard', icon: <LayoutDashboard />, label: 'Dashboard' },
    { id: 'subjects', icon: <BookOpen />, label: 'Subjects' },
    { id: 'pomodoro', icon: <Clock />, label: 'Study Timer' },
    { id: 'stats', icon: <BarChart3 />, label: 'Analytics' },
    { id: 'profile', icon: <User />, label: 'Profile' },
  ];

  return (
    <aside className="hidden lg:flex flex-col w-64 fixed h-screen sidebar-glass border-r border-white/5">
      <div className="p-8">
        <div className="flex items-center gap-3 mb-10">
          <div className="bg-indigo-600 rounded-xl p-2 shadow-lg shadow-indigo-500/20">
            <LayoutDashboard className="text-white w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold tracking-tight text-white">SAROTHI <span className="text-indigo-500">SSC</span></h2>
        </div>

        <nav className="space-y-1">
          {menuItems.map((item) => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full flex items-center gap-4 px-4 py-3 rounded-xl transition-all ${
                activeTab === item.id 
                  ? 'nav-active font-medium' 
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <div className={activeTab === item.id ? 'text-indigo-400' : 'text-slate-500'}>
                {item.icon}
              </div>
              {item.label}
              {activeTab === item.id && (
                <motion.div
                  layoutId="sidebarActive"
                  className="ml-auto w-1.5 h-1.5 rounded-full bg-indigo-500 shadow-[0_0_8px_#6366f1]"
                />
              )}
            </button>
          ))}
        </nav>
      </div>

      <div className="mt-auto p-8 border-t border-white/5">
        <div className="bg-indigo-500/10 border border-indigo-500/20 rounded-2xl p-4">
          <div className="flex justify-between items-end mb-2">
            <span className="text-[10px] text-indigo-400 font-bold uppercase tracking-wider">STREAK</span>
            <span className="text-lg font-bold text-white">12 Days</span>
          </div>
          <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
            <div className="bg-indigo-500 h-full w-[85%]" />
          </div>
        </div>
      </div>
    </aside>
  );
}
