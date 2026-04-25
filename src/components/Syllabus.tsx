import { useState, useEffect } from 'react';
import { User } from 'firebase/auth';
import { SYLLABUS_DATA } from '../constants';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { collection, doc, setDoc, query, getDocs, deleteDoc } from 'firebase/firestore';
import { CheckCircle2, Circle, ChevronRight, Search, LayoutGrid, List as ListIcon, Filter } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SyllabusProps {
  user: User;
}

export default function Syllabus({ user }: SyllabusProps) {
  const [completedItems, setCompletedItems] = useState<Set<string>>(new Set());
  const [searchTerm, setSearchTerm] = useState('');
  const [activeSubject, setActiveSubject] = useState<string>(Object.keys(SYLLABUS_DATA)[0]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newTopic, setNewTopic] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const [customTopics, setCustomTopics] = useState<Record<string, string[]>>({});

  useEffect(() => {
    const fetchSyllabus = async () => {
      try {
        const syllabusRef = collection(db, 'users', user.uid, 'syllabus');
        const snapshot = await getDocs(query(syllabusRef));
        const completed = new Set<string>();
        const custom: Record<string, string[]> = {};
        
        snapshot.docs.forEach(d => {
          const data = d.data();
          if (data.isCompleted) {
            completed.add(d.id);
          }
          if (data.topic === "Custom") {
            if (!custom[data.subject]) custom[data.subject] = [];
            custom[data.subject].push(data.subtopic);
          }
        });
        setCompletedItems(completed);
        setCustomTopics(custom);
      } catch (err) {
        console.error("Error fetching syllabus", err);
      } finally {
        setLoading(false);
      }
    };
    fetchSyllabus();
  }, [user.uid]);

  const toggleItem = async (subject: string, topic: string, subtopic: string) => {
    const itemId = `${subject}-${topic}-${subtopic}`.replace(/\s+/g, '_').toLowerCase();
    const newCompleted = new Set(completedItems);
    
    try {
      const itemRef = doc(db, 'users', user.uid, 'syllabus', itemId);
      if (newCompleted.has(itemId)) {
        newCompleted.delete(itemId);
        await deleteDoc(itemRef);
      } else {
        newCompleted.add(itemId);
        await setDoc(itemRef, {
          userId: user.uid,
          subject,
          topic,
          subtopic,
          isCompleted: true,
          updatedAt: new Date().toISOString()
        });
      }
      setCompletedItems(newCompleted);
      
      // Calculate total topics count dynamically
      let totalTopics = 0;
      Object.values(SYLLABUS_DATA).forEach(subjectData => {
        Object.values(subjectData).forEach(subtopics => {
          totalTopics += (subtopics as string[]).length;
        });
      });

      const userRef = doc(db, 'users', user.uid);
      await setDoc(userRef, {
        completionPercent: (newCompleted.size / totalTopics) * 100
      }, { merge: true });

    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/syllabus/${itemId}`);
    }
  };

  const handleAddTopic = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!newTopic.trim()) return;

    const topicId = `${activeSubject}-custom-${newTopic.trim()}`.replace(/\s+/g, '_').toLowerCase();
    
    // Check for duplicate in UI state (optional but good)
    if (completedItems.has(topicId)) {
      alert("Topic already exists!");
      return;
    }

    setIsSaving(true);
    try {
      const itemRef = doc(db, 'users', user.uid, 'syllabus', topicId);
      await setDoc(itemRef, {
        userId: user.uid,
        subject: activeSubject,
        topic: "Custom",
        subtopic: newTopic.trim(),
        isCompleted: false,
        updatedAt: new Date().toISOString()
      });
      
      // Update local state for immediate feedback
      setCustomTopics(prev => ({
        ...prev,
        [activeSubject]: [...(prev[activeSubject] || []), newTopic.trim()]
      }));
      
      setNewTopic('');
      setIsModalOpen(false);
      
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/syllabus/${topicId}`);
    } finally {
      setIsSaving(false);
    }
  };

  const subjects = Object.keys(SYLLABUS_DATA);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-bold mb-2">Syllabus Tracker</h1>
          <p className="text-slate-400">Mark topics as you complete them to track your preparedness.</p>
        </div>
        
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setIsModalOpen(true)}
            className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold text-sm transition-all shadow-lg shadow-indigo-900/20 active:scale-95"
          >
            + Add Topic
          </button>
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-indigo-500 transition-colors w-4 h-4" />
            <input
              type="text"
              placeholder="Search topics..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-white/5 border border-white/10 focus:border-indigo-500 outline-none rounded-xl py-2.5 pl-10 pr-4 text-sm w-full md:w-64 transition-all"
            />
          </div>
        </div>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="frosted-glass p-6 border-indigo-500/10"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-indigo-500/10 rounded-lg">
              <LayoutGrid className="w-4 h-4 text-indigo-400" />
            </div>
            <div>
              <h3 className="font-bold text-slate-200">Sectional Mastery: <span className="text-indigo-400">{activeSubject}</span></h3>
              <p className="text-[10px] text-slate-500 uppercase font-bold tracking-wider">Tracks all topics including custom ones</p>
            </div>
          </div>
          <div className="text-right">
            <div className="text-2xl font-black text-white leading-none">
              {(() => {
                const activeSubjectData = SYLLABUS_DATA[activeSubject as keyof typeof SYLLABUS_DATA] || {};
                let subjectTotal = 0;
                let subjectCompleted = 0;

                Object.entries(activeSubjectData).forEach(([topic, subtopics]) => {
                  subjectTotal += (subtopics as string[]).length;
                  (subtopics as string[]).forEach(sub => {
                    const itemId = `${activeSubject}-${topic}-${sub}`.replace(/\s+/g, '_').toLowerCase();
                    if (completedItems.has(itemId)) subjectCompleted++;
                  });
                });

                if (customTopics[activeSubject]) {
                  subjectTotal += customTopics[activeSubject].length;
                  customTopics[activeSubject].forEach(sub => {
                    const itemId = `${activeSubject}-custom-${sub}`.replace(/\s+/g, '_').toLowerCase();
                    if (completedItems.has(itemId)) subjectCompleted++;
                  });
                }

                return subjectTotal > 0 ? Math.round((subjectCompleted / subjectTotal) * 100) : 0;
              })()}%
            </div>
          </div>
        </div>
        <div className="h-3 bg-white/5 rounded-full overflow-hidden border border-white/5 p-0.5">
          <motion.div 
            initial={{ width: 0 }}
            animate={{ 
              width: `${(() => {
                const activeSubjectData = SYLLABUS_DATA[activeSubject as keyof typeof SYLLABUS_DATA] || {};
                let subjectTotal = 0;
                let subjectCompleted = 0;

                Object.entries(activeSubjectData).forEach(([topic, subtopics]) => {
                  subjectTotal += (subtopics as string[]).length;
                  (subtopics as string[]).forEach(sub => {
                    const itemId = `${activeSubject}-${topic}-${sub}`.replace(/\s+/g, '_').toLowerCase();
                    if (completedItems.has(itemId)) subjectCompleted++;
                  });
                });

                if (customTopics[activeSubject]) {
                  subjectTotal += customTopics[activeSubject].length;
                  customTopics[activeSubject].forEach(sub => {
                    const itemId = `${activeSubject}-custom-${sub}`.replace(/\s+/g, '_').toLowerCase();
                    if (completedItems.has(itemId)) subjectCompleted++;
                  });
                }

                return subjectTotal > 0 ? Math.round((subjectCompleted / subjectTotal) * 100) : 0;
              })()}%` 
            }}
            transition={{ duration: 1, ease: "easeOut" }}
            className="h-full bg-gradient-to-r from-indigo-600 to-indigo-400 rounded-full shadow-[0_0_15px_rgba(99,102,241,0.4)]"
          />
        </div>
        <div className="flex justify-between mt-2">
          <span className="text-[10px] font-bold text-slate-500 uppercase">Aspirant Progress</span>
          <span className="text-[10px] font-bold text-slate-500 uppercase">
            {(() => {
              const activeSubjectData = SYLLABUS_DATA[activeSubject as keyof typeof SYLLABUS_DATA] || {};
              let subjectTotal = 0;
              let subjectCompleted = 0;

              Object.entries(activeSubjectData).forEach(([topic, subtopics]) => {
                subjectTotal += (subtopics as string[]).length;
                (subtopics as string[]).forEach(sub => {
                  const itemId = `${activeSubject}-${topic}-${sub}`.replace(/\s+/g, '_').toLowerCase();
                  if (completedItems.has(itemId)) subjectCompleted++;
                });
              });

              if (customTopics[activeSubject]) {
                subjectTotal += customTopics[activeSubject].length;
                customTopics[activeSubject].forEach(sub => {
                  const itemId = `${activeSubject}-custom-${sub}`.replace(/\s+/g, '_').toLowerCase();
                  if (completedItems.has(itemId)) subjectCompleted++;
                });
              }

              return `${subjectCompleted} / ${subjectTotal} Topics`;
            })()}
          </span>
        </div>
      </motion.div>

      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.9, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: 20 }}
              className="frosted-glass p-8 max-w-md w-full relative z-10 shadow-2xl"
            >
              <h2 className="text-xl font-bold mb-4">Add Custom Topic</h2>
              <form onSubmit={handleAddTopic} className="space-y-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Topic Name</label>
                  <input
                    autoFocus
                    type="text"
                    value={newTopic}
                    onChange={(e) => setNewTopic(e.target.value)}
                    placeholder="e.g. Advanced Trigonometry"
                    className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 outline-none rounded-xl py-3 px-4 text-white"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-500 uppercase mb-1 block">Subject</label>
                  <select 
                    value={activeSubject}
                    onChange={(e) => setActiveSubject(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-800 focus:border-indigo-500 outline-none rounded-xl py-3 px-4 text-white appearance-none"
                  >
                    {subjects.map(s => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
                <div className="flex gap-4 pt-4">
                  <button 
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 px-6 py-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl font-bold transition-all"
                  >
                    Cancel
                  </button>
                  <button 
                    type="submit"
                    disabled={isSaving || !newTopic.trim()}
                    className="flex-1 px-6 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSaving ? 'Saving...' : 'Save Topic'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
        {subjects.map((subject) => (
          <button
            key={subject}
            onClick={() => setActiveSubject(subject)}
            className={`px-6 py-2.5 rounded-full text-sm font-semibold whitespace-nowrap transition-all ${
              activeSubject === subject 
                ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' 
                : 'bg-white/5 border border-white/10 text-slate-400 hover:text-slate-200'
            }`}
          >
            {subject}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {Object.entries(SYLLABUS_DATA[activeSubject as keyof typeof SYLLABUS_DATA]).map(([topic, subtopics], idx) => {
          // Merge custom topics if we are on the "Custom" or specific subject
          const allSubtopics = [...subtopics];
          
          return (
            <motion.div
              key={topic}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              className="frosted-glass overflow-hidden"
            >
              <div className="bg-white/5 p-4 border-b border-white/5 flex items-center justify-between">
                <h3 className="font-bold text-slate-200">{topic}</h3>
                <span className="text-[10px] bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">
                  {allSubtopics.filter(s => completedItems.has(`${activeSubject}-${topic}-${s}`.replace(/\s+/g, '_').toLowerCase())).length}/{allSubtopics.length}
                </span>
              </div>
              <div className="p-4 space-y-3">
                {allSubtopics.map((subtopic) => {
                  const itemId = `${activeSubject}-${topic}-${subtopic}`.replace(/\s+/g, '_').toLowerCase();
                  const isCompleted = completedItems.has(itemId);
                  
                  if (searchTerm && !subtopic.toLowerCase().includes(searchTerm.toLowerCase()) && !topic.toLowerCase().includes(searchTerm.toLowerCase())) {
                    return null;
                  }

                  return (
                    <button
                      key={subtopic}
                      onClick={() => toggleItem(activeSubject, topic, subtopic)}
                      className="w-full flex items-center gap-3 group text-left"
                    >
                      <div className={`transition-colors flex-shrink-0 ${isCompleted ? 'text-indigo-400' : 'text-slate-700 group-hover:text-slate-500'}`}>
                        {isCompleted ? <CheckCircle2 className="w-5 h-5 fill-indigo-400/10" /> : <Circle className="w-5 h-5" />}
                      </div>
                      <span className={`text-sm transition-colors ${isCompleted ? 'text-slate-400 line-through' : 'text-slate-300 group-hover:text-white'}`}>
                        {subtopic}
                      </span>
                      <ChevronRight className="ml-auto w-3.5 h-3.5 text-slate-600 opacity-0 group-hover:opacity-100 transition-all transform group-hover:translate-x-0.5" />
                    </button>
                  );
                })}
              </div>
            </motion.div>
          );
        })}

        {/* Render Custom Topics Card */}
        {customTopics[activeSubject]?.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="frosted-glass overflow-hidden border-indigo-500/20"
          >
            <div className="bg-indigo-500/5 p-4 border-b border-indigo-500/10 flex items-center justify-between">
              <h3 className="font-bold text-indigo-400">Custom Topics</h3>
              <span className="text-[10px] bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">
                {customTopics[activeSubject].filter(s => completedItems.has(`${activeSubject}-custom-${s}`.replace(/\s+/g, '_').toLowerCase())).length}/{customTopics[activeSubject].length}
              </span>
            </div>
            <div className="p-4 space-y-3">
              {customTopics[activeSubject].map((subtopic) => {
                const itemId = `${activeSubject}-custom-${subtopic}`.replace(/\s+/g, '_').toLowerCase();
                const isCompleted = completedItems.has(itemId);
                
                return (
                  <button
                    key={subtopic}
                    onClick={() => toggleItem(activeSubject, "Custom", subtopic)}
                    className="w-full flex items-center gap-3 group text-left"
                  >
                    <div className={`transition-colors flex-shrink-0 ${isCompleted ? 'text-indigo-400' : 'text-indigo-500/40 group-hover:text-indigo-500/60'}`}>
                      {isCompleted ? <CheckCircle2 className="w-5 h-5 fill-indigo-400/10" /> : <Circle className="w-5 h-5" />}
                    </div>
                    <span className={`text-sm transition-colors ${isCompleted ? 'text-slate-400 line-through' : 'text-slate-300 group-hover:text-white'}`}>
                      {subtopic}
                    </span>
                    <ChevronRight className="ml-auto w-3.5 h-3.5 text-slate-600 opacity-0 group-hover:opacity-100 transition-all transform group-hover:translate-x-0.5" />
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
