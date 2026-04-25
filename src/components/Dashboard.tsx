import { useState, useEffect } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { doc, onSnapshot, collection, query, where, getDocs, setDoc } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { Target, Clock, BookOpen, Calendar, TrendingUp, Trophy, Sparkles } from 'lucide-react';
import { GoogleGenAI } from "@google/genai";
import { format, differenceInDays } from 'date-fns';
import { SYLLABUS_DATA } from '../constants';

interface DashboardProps {
  user: FirebaseUser;
}

interface UserProfile {
  name: string;
  email: string;
  completionPercent: number;
  totalHours: number;
  targetDate: string;
  streak: number;
  avatar?: string;
  joinedAt: string;
  examType: string;
}

interface SubjectProgress {
  label: string;
  progress: number;
  color: string;
}

export default function Dashboard({ user }: DashboardProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [syllabusCounts, setSyllabusCounts] = useState({ total: 0, completed: 0 });
  const [subjectProgress, setSubjectProgress] = useState<SubjectProgress[]>([]);
  const [todayHours, setTodayHours] = useState(0);
  const [aiTip, setAiTip] = useState<string>('');

  useEffect(() => {
    const fetchAiTip = async () => {
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
        const response = await ai.models.generateContent({
          model: "gemini-3-flash-preview",
          contents: "Give a short, motivating study tip (15 words max) for an SSC CGL aspirant who is preparing Quantitative Aptitude and Reasoning today.",
          config: {
            systemInstruction: "You are a specialized SSC CGL tutor. Be concise, professional, and encouraging.",
          }
        });
        setAiTip(response.text);
      } catch (err) {
        setAiTip("Focus on your basics. Speed comes with conceptual clarity.");
      }
    };
    fetchAiTip();

    // Listen to user profile
    const userDoc = doc(db, 'users', user.uid);
    const unsubscribeProfile = onSnapshot(userDoc, (docSnap) => {
      if (docSnap.exists()) {
        setProfile(docSnap.data() as UserProfile);
      } else {
        // Init profile for new users
        const newProfile = {
          name: user.displayName || 'Aspirant',
          email: user.email || '',
          avatar: 'https://api.dicebear.com/7.x/pixel-art/svg?seed=Adventurer',
          examType: 'SSC CGL',
          targetDate: '2026-08-15T00:00:00Z',
          streak: 1,
          totalHours: 0,
          completionPercent: 0,
          joinedAt: new Date().toISOString()
        };
        setDoc(userDoc, newProfile);
      }
    }, (err) => handleFirestoreError(err, OperationType.GET, `users/${user.uid}`));

    // Fetch syllabus and calculate progress
    const fetchSyllabus = async () => {
      try {
        const syllabusRef = collection(db, 'users', user.uid, 'syllabus');
        const q = query(syllabusRef);
        const snapshot = await getDocs(q);
        const completedDocs = snapshot.docs.filter(d => d.data().isCompleted);
        const completedCount = completedDocs.length;
        
        // Calculate subject-wise progress
        const countsBySubject: Record<string, number> = {};
        completedDocs.forEach(d => {
          const data = d.data();
          countsBySubject[data.subject] = (countsBySubject[data.subject] || 0) + 1;
        });

        const progressList: SubjectProgress[] = [
          { label: "Quantitative Aptitude", progress: 0, color: "from-blue-600 to-cyan-500 shadow-blue-500/20" },
          { label: "Reasoning", progress: 0, color: "from-violet-600 to-fuchsia-500 shadow-violet-500/20" },
          { label: "English", progress: 0, color: "from-pink-600 to-rose-500 shadow-pink-500/20" },
          { label: "General Awareness", progress: 0, color: "from-amber-600 to-orange-500 shadow-amber-500/20" }
        ];

        let totalTopicsCount = 0;
        const updatedProgressList = progressList.map(item => {
          const subjectKey = item.label as keyof typeof SYLLABUS_DATA;
          const subjectData = SYLLABUS_DATA[subjectKey];
          let subjectTotal = 0;
          
          if (subjectData) {
            Object.values(subjectData).forEach(subtopics => {
              subjectTotal += (subtopics as string[]).length;
            });
          }

          totalTopicsCount += subjectTotal;
          const completedInSubject = countsBySubject[item.label] || 0;
          return {
            ...item,
            progress: subjectTotal > 0 ? Math.round((completedInSubject / subjectTotal) * 100) : 0
          };
        });

        setSubjectProgress(updatedProgressList);
        setSyllabusCounts({ total: totalTopicsCount, completed: completedCount });

        // Sync total completion percent to profile if it differs significantly
        if (profile && totalTopicsCount > 0) {
          const currentPercent = Math.round((completedCount / totalTopicsCount) * 100);
          if (Math.abs(profile.completionPercent - currentPercent) > 1) {
             setDoc(userDoc, { completionPercent: currentPercent }, { merge: true });
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}/syllabus`);
      }
    };
    fetchSyllabus();

    // Fetch today's study logs
    const fetchTodayLogs = async () => {
      try {
        const logsRef = collection(db, 'users', user.uid, 'logs');
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const q = query(logsRef, where('date', '>=', today));
        const snapshot = await getDocs(q);
        const mins = snapshot.docs.reduce((acc, curr) => acc + (curr.data().duration || 0), 0);
        setTodayHours(mins / 60);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}/logs`);
      }
    };
    fetchTodayLogs();

    return () => {
      unsubscribeProfile();
    };
  }, [user.uid, profile?.completionPercent]);

  const targetDate = profile?.targetDate ? new Date(profile.targetDate) : new Date('2026-08-15');
  const daysRemaining = differenceInDays(targetDate, new Date());
  
  // Smart Algorithm: 1 topic per 4 hours. 
  const totalTopicsCount = syllabusCounts.total || 71; // Fallback to 71 (current total in SYLLABUS_DATA)
  const remainingTopics = Math.max(0, totalTopicsCount - syllabusCounts.completed);
  const hoursPerTopic = 4;
  const totalHoursNeeded = remainingTopics * hoursPerTopic;
  const dailyHoursRequired = daysRemaining > 0 ? totalHoursNeeded / daysRemaining : 0;

  const stats = [
    { label: 'Syllabus Complete', value: `${syllabusCounts.total ? Math.round((syllabusCounts.completed / syllabusCounts.total) * 100) : 0}%`, subValue: `${syllabusCounts.completed}/${syllabusCounts.total} Topics`, icon: <BookOpen className="text-indigo-500" />, color: 'indigo' },
    { label: 'Target Study', value: `${dailyHoursRequired.toFixed(1)}h`, subValue: 'Required Daily', icon: <Target className="text-emerald-500" />, color: 'emerald' },
    { label: 'Today\'s Effort', value: `${todayHours.toFixed(1)}h`, subValue: 'Logged Today', icon: <Clock className="text-amber-500" />, color: 'amber' },
    { label: 'Days Left', value: daysRemaining.toString(), subValue: format(targetDate, 'MMM dd, yyyy'), icon: <Calendar className="text-rose-500" />, color: 'rose' },
  ];

  return (
    <div className="space-y-8">
      <header className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Welcome Back, {user.displayName}</h1>
          <p className="text-slate-400">Target Exam: {format(targetDate, 'MMM dd, yyyy')}</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="bg-white/5 border border-white/10 rounded-full px-4 py-1.5 flex items-center gap-2">
            <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
            <span className="text-xs font-medium text-slate-300">Online</span>
          </div>
          <div className="w-10 h-10 rounded-full border-2 border-indigo-500/30 p-0.5">
            <img src={profile?.avatar || "https://api.dicebear.com/7.x/avataaars/svg?seed=Aman"} alt="avatar" className="rounded-full bg-slate-800" />
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, idx) => (
          <motion.div
            key={idx}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: idx * 0.1 }}
            className="frosted-glass p-6"
          >
            <div className="flex items-center justify-between mb-4">
              <div className={`p-2 rounded-lg bg-${stat.color === 'emerald' ? 'emerald' : stat.color === 'amber' ? 'amber' : stat.color === 'rose' ? 'rose' : 'indigo'}-500/20`}>
                {stat.icon}
              </div>
              <TrendingUp className="text-slate-600 w-4 h-4" />
            </div>
            <p className="text-slate-400 text-xs font-medium uppercase tracking-wider">{stat.label}</p>
            <h3 className="text-2xl font-bold mt-1 text-white">{stat.value}</h3>
            <p className="text-[10px] text-slate-500 mt-1 uppercase tracking-widest">{stat.subValue}</p>
          </motion.div>
        ))}
      </div>

      <AnimatePresence>
        {aiTip && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-indigo-600/10 border border-indigo-500/20 rounded-2xl p-4 flex items-center gap-4"
          >
            <div className="p-2 bg-indigo-600 rounded-lg">
              <Sparkles className="text-white w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-indigo-400 uppercase tracking-widest mb-1">AI Daily Tip</p>
              <p className="text-sm font-medium text-slate-200">"{aiTip.trim()}"</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 frosted-glass p-8">
          <div className="flex justify-between items-center mb-8">
            <h2 className="text-lg font-semibold">Subject-wise Progress</h2>
            <button className="text-xs text-indigo-400 font-medium hover:underline">View Roadmap</button>
          </div>
          
          <div className="space-y-6">
            {subjectProgress.length > 0 ? subjectProgress.map((item, idx) => (
              <ProgressBar key={idx} label={item.label} progress={item.progress} color={item.color} />
            )) : (
              <div className="space-y-6 opacity-40 animate-pulse">
                <div className="h-12 bg-white/5 rounded-xl"></div>
                <div className="h-12 bg-white/5 rounded-xl"></div>
                <div className="h-12 bg-white/5 rounded-xl"></div>
                <div className="h-12 bg-white/5 rounded-xl"></div>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-6">
          <div className="frosted-glass p-8 bg-indigo-500/5 border-indigo-500/20">
            <div className="flex items-center gap-3 mb-6">
              <Trophy className="text-indigo-500 w-6 h-6" />
              <h2 className="text-xl font-bold">Rank & Streak</h2>
            </div>
            
            <div className="text-center py-6">
              <div className="relative inline-block">
                <div className="w-32 h-32 rounded-full border-4 border-indigo-500/20 flex items-center justify-center">
                  <div className="text-4xl font-black">{profile?.streak || 1}</div>
                </div>
                <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-indigo-600 px-3 py-1 rounded-full text-[10px] font-bold uppercase whitespace-nowrap">Day Streak</div>
              </div>
              
              <div className="mt-8 space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Current Rank</span>
                  <span className="font-bold text-indigo-400 italic">Intermediate II</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-400">Top Percentile</span>
                  <span className="font-bold">Top 5%</span>
                </div>
              </div>
              
              <button className="w-full mt-8 bg-indigo-600 text-white py-3 rounded-xl font-bold text-sm hover:bg-indigo-700 transition-colors">
                Claim Daily Bonus
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ProgressBar({ label, progress, color }: { label: string, progress: number, color: string }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium text-slate-300">{label}</span>
        <span className="text-sm font-bold text-slate-100">{progress}%</span>
      </div>
      <div className="h-8 w-full bg-slate-900/50 rounded-lg flex items-center p-1 border border-white/5">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${progress}%` }}
          className={`h-full bg-gradient-to-r ${color} rounded-md shadow-2xl relative`}
        >
          <div className="absolute inset-0 bg-white/10 rounded-md"></div>
        </motion.div>
      </div>
    </div>
  );
}

