import { useState, useEffect } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { doc, onSnapshot, updateDoc, setDoc } from 'firebase/firestore';
import { AVATARS } from '../constants';
import { LogOut, Settings, Award, Clock, Star, Edit2, Calendar } from 'lucide-react';
import { motion } from 'motion/react';
import { format } from 'date-fns';

interface ProfileProps {
  user: FirebaseUser;
  onLogout: () => void;
}

interface UserProfile {
  name: string;
  email: string;
  avatar: string;
  examType: string;
  targetDate: string;
  streak: number;
  totalHours: number;
  completionPercent: number;
  joinedAt: string;
}

export default function Profile({ user, onLogout }: ProfileProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [newName, setNewName] = useState('');

  useEffect(() => {
    const userRef = doc(db, 'users', user.uid);
    const unsubscribe = onSnapshot(userRef, (snapshot) => {
      if (snapshot.exists()) {
        setProfile(snapshot.data() as UserProfile);
        setNewName(snapshot.data().name);
      } else {
        // Init profile if doesn't exist
        const initialProfile: UserProfile = {
          name: user.displayName || 'Aspirant',
          email: user.email || '',
          avatar: AVATARS[0],
          examType: 'SSC CGL',
          targetDate: '2026-08-15T00:00:00Z',
          streak: 0,
          totalHours: 0,
          completionPercent: 0,
          joinedAt: new Date().toISOString()
        };
        setDoc(userRef, initialProfile as any).catch(err => handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`));
      }
    }, (err) => handleFirestoreError(err, OperationType.GET, `users/${user.uid}`));
    return unsubscribe;
  }, [user.uid]);

  const updateAvatar = async (url: string) => {
    const userRef = doc(db, 'users', user.uid);
    try {
      await updateDoc(userRef, { avatar: url });
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  const saveName = async () => {
    const userRef = doc(db, 'users', user.uid);
    try {
      await updateDoc(userRef, { name: newName });
      setIsEditing(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
    }
  };

  if (!profile) return null;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="frosted-glass p-10 flex flex-col md:flex-row items-center gap-10">
        <div className="relative group">
          <div className="w-40 h-40 rounded-3xl overflow-hidden bg-slate-900 border-4 border-white/5 group-hover:border-indigo-500/50 transition-all duration-500">
            <img src={profile.avatar} alt="Avatar" className="w-full h-full object-cover" />
          </div>
          <button className="absolute -bottom-2 -right-2 bg-indigo-600 p-2 rounded-lg text-white shadow-xl shadow-indigo-500/20 opacity-0 group-hover:opacity-100 transition-all">
            <Edit2 className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 text-center md:text-left">
          <div className="flex flex-col md:flex-row md:items-center gap-4 mb-2">
            {isEditing ? (
              <div className="flex items-center gap-2">
                <input
                  autoFocus
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && saveName()}
                  className="bg-slate-900 border border-slate-700 px-3 py-1 rounded-xl outline-none focus:border-indigo-500 transition-all"
                />
                <button onClick={saveName} className="px-3 py-1 bg-indigo-600 text-white text-xs font-bold rounded-lg uppercase">Save</button>
              </div>
            ) : (
              <div className="flex items-center gap-2 justify-center md:justify-start">
                <h1 className="text-4xl font-black text-white">{profile.name}</h1>
                <button onClick={() => setIsEditing(true)} className="p-1 hover:text-indigo-400 text-slate-500 transition-colors">
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
            <span className="bg-indigo-600/20 text-indigo-400 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest self-center md:self-auto border border-indigo-500/20">Aspirant Rank</span>
          </div>
          <p className="text-slate-400 text-lg mb-6">Preparing for <span className="text-white font-bold">{profile.examType} 2026</span></p>
          
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-4">
            <div className="flex items-center gap-2 px-4 py-2 bg-white/5 rounded-xl border border-white/5 backdrop-blur-md">
              <Calendar className="text-indigo-500 w-4 h-4" />
              <span className="text-sm font-medium">Joined {format(new Date(profile.joinedAt), 'MMM yyyy')}</span>
            </div>
            <button
              onClick={onLogout}
              className="flex items-center gap-2 px-4 py-2 bg-rose-500/5 text-rose-500 rounded-xl border border-rose-500/10 hover:bg-rose-500/10 transition-all active:scale-95"
            >
              <LogOut className="w-4 h-4" />
              <span className="text-sm font-bold">Sign Out</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <StatCard label="Total Study Time" value={`${profile.totalHours.toFixed(1)}h`} subLabel="Hours Focused" icon={<Clock className="text-indigo-500" />} />
        <StatCard label="Current Streak" value={`${profile.streak} Days`} subLabel="Daily Logging" icon={<Award className="text-amber-500" />} />
        <StatCard label="Overall Progress" value={`${Math.round(profile.completionPercent)}%`} subLabel="Syllabus Tracked" icon={<Star className="text-emerald-500" />} />
      </div>

      <div className="frosted-glass p-10">
        <h2 className="text-xl font-bold mb-8">Personalize Your Avatar</h2>
        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 gap-4">
          {AVATARS.map((url, idx) => (
            <button
              key={idx}
              onClick={() => updateAvatar(url)}
              className={`relative aspect-square rounded-2xl overflow-hidden bg-slate-900/50 border-2 transition-all hover:scale-105 backdrop-blur-sm ${profile.avatar === url ? 'border-indigo-500 shadow-xl shadow-indigo-500/20' : 'border-white/5 hover:border-white/20'}`}
            >
              <img src={url} alt={`Avatar ${idx}`} className="w-full h-full object-cover p-2" />
              {profile.avatar === url && (
                <div className="absolute top-2 right-2 flex items-center justify-center">
                  <div className="w-5 h-5 bg-indigo-500 rounded-full flex items-center justify-center shadow-lg transform scale-110">
                    <Star className="text-white w-2.5 h-2.5 fill-white" />
                  </div>
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className="flex justify-center pt-8">
        <p className="text-slate-600 text-xs text-center leading-relaxed">
          Sarothi Prep Dashboard v1.0.4<br/>
          Designed for high-performance SSC CGL Preparation.
        </p>
      </div>
    </div>
  );
}

function StatCard({ label, value, subLabel, icon }: { label: string, value: string, subLabel: string, icon: any }) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="frosted-glass p-8 text-center md:text-left"
    >
      <div className="flex items-center justify-center md:justify-start gap-4 mb-6">
        <div className="p-3 bg-white/5 rounded-2xl border border-white/10 backdrop-blur-md">
          {icon}
        </div>
      </div>
      <h3 className="text-slate-400 text-xs font-bold uppercase tracking-widest mb-1">{label}</h3>
      <div className="text-3xl font-black text-white mb-1">{value}</div>
      <p className="text-slate-500 text-[10px] font-bold uppercase">{subLabel}</p>
    </motion.div>
  );
}
