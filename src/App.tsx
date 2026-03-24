import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import confetti from 'canvas-confetti';
import { ChevronRight, ChevronLeft, Check, Sparkles, Lock } from 'lucide-react';
import { AppState, Question } from './types';
import { AdminPinScreen } from './components/AdminPinScreen';
import { AdminDashboard } from './components/AdminDashboard';
import { db, handleFirestoreError, OperationType, getCurrentUid, logOut, signInAsGuest, auth } from './firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, query, orderBy, getDocs, addDoc, doc, setDoc, getDoc, getDocFromServer } from 'firebase/firestore';

// --- Data ---
const defaultQuestions: Question[] = [
  {
    id: 'q1',
    type: 'mood',
    title: 'How are you feeling today?',
    subtitle: 'Select the emoji that best matches your current mood.',
    order: 1
  },
  {
    id: 'q2',
    type: 'multiple-choice',
    title: 'What is your primary goal for this semester?',
    subtitle: 'Choose the one that resonates most with you.',
    options: [
      'Academic Excellence',
      'Skill Development',
      'Networking & Social',
      'Personal Well-being',
    ],
    order: 2
  },
  {
    id: 'q3',
    type: 'linear-scale',
    title: 'How confident do you feel about achieving your goals?',
    subtitle: '1 means not confident at all, 10 means extremely confident.',
    order: 3
  },
  {
    id: 'q4',
    type: 'multiple-choice',
    title: 'Which of these subjects do you find most engaging?',
    options: [
      'Computer Science & Tech',
      'Arts & Humanities',
      'Business & Economics',
      'Sciences & Math',
    ],
    order: 4
  },
];

// --- Components ---

const Background = () => (
  <div className="fixed inset-0 z-[-1] overflow-hidden pointer-events-none bg-white">
    <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-primary/10 blur-[120px] animate-blob"></div>
    <div className="absolute top-[20%] right-[-10%] w-[50%] h-[50%] rounded-full bg-secondary/10 blur-[120px] animate-blob animation-delay-2000"></div>
    <div className="absolute bottom-[-20%] left-[20%] w-[60%] h-[60%] rounded-full bg-primary/5 blur-[120px] animate-blob animation-delay-4000"></div>
  </div>
);

const MoodTracker = ({ value, onChange }: { value: string | null; onChange: (val: string) => void }) => {
  const moods = [
    { id: 'terrible', label: 'Terrible', emoji: '😫', color: 'text-rose-400' },
    { id: 'bad', label: 'Bad', emoji: '🙁', color: 'text-orange-400' },
    { id: 'okay', label: 'Okay', emoji: '😐', color: 'text-yellow-400' },
    { id: 'good', label: 'Good', emoji: '🙂', color: 'text-cyan-400' },
    { id: 'excellent', label: 'Excellent', emoji: '🤩', color: 'text-fuchsia-400' },
  ];

  return (
    <div className="flex justify-between items-center w-full max-w-md mx-auto mt-8 gap-2 sm:gap-4">
      {moods.map((mood, i) => {
        const isSelected = value === mood.id;
        return (
          <motion.button
            key={mood.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            whileHover={{ scale: 1.15 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onChange(mood.id)}
            className={`flex flex-col items-center gap-3 p-3 sm:p-4 rounded-2xl transition-all duration-300 ${
              isSelected 
                ? 'bg-secondary/10 shadow-sm border border-secondary/50' 
                : 'bg-transparent border border-transparent hover:bg-slate-50'
            }`}
          >
            <motion.div
              animate={isSelected ? { y: [0, -8, 0], rotate: [0, -10, 10, 0] } : {}}
              transition={{ duration: 0.5 }}
              className="text-4xl sm:text-5xl filter drop-shadow-md"
            >
              {mood.emoji}
            </motion.div>
            <span className={`text-xs sm:text-sm font-bold ${isSelected ? 'text-secondary' : 'text-slate-500'}`}>
              {mood.label}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
};

const MultipleChoice = ({ options, value, onChange }: { options: string[]; value: string | null; onChange: (val: string) => void }) => {
  return (
    <div className="flex flex-col gap-4 w-full max-w-md mx-auto mt-8">
      {options.map((option, i) => {
        const isSelected = value === option;
        return (
          <motion.button
            key={option}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
            onClick={() => onChange(option)}
            className={`glow-button relative w-full text-left px-6 py-4 rounded-2xl border ${
              isSelected
                ? 'selected text-secondary font-bold border-secondary/50 bg-secondary/5'
                : 'border-slate-200 bg-white text-slate-700 hover:border-secondary/50 hover:text-secondary font-medium'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-lg">{option}</span>
              {isSelected && (
                <motion.div
                  initial={{ scale: 0, opacity: 0, rotate: -45 }}
                  animate={{ scale: 1, opacity: 1, rotate: 0 }}
                  className="bg-secondary/10 p-1 rounded-full"
                >
                  <Check className="w-5 h-5 text-secondary" />
                </motion.div>
              )}
            </div>
          </motion.button>
        );
      })}
    </div>
  );
};

const LinearScale = ({ value, onChange }: { value: number | null; onChange: (val: number) => void }) => {
  const numbers = Array.from({ length: 10 }, (_, i) => i + 1);

  return (
    <div className="w-full max-w-2xl mx-auto mt-12">
      <div className="flex justify-between items-center gap-1 sm:gap-2">
        {numbers.map((num, i) => {
          const isSelected = value === num;
          const isPast = value !== null && num < value;
          
          return (
            <motion.button
              key={num}
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: i * 0.05 }}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => onChange(num)}
              className={`relative flex items-center justify-center w-8 h-8 sm:w-12 sm:h-12 rounded-full text-sm sm:text-lg font-bold transition-all duration-300 ${
                isSelected
                  ? 'bg-gradient-to-br from-primary to-secondary text-white shadow-md scale-110 z-10'
                  : isPast
                  ? 'bg-secondary/10 text-secondary/40 border border-secondary/20'
                  : 'bg-slate-50 text-slate-400 border border-slate-200 hover:border-slate-300'
              }`}
            >
              {num}
            </motion.button>
          );
        })}
      </div>
      <motion.div 
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.6 }}
        className="flex justify-between mt-6 text-sm font-medium text-slate-500 px-2"
      >
        <span>Not Confident</span>
        <span>Extremely Confident</span>
      </motion.div>
    </div>
  );
};

const StartScreen = ({ onStart, onAdminClick }: { onStart: () => void | Promise<void>; onAdminClick: () => void; key?: string }) => (
  <motion.div 
    initial={{ opacity: 0, y: 20 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, scale: 0.95 }}
    className="w-full max-w-2xl text-center"
  >
    <div className="glass-card rounded-3xl p-12 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-secondary to-primary"></div>
      
      <div className="mb-8 flex justify-center">
        <div className="w-20 h-20 bg-gradient-to-br from-primary to-secondary rounded-2xl flex items-center justify-center shadow-lg transform -rotate-6">
          <Sparkles className="w-10 h-10 text-white" />
        </div>
      </div>

      <h1 className="text-4xl md:text-5xl font-extrabold mb-6 text-slate-900 tracking-tight">
        Lumina <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-secondary">Survey</span>
      </h1>
      
      <p className="text-lg text-slate-600 mb-10 font-medium leading-relaxed">
        We value your feedback! Help us improve by answering a few quick questions. 
        It only takes 2 minutes and is completely anonymous.
      </p>

      <div className="flex flex-col sm:flex-row gap-4 justify-center">
        <motion.button
          whileHover={{ scale: 1.05 }}
          whileTap={{ scale: 0.95 }}
          onClick={onStart}
          className="px-10 py-4 rounded-full bg-gradient-to-r from-primary to-secondary text-white font-bold text-lg shadow-lg hover:shadow-xl transition-all flex items-center justify-center gap-2"
        >
          <span>Start Survey</span>
          <ChevronRight className="w-5 h-5" />
        </motion.button>
        <button 
          onClick={async () => {
            try {
              await getDocFromServer(doc(db, 'settings', 'survey_config'));
              alert('Firestore connection successful!');
            } catch (e) {
              alert('Firestore connection failed: ' + (e instanceof Error ? e.message : String(e)));
            }
          }} 
          className="text-[10px] text-slate-400 hover:text-slate-600 underline"
        >
          Test Connection
        </button>
      </div>

      <button 
        onClick={onAdminClick}
        className="mt-12 text-slate-400 hover:text-slate-600 text-sm font-medium transition-colors flex items-center justify-center gap-1 mx-auto"
      >
        <Lock className="w-3.5 h-3.5" />
        <span>Admin Access</span>
      </button>
    </div>
  </motion.div>
);

const PasswordScreen = ({ onUnlock, onAdmin }: { onUnlock: () => void; onAdmin: () => void; key?: string }) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [correctPin, setCorrectPin] = useState('1234');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchPin = async () => {
      try {
        const settingsDoc = await getDoc(doc(db, 'settings', 'survey_config'));
        if (settingsDoc.exists()) {
          const data = settingsDoc.data();
          setCorrectPin(data.pin || '1234');
          if (!data.enabled) {
            onUnlock(); // Skip if disabled
          }
        } else {
          onUnlock(); // Default to disabled if no settings
        }
      } catch (e) {
        console.error("Error fetching PIN", e);
        onUnlock(); // Proceed anyway on error
      } finally {
        setLoading(false);
      }
    };
    fetchPin();
  }, []);

  const handleInput = (val: string) => {
    if (pin.length < 4) {
      const newPin = pin + val;
      setPin(newPin);
      if (newPin.length === 4) {
        if (newPin === correctPin) {
          onUnlock();
        } else {
          setError(true);
          setTimeout(() => {
            setPin('');
            setError(false);
          }, 1000);
        }
      }
    }
  };

  if (loading) return null;

  return (
    <motion.div 
      key="password"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-white/90 backdrop-blur-xl p-6"
    >
      <div className="w-full max-w-sm space-y-12 text-center">
        <div className="space-y-4">
          <div className="w-20 h-20 bg-primary/10 rounded-3xl flex items-center justify-center mx-auto">
            <Lock className="w-10 h-10 text-primary" />
          </div>
          <h2 className="text-3xl font-extrabold text-slate-900 tracking-tight">Enter Survey PIN</h2>
          <p className="text-slate-500 font-medium">Please enter the 4-digit access code to proceed.</p>
        </div>

        <div className="flex justify-center gap-6">
          {[0, 1, 2, 3].map((i) => (
            <motion.div
              key={i}
              animate={error ? { x: [0, -10, 10, -10, 10, 0] } : {}}
              className={`w-5 h-5 rounded-full border-2 transition-all duration-300 ${
                pin.length > i 
                  ? 'bg-primary border-primary scale-125 shadow-[0_0_15px_rgba(var(--primary-rgb),0.5)]' 
                  : 'bg-transparent border-slate-300'
              }`}
            />
          ))}
        </div>

        <div className="grid grid-cols-3 gap-6 max-w-[280px] mx-auto">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 'Admin', 0, 'Clear'].map((btn) => (
            <motion.button
              key={btn.toString()}
              whileHover={{ scale: 1.1 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                if (btn === 'Admin') onAdmin();
                else if (btn === 'Clear') setPin('');
                else handleInput(btn.toString());
              }}
              className={`h-16 rounded-2xl flex items-center justify-center text-xl font-bold transition-all ${
                btn === 'Admin' || btn === 'Clear'
                  ? 'text-primary text-sm hover:bg-primary/5'
                  : 'bg-slate-50 text-slate-900 hover:bg-slate-100 border border-slate-200 shadow-sm'
              }`}
            >
              {btn}
            </motion.button>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

const HoldToUnlockScreen = ({ onUnlock }: { onUnlock: () => void; key?: string }) => {
  const [progress, setProgress] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [completedHolds, setCompletedHolds] = useState(0);
  const [position, setPosition] = useState({ top: '50%', left: '50%' });
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const randomizePosition = () => {
    const top = Math.floor(Math.random() * 60 + 20) + '%';
    const left = Math.floor(Math.random() * 60 + 20) + '%';
    setPosition({ top, left });
  };

  useEffect(() => {
    if (isHolding) {
      const startTime = Date.now();
      timerRef.current = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const newProgress = Math.min((elapsed / 3000) * 100, 100);
        setProgress(newProgress);
        if (newProgress >= 100) {
          clearInterval(timerRef.current!);
          setIsHolding(false);
          setProgress(0);
          if (completedHolds === 0) {
            setCompletedHolds(1);
            randomizePosition();
          } else {
            onUnlock();
          }
        }
      }, 50);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
      setProgress(0);
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
  }, [isHolding, completedHolds, onUnlock]);

  return (
    <motion.div 
      key="hold"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-2xl text-white overflow-hidden"
    >
      <div className="absolute top-12 left-0 w-full text-center space-y-4 px-6">
        <div className="space-y-2">
          <h2 className="text-4xl font-black tracking-tighter uppercase italic">Session Locked</h2>
          <p className="text-white/50 font-medium text-sm tracking-widest uppercase">
            Hold to verify identity ({completedHolds}/2)
          </p>
        </div>
        <p className="text-white/30 text-xs font-mono uppercase tracking-[0.3em]">Biometric verification required</p>
      </div>

      <motion.div 
        animate={{ top: position.top, left: position.left }}
        transition={{ type: 'spring', damping: 20, stiffness: 100 }}
        className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
        style={{ top: position.top, left: position.left }}
      >
        <div className="relative flex items-center justify-center">
          <svg className="w-48 h-48 -rotate-90">
            <circle cx="96" cy="96" r="88" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="4" />
            <motion.circle
              cx="96" cy="96" r="88" fill="none"
              stroke="white" strokeWidth="4"
              strokeDasharray="553"
              strokeDashoffset={553 - (553 * progress) / 100}
              strokeLinecap="round"
            />
          </svg>
          
          <motion.button
            onMouseDown={() => setIsHolding(true)}
            onMouseUp={() => setIsHolding(false)}
            onMouseLeave={() => setIsHolding(false)}
            onTouchStart={() => setIsHolding(true)}
            onTouchEnd={() => setIsHolding(false)}
            whileTap={{ scale: 0.9 }}
            className={`absolute w-32 h-32 rounded-full flex items-center justify-center transition-all duration-500 ${
              isHolding ? 'bg-white text-slate-950 scale-110 shadow-[0_0_50px_rgba(255,255,255,0.3)]' : 'bg-white/10 text-white'
            }`}
          >
            <div className="flex flex-col items-center gap-2">
              <div className="w-12 h-12 border-2 border-current rounded-full flex items-center justify-center">
                <div className="w-6 h-6 bg-current rounded-full animate-pulse" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest">Hold 3s</span>
            </div>
          </motion.button>
        </div>
      </motion.div>

      {completedHolds === 1 && !isHolding && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="absolute bottom-12 left-0 w-full text-center"
        >
          <p className="text-mint-400 font-black uppercase tracking-widest text-sm">1/2 Complete! Find the next one.</p>
        </motion.div>
      )}
    </motion.div>
  );
};

export default function App() {
  const [appState, setAppState] = useState<AppState>('start');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, any>>({});
  const [questions, setQuestions] = useState<Question[]>(defaultQuestions);
  const [isAuthReady, setIsAuthReady] = useState(false);
  const [isLocked, setIsLocked] = useState(false);
  const idleTimerRef = useRef<NodeJS.Timeout | null>(null);

  const resetIdleTimer = () => {
    if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    if (appState === 'survey' && !isLocked) {
      idleTimerRef.current = setTimeout(() => {
        setIsLocked(true);
      }, 5000); // 5 seconds inactivity
    }
  };

  useEffect(() => {
    const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
    const handler = () => resetIdleTimer();
    events.forEach(event => window.addEventListener(event, handler));
    resetIdleTimer();
    return () => {
      events.forEach(event => window.removeEventListener(event, handler));
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
    };
  }, [appState, isLocked]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      console.log("Auth state changed:", user?.uid || 'null');
      if (user) {
        setIsAuthReady(true);
      } else {
        try {
          console.log("No user found, signing in as guest...");
          await signInAsGuest();
        } catch (error) {
          console.error("Error signing in as guest", error);
          setIsAuthReady(true);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (appState === 'survey' || appState === 'admin-dashboard') {
      const fetchQuestions = async () => {
        try {
          const q = query(collection(db, 'surveys'), orderBy('order'));
          const snapshot = await getDocs(q);
          if (!snapshot.empty) {
            setQuestions(snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Question)));
          }
        } catch (error) {
          console.error("Error fetching questions", error);
        }
      };
      fetchQuestions();
    }
  }, [appState]);

  const currentQuestion = questions[currentIndex];
  const progress = ((currentIndex) / questions.length) * 100;
  const isLastQuestion = currentIndex === questions.length - 1;
  const currentAnswer = answers[currentQuestion?.id] || null;
  const canProceed = currentAnswer !== null;

  const handleNext = async () => {
    if (isLastQuestion) {
      // Save response
      const uid = auth.currentUser?.uid;
      if (!uid) {
        console.error("No user ID found for submission");
        return;
      }
      
      try {
        await addDoc(collection(db, 'responses'), {
          userId: uid,
          username: 'Anonymous User',
          avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=anonymous',
          answers: JSON.stringify(answers),
          submittedAt: new Date().toISOString()
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, 'responses');
      }
      
      setAppState('finished');
      triggerConfetti();
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  };

  const triggerConfetti = () => {
    const duration = 3 * 1000;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 0 };
    const randomInRange = (min: number, max: number) => Math.random() * (max - min) + min;

    const interval: any = setInterval(function() {
      const timeLeft = animationEnd - Date.now();
      if (timeLeft <= 0) return clearInterval(interval);

      const particleCount = 50 * (timeLeft / duration);
      confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 }, colors: ['#34d399', '#fbbf24', '#818cf8', '#f8fafc'] }));
      confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 }, colors: ['#34d399', '#fbbf24', '#818cf8', '#f8fafc'] }));
    }, 250);
  };

  const renderQuestionInput = () => {
    if (!currentQuestion) return null;
    switch (currentQuestion.type) {
      case 'mood': return <MoodTracker value={currentAnswer} onChange={(val) => setAnswers({ ...answers, [currentQuestion.id]: val })} />;
      case 'multiple-choice': return <MultipleChoice options={currentQuestion.options || []} value={currentAnswer} onChange={(val) => setAnswers({ ...answers, [currentQuestion.id]: val })} />;
      case 'linear-scale': return <LinearScale value={currentAnswer} onChange={(val) => setAnswers({ ...answers, [currentQuestion.id]: val })} />;
      default: return null;
    }
  };

  if (!isAuthReady) {
    return <div className="min-h-screen flex items-center justify-center bg-[#0a0f1c] text-white"><Sparkles className="animate-spin w-8 h-8 text-mint-400" /></div>;
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 sm:p-6 md:p-12 relative z-0">
      <Background />

      <AnimatePresence mode="wait">
        {appState === 'start' && (
          <StartScreen 
            key="start" 
            onStart={() => setAppState('password')} 
            onAdminClick={() => setAppState('admin-pin')} 
          />
        )}

        {appState === 'password' && (
          <PasswordScreen 
            key="password"
            onUnlock={() => setAppState('survey')} 
            onAdmin={() => setAppState('admin-pin')} 
          />
        )}

        {isLocked && (
          <HoldToUnlockScreen key="hold" onUnlock={() => setIsLocked(false)} />
        )}

        {appState === 'admin-pin' && (
          <AdminPinScreen 
            key="admin-pin" 
            onUnlock={() => setAppState('admin-dashboard')} 
            onCancel={() => setAppState('start')} 
          />
        )}

        {appState === 'admin-dashboard' && (
          <AdminDashboard key="admin-dashboard" onBack={() => {
            logOut();
            setAppState('start');
          }} />
        )}

        {appState === 'survey' && questions.length > 0 && (
          <motion.div 
            key="survey"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            className="w-full max-w-4xl flex-1 flex flex-col justify-center relative"
          >
            <div className="fixed top-0 left-0 w-full h-1.5 bg-slate-200 z-50">
              <motion.div 
                className="h-full bg-gradient-to-r from-secondary to-primary progress-glow"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.5, ease: "easeInOut" }}
              />
            </div>

            <div className="absolute top-0 left-0 w-full flex justify-between items-center py-4">
              <button 
                onClick={handlePrev}
                disabled={currentIndex === 0}
                className={`flex items-center gap-2 px-4 py-2 rounded-full transition-colors ${
                  currentIndex === 0 ? 'opacity-0 pointer-events-none' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                }`}
              >
                <ChevronLeft className="w-5 h-5" />
                <span className="font-medium hidden sm:inline">Previous</span>
              </button>

              <div className="text-sm font-medium text-slate-500 bg-slate-100 px-4 py-1.5 rounded-full border border-slate-200">
                {currentIndex + 1} <span className="opacity-50">/</span> {questions.length}
              </div>
            </div>

            <div className="glass-card rounded-3xl p-6 sm:p-10 md:p-16 w-full min-h-[450px] flex flex-col relative overflow-hidden mt-16">
              <AnimatePresence mode="wait">
                <motion.div
                  key={currentIndex}
                  initial={{ x: 30, opacity: 0, filter: 'blur(8px)' }}
                  animate={{ x: 0, opacity: 1, filter: 'blur(0px)' }}
                  exit={{ x: -30, opacity: 0, filter: 'blur(8px)' }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                  className="flex-1 flex flex-col"
                >
                  <div className="text-center mb-8 sm:mb-12">
                    <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold mb-4 tracking-tight leading-tight text-slate-900">
                      {currentQuestion.title}
                    </h2>
                    {currentQuestion.subtitle && (
                      <p className="text-lg text-slate-600 font-medium">
                        {currentQuestion.subtitle}
                      </p>
                    )}
                  </div>

                  <div className="flex-1 flex flex-col justify-center">
                    {renderQuestionInput()}
                  </div>
                </motion.div>
              </AnimatePresence>

              <div className="mt-12 flex justify-end">
                <motion.button
                  whileHover={canProceed ? { scale: 1.05 } : {}}
                  whileTap={canProceed ? { scale: 0.95 } : {}}
                  onClick={handleNext}
                  disabled={!canProceed}
                  className={`flex items-center gap-2 px-8 py-4 rounded-full font-bold text-lg transition-all duration-300 ${
                    canProceed
                      ? 'bg-gradient-to-r from-primary to-secondary text-white shadow-md hover:shadow-lg'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200'
                  }`}
                >
                  <span>{isLastQuestion ? 'Finish' : 'Continue'}</span>
                  {!isLastQuestion && <ChevronRight className="w-5 h-5" />}
                  {isLastQuestion && <Check className="w-5 h-5" />}
                </motion.button>
              </div>
            </div>
          </motion.div>
        )}

        {appState === 'finished' && (
          <motion.div 
            key="finished"
            initial={{ opacity: 0, scale: 0.9, filter: 'blur(10px)' }}
            animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="glass-card w-full max-w-2xl rounded-3xl p-12 text-center relative overflow-hidden"
          >
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-secondary to-primary"></div>
            
            <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="mb-8 flex justify-center">
              <div className="w-24 h-24 bg-gradient-to-br from-primary to-secondary rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(51,124,228,0.4)]">
                <Sparkles className="w-12 h-12 text-white" />
              </div>
            </motion.div>

            <motion.h1 initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }} className="text-4xl md:text-5xl font-extrabold mb-4 text-slate-900">
              Awesome Job! 🎉
            </motion.h1>
            
            <motion.p initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }} className="text-lg text-slate-600 mb-10 font-medium">
              You've successfully completed the mission. You rock! 🎸
            </motion.p>

            <motion.button
              initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6 }}
              whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
              onClick={() => {
                setAppState('start');
                setCurrentIndex(0);
                setAnswers({});
              }}
              className="px-8 py-4 rounded-full bg-slate-100 border border-slate-200 text-slate-700 font-bold hover:bg-slate-200 transition-colors"
            >
              Back to Start
            </motion.button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
