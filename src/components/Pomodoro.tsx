import { useState, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, addDoc, doc, setDoc } from 'firebase/firestore';
import { Play, Pause, RotateCcw, Coffee, Book, Volume2, VolumeX, CheckCircle, Zap } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface PomodoroProps {
  user: User;
}

export default function Pomodoro({ user }: PomodoroProps) {
  const [minutes, setMinutes] = useState(25);
  const [seconds, setSeconds] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [mode, setMode] = useState<'study' | 'break'>('study');
  const [selectedTime, setSelectedTime] = useState(25);
  const [isSoundEnabled, setIsSoundEnabled] = useState(true);
  const [showComplete, setShowComplete] = useState(false);
  
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (isActive) {
      timerRef.current = setInterval(() => {
        if (seconds > 0) {
          setSeconds(seconds - 1);
        } else if (minutes > 0) {
          setMinutes(minutes - 1);
          setSeconds(59);
        } else {
          handleTimerComplete();
        }
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isActive, minutes, seconds]);

  const handleTimerComplete = async () => {
    setIsActive(false);
    if (isSoundEnabled) {
      // Play sound logic would go here
    }
    
    if (mode === 'study') {
      try {
        const logId = `log_${Date.now()}`;
        const logRef = collection(db, 'users', user.uid, 'logs');
        await addDoc(logRef, {
          userId: user.uid,
          duration: selectedTime,
          subject: "General Study",
          date: new Date(),
        });

        // Update total hours in profile
        const userRef = doc(db, 'users', user.uid);
        await setDoc(userRef, {
          totalHours: (user.displayName === 'test' ? 0 : 0) + (selectedTime / 60) // Placeholder logic, actual fetching needed for perfect sync
        }, { merge: true });

        setShowComplete(true);
        setTimeout(() => setShowComplete(false), 5000);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/logs`);
      }
    }
    
    // Switch mode
    if (mode === 'study') {
      setMode('break');
      setMinutes(5);
    } else {
      setMode('study');
      setMinutes(selectedTime);
    }
    setSeconds(0);
  };

  const toggleTimer = () => setIsActive(!isActive);

  const resetTimer = () => {
    setIsActive(false);
    setMinutes(selectedTime);
    setSeconds(0);
  };

  const changeTime = (t: number) => {
    setSelectedTime(t);
    setMinutes(t);
    setSeconds(0);
    setIsActive(false);
    setMode('study');
  };

  const progress = ((minutes * 60 + seconds) / (selectedTime * 60)) * 100;
  const strokeDashoffset = (2 * Math.PI * 60) * (progress / 100);

  return (
    <div className="max-w-2xl mx-auto space-y-8">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-2">Focus Timer</h1>
        <p className="text-slate-400">Deep concentration work sessions for SSC CGL mastery.</p>
      </div>

      <div className="frosted-glass p-12 relative overflow-hidden flex flex-col items-center">
        <AnimatePresence>
          {showComplete && (
            <motion.div
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="absolute top-4 bg-indigo-600 text-white px-6 py-2 rounded-full font-bold flex items-center gap-2 z-10 shadow-xl shadow-indigo-900/40"
            >
              <CheckCircle className="w-5 h-5" />
              Session Logged Successfully!
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex justify-center gap-3 mb-12">
          {[25, 45, 60, 90].map((t) => (
            <button
              key={t}
              onClick={() => changeTime(t)}
              className={`px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-widest transition-all ${
                selectedTime === t && mode === 'study'
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/20'
                : 'bg-white/5 text-slate-400 hover:text-slate-200 border border-white/5'
              }`}
            >
              {t}m
            </button>
          ))}
        </div>

        <div className="relative w-72 h-72 flex items-center justify-center">
          <svg className="absolute w-full h-full rotate-[-90deg]">
            <circle cx="144" cy="144" r="130" fill="none" stroke="rgba(255,255,255,0.03)" strokeWidth="10" />
            <motion.circle 
              cx="144" cy="144" r="130" 
              fill="none" 
              stroke="#6366f1" 
              strokeWidth="10" 
              strokeDasharray={2 * Math.PI * 130}
              initial={{ strokeDashoffset: 0 }}
              animate={{ strokeDashoffset: (2 * Math.PI * 130) * (1 - (minutes * 60 + seconds) / (selectedTime * 60)) }}
              strokeLinecap="round"
              className="shadow-2xl"
            />
          </svg>
          <div className="text-center relative z-10">
            <motion.div
              key={mode}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`text-6xl font-mono font-bold tabular-nums text-white`}
            >
              {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
            </motion.div>
            <div className={`flex items-center justify-center gap-2 mt-4 font-bold uppercase tracking-[0.2em] text-[10px] ${mode === 'study' ? 'text-indigo-400' : 'text-emerald-400'}`}>
              {mode === 'study' ? <Book className="w-3.5 h-3.5" /> : <Coffee className="w-3.5 h-3.5" />}
              {mode === 'study' ? 'Focusing' : 'Break Time'}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-center gap-6 mt-12">
          <button
            onClick={resetTimer}
            className="p-4 rounded-full bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 transition-all border border-white/5"
          >
            <RotateCcw className="w-5 h-5" />
          </button>
          
          <button
            onClick={toggleTimer}
            className={`px-10 py-5 rounded-2xl flex items-center justify-center transition-all font-black uppercase tracking-widest text-sm ${
              isActive 
                ? 'bg-white/10 text-white border border-white/20' 
                : 'bg-indigo-600 text-white shadow-xl shadow-indigo-600/30'
            }`}
          >
            {isActive ? 'Pause Session' : 'Start Session'}
          </button>

          <button
            onClick={() => setIsSoundEnabled(!isSoundEnabled)}
            className="p-4 rounded-full bg-white/5 text-slate-400 hover:text-white hover:bg-white/10 transition-all border border-white/5"
          >
            {isSoundEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="frosted-glass p-6 flex items-start gap-4">
          <div className="p-3 bg-indigo-500/10 rounded-xl">
            <Zap className="text-indigo-500 w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold mb-1">Focus Tips</h4>
            <p className="text-sm text-slate-400">Put your phone away and close unnecessary tabs to maintain absolute focus.</p>
          </div>
        </div>
        <div className="frosted-glass p-6 flex items-start gap-4">
          <div className="p-3 bg-emerald-500/10 rounded-xl">
            <Coffee className="text-emerald-500 w-5 h-5" />
          </div>
          <div>
            <h4 className="font-bold mb-1">Short Breaks</h4>
            <p className="text-sm text-slate-400">Step away from your screen, stretch, and hydrate during the 5-minute break.</p>
          </div>
        </div>
      </div>
    </div>
  );
}
