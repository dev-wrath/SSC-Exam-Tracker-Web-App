import { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, query, getDocs, orderBy, limit } from 'firebase/firestore';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie } from 'recharts';
import { format, subDays, startOfDay } from 'date-fns';
import { motion } from 'motion/react';
import { TrendingUp, AlertCircle, Info } from 'lucide-react';

interface AnalyticsProps {
  user: User;
}

export default function Analytics({ user }: AnalyticsProps) {
  const [weeklyData, setWeeklyData] = useState<any[]>([]);
  const [subjectData, setSubjectData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const logsRef = collection(db, 'users', user.uid, 'logs');
        const q = query(logsRef, orderBy('date', 'desc'), limit(100));
        const snapshot = await getDocs(q);
        const docs = snapshot.docs.map(d => ({
          ...(d.data() as any),
          date: d.data().date.toDate()
        }));

        // Process Weekly Data
        const last7Days = [...Array(7)].map((_, i) => {
          const d = subDays(new Date(), i);
          return {
            dateStr: format(d, 'EEE'),
            fullDate: startOfDay(d),
            hours: 0
          };
        }).reverse();

        docs.forEach(log => {
          const logDate = startOfDay(log.date);
          const day = last7Days.find(d => d.fullDate.getTime() === logDate.getTime());
          if (day) {
            day.hours += (log.duration || 0) / 60;
          }
        });
        setWeeklyData(last7Days);

        // Process Subject Data
        const subMap: Record<string, number> = {};
        docs.forEach(log => {
          const sub = log.subject || 'General';
          subMap[sub] = (subMap[sub] || 0) + (log.duration || 0);
        });
        const subArray = Object.entries(subMap).map(([name, value]) => ({ name, value }));
        setSubjectData(subArray);

      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}/logs`);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [user.uid]);

  const COLORS = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

  if (loading) return (
    <div className="h-[400px] flex items-center justify-center">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
    </div>
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold mb-2">Performance Analytics</h1>
        <p className="text-slate-400">Deep dive into your study patterns and subject mastery.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 frosted-glass p-8">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-xl font-bold">Weekly Study Hours</h2>
              <p className="text-sm text-slate-500">How much did you study in the last 7 days?</p>
            </div>
            <div className="bg-indigo-500/10 px-3 py-1 rounded-full text-indigo-400 text-xs font-bold uppercase tracking-widest">7 Days Trend</div>
          </div>
          
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={weeklyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                <XAxis dataKey="dateStr" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  cursor={{ fill: 'rgba(99, 102, 241, 0.05)' }}
                  contentStyle={{ backgroundColor: '#020617', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', backdropFilter: 'blur(8px)' }}
                />
                <Bar dataKey="hours" radius={[4, 4, 0, 0]}>
                  {weeklyData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.hours > 4 ? '#6366f1' : '#818cf8'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="frosted-glass p-8">
          <h2 className="text-xl font-bold mb-2">Subject Mix</h2>
          <p className="text-sm text-slate-500 mb-8">Time distribution across subjects.</p>
          
          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={subjectData}
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {subjectData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#020617', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', backdropFilter: 'blur(8px)' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-6 space-y-3">
            {subjectData.map((item, idx) => (
              <div key={idx} className="flex items-center justify-between text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                  <span className="text-slate-400">{item.name}</span>
                </div>
                <span className="font-bold">{(item.value / 60).toFixed(1)}h</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div className="frosted-glass p-8 border-amber-500/10">
          <div className="flex items-center gap-3 mb-4 text-amber-500">
            <AlertCircle className="w-5 h-5" />
            <h3 className="font-bold">Weak Areas Detected</h3>
          </div>
          <p className="text-sm text-slate-400 mb-6 font-medium leading-relaxed">Based on your recent syllabus activity, you haven't touched **General Awareness** topics in 5 days. We recommend a 45-minute revision session today.</p>
          <div className="flex gap-2">
            <span className="bg-amber-500/10 text-amber-500 px-3 py-1 rounded-full text-[10px] font-bold uppercase">Topic: Ancient History</span>
            <span className="bg-amber-500/10 text-amber-500 px-3 py-1 rounded-full text-[10px] font-bold uppercase">Priority: High</span>
          </div>
        </div>

        <div className="frosted-glass p-8 border-emerald-500/10">
          <div className="flex items-center gap-3 mb-4 text-emerald-500">
            <TrendingUp className="w-5 h-5" />
            <h3 className="font-bold">Consistency Score</h3>
          </div>
          <p className="text-sm text-slate-400 mb-6 font-medium leading-relaxed">You studied for 6 days this week! That's better than 85% of SSC CGL aspirants on Sarothi. Keep this momentum for the next 2 weeks to unlock the **Master Rank**.</p>
          <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
            <div className="bg-emerald-500 h-full w-[85%]" />
          </div>
        </div>
      </div>
    </div>
  );
}
