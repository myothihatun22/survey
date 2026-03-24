import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { Plus, Edit2, Trash2, ArrowLeft, Users, FileText, Activity, BarChart2, Settings, ShieldCheck } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, orderBy, getDoc, setDoc } from 'firebase/firestore';
import { Question, SurveyResponse } from '../types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';

export const AdminDashboard: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const [activeTab, setActiveTab] = useState<'surveys' | 'responses' | 'settings'>('surveys');
  const [showAnalytics, setShowAnalytics] = useState(false);
  const [surveys, setSurveys] = useState<Question[]>([]);
  const [responses, setResponses] = useState<SurveyResponse[]>([]);
  const [loading, setLoading] = useState(true);

  // Settings State
  const [surveyPin, setSurveyPin] = useState('1234');
  const [isPinEnabled, setIsPinEnabled] = useState(false);

  // Form State
  const [isEditing, setIsEditing] = useState(false);
  const [currentSurvey, setCurrentSurvey] = useState<Partial<Question>>({ type: 'multiple-choice', options: [''] });

  useEffect(() => {
    fetchData();
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const settingsDoc = await getDoc(doc(db, 'settings', 'survey_config'));
      if (settingsDoc.exists()) {
        const data = settingsDoc.data();
        setSurveyPin(data.pin || '1234');
        setIsPinEnabled(data.enabled || false);
      }
    } catch (e) {
      console.error("Error fetching settings", e);
    }
  };

  const handleSaveSettings = async () => {
    try {
      await setDoc(doc(db, 'settings', 'survey_config'), {
        pin: surveyPin,
        enabled: isPinEnabled,
        updatedAt: new Date().toISOString()
      });
      alert('Security settings updated! 🛡️');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings');
    }
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const surveysQuery = query(collection(db, 'surveys'), orderBy('order'));
      const surveysSnap = await getDocs(surveysQuery);
      setSurveys(surveysSnap.docs.map(d => ({ id: d.id, ...d.data() } as Question)));

      const responsesQuery = query(collection(db, 'responses'), orderBy('submittedAt', 'desc'));
      const responsesSnap = await getDocs(responsesQuery);
      setResponses(responsesSnap.docs.map(d => ({ id: d.id, ...d.data() } as SurveyResponse)));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'surveys/responses');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSurvey = async () => {
    try {
      if (currentSurvey.id) {
        const docRef = doc(db, 'surveys', currentSurvey.id);
        await updateDoc(docRef, currentSurvey as any);
      } else {
        const newOrder = surveys.length > 0 ? Math.max(...surveys.map(s => s.order)) + 1 : 1;
        await addDoc(collection(db, 'surveys'), { ...currentSurvey, order: newOrder, createdAt: new Date().toISOString() });
      }
      setIsEditing(false);
      setCurrentSurvey({ type: 'multiple-choice', options: [''] });
      fetchData();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'surveys');
    }
  };

  const handleDeleteSurvey = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this question?')) return;
    try {
      await deleteDoc(doc(db, 'surveys', id));
      fetchData();
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `surveys/${id}`);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 1.05 }}
      className="w-full max-w-6xl mx-auto glass-card rounded-3xl p-6 sm:p-10 relative overflow-hidden min-h-[80vh] flex flex-col"
    >
      <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary to-secondary"></div>
      
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <button onClick={onBack} className="p-2 rounded-full bg-slate-50 hover:bg-slate-100 text-slate-500 transition-colors">
            <ArrowLeft className="w-6 h-6" />
          </button>
          <h2 className="text-3xl font-extrabold text-slate-900">Admin Command Center 🕹️</h2>
        </div>
        <div className="flex bg-slate-50 rounded-xl p-1 border border-slate-200">
          <button 
            onClick={() => setActiveTab('surveys')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${activeTab === 'surveys' ? 'bg-gradient-to-r from-primary to-secondary text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <FileText className="w-4 h-4 inline mr-2" />
            Manage Missions
          </button>
          <button 
            onClick={() => setActiveTab('responses')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${activeTab === 'responses' ? 'bg-gradient-to-r from-secondary to-primary text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <Users className="w-4 h-4 inline mr-2" />
            View Logs
          </button>
          <button 
            onClick={() => setActiveTab('settings')}
            className={`px-4 py-2 rounded-lg text-sm font-bold transition-colors ${activeTab === 'settings' ? 'bg-gradient-to-r from-primary to-secondary text-white shadow-md' : 'text-slate-500 hover:text-slate-700'}`}
          >
            <Settings className="w-4 h-4 inline mr-2" />
            Security
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center">
          <Activity className="w-8 h-8 text-secondary animate-spin" />
        </div>
      ) : activeTab === 'surveys' ? (
        <div className="flex-1 flex flex-col md:flex-row gap-8">
          {/* Survey List */}
          <div className="flex-1 bg-slate-50 rounded-2xl border border-slate-200 p-6 overflow-y-auto max-h-[60vh] custom-scrollbar">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-xl font-extrabold text-slate-900">Mission Questions</h3>
              <button 
                onClick={() => { setIsEditing(true); setCurrentSurvey({ type: 'multiple-choice', options: [''] }); }}
                className="bg-secondary/10 text-secondary hover:bg-secondary/20 px-3 py-1.5 rounded-lg text-sm font-bold transition-colors flex items-center gap-1"
              >
                <Plus className="w-4 h-4" /> Add
              </button>
            </div>
            <div className="flex flex-col gap-4">
              {surveys.map((survey, i) => (
                <div key={survey.id} className="bg-white p-4 rounded-xl border border-slate-100 flex justify-between items-start group hover:border-slate-200 transition-colors shadow-sm">
                  <div>
                    <span className="text-xs font-bold text-secondary uppercase tracking-wider mb-1 block">Q{i + 1} • {survey.type}</span>
                    <h4 className="text-slate-900 font-medium">{survey.title}</h4>
                    {survey.subtitle && <p className="text-slate-600 text-sm mt-1">{survey.subtitle}</p>}
                  </div>
                  <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button onClick={() => { setCurrentSurvey(survey); setIsEditing(true); }} className="p-2 text-secondary hover:text-secondary/80 bg-slate-50 rounded-lg">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDeleteSurvey(survey.id)} className="p-2 text-rose-500 hover:text-rose-600 bg-rose-50 rounded-lg">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              {surveys.length === 0 && <p className="text-slate-500 italic text-center py-8">No questions added yet.</p>}
            </div>
          </div>

          {/* Editor */}
          {isEditing && (
            <div className="flex-1 bg-slate-50 rounded-2xl border border-slate-200 p-6 overflow-y-auto max-h-[60vh] custom-scrollbar">
              <h3 className="text-xl font-extrabold text-slate-900 mb-6">{currentSurvey.id ? 'Edit Question' : 'New Question'}</h3>
              <div className="flex flex-col gap-4">
                <div>
                  <label className="text-sm text-slate-500 mb-1 block">Type</label>
                  <select 
                    value={currentSurvey.type} 
                    onChange={e => setCurrentSurvey({ ...currentSurvey, type: e.target.value as any })}
                    className="w-full glass-input px-4 py-3 rounded-xl text-slate-900 bg-white border border-slate-200"
                  >
                    <option value="multiple-choice">Multiple Choice</option>
                    <option value="mood">Mood Tracker</option>
                    <option value="linear-scale">Linear Scale</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm text-slate-500 mb-1 block">Title</label>
                  <input 
                    type="text" 
                    value={currentSurvey.title || ''} 
                    onChange={e => setCurrentSurvey({ ...currentSurvey, title: e.target.value })}
                    className="w-full glass-input px-4 py-3 rounded-xl text-slate-900 placeholder-slate-400 border border-slate-200"
                    placeholder="e.g., How are you feeling?"
                  />
                </div>
                <div>
                  <label className="text-sm text-slate-500 mb-1 block">Subtitle (Optional)</label>
                  <input 
                    type="text" 
                    value={currentSurvey.subtitle || ''} 
                    onChange={e => setCurrentSurvey({ ...currentSurvey, subtitle: e.target.value })}
                    className="w-full glass-input px-4 py-3 rounded-xl text-slate-900 placeholder-slate-400 border border-slate-200"
                  />
                </div>
                
                {currentSurvey.type === 'multiple-choice' && (
                  <div>
                    <label className="text-sm text-slate-500 mb-2 block">Options</label>
                    {(currentSurvey.options || []).map((opt, idx) => (
                      <div key={idx} className="flex gap-2 mb-2">
                        <input 
                          type="text" 
                          value={opt} 
                          onChange={e => {
                            const newOpts = [...(currentSurvey.options || [])];
                            newOpts[idx] = e.target.value;
                            setCurrentSurvey({ ...currentSurvey, options: newOpts });
                          }}
                          className="flex-1 glass-input px-4 py-2 rounded-xl text-slate-900 placeholder-slate-400 border border-slate-200"
                        />
                        <button 
                          onClick={() => {
                            const newOpts = (currentSurvey.options || []).filter((_, i) => i !== idx);
                            setCurrentSurvey({ ...currentSurvey, options: newOpts });
                          }}
                          className="p-2 text-rose-500 hover:bg-rose-50 rounded-xl"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                    <button 
                      onClick={() => setCurrentSurvey({ ...currentSurvey, options: [...(currentSurvey.options || []), ''] })}
                      className="text-sm text-secondary hover:text-secondary/80 flex items-center gap-1 mt-2 font-bold"
                    >
                      <Plus className="w-4 h-4" /> Add Option
                    </button>
                  </div>
                )}

                <div className="flex gap-4 mt-6">
                  <button onClick={() => setIsEditing(false)} className="flex-1 py-3 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold transition-colors border border-slate-200">Cancel</button>
                  <button onClick={handleSaveSurvey} className="flex-1 py-3 rounded-xl bg-gradient-to-r from-primary to-secondary text-white font-bold shadow-md transition-all">Save</button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : activeTab === 'settings' ? (
        <div className="flex-1 flex flex-col items-center justify-center max-w-2xl mx-auto w-full">
          <div className="bg-slate-50 rounded-3xl border border-slate-200 p-8 sm:p-12 w-full">
            <div className="flex items-center gap-4 mb-8">
              <div className="w-12 h-12 bg-primary/10 rounded-xl flex items-center justify-center">
                <ShieldCheck className="w-6 h-6 text-primary" />
              </div>
              <div>
                <h3 className="text-2xl font-extrabold text-slate-900">Survey Security</h3>
                <p className="text-slate-500 text-sm">Configure access control for the feedback section</p>
              </div>
            </div>

            <div className="space-y-8">
              <div className="flex items-center justify-between p-4 bg-white rounded-2xl border border-slate-100">
                <div>
                  <h4 className="font-bold text-slate-900">Require PIN to Start</h4>
                  <p className="text-xs text-slate-500">Users must enter a code before starting the survey</p>
                </div>
                <button 
                  onClick={() => setIsPinEnabled(!isPinEnabled)}
                  className={`w-14 h-8 rounded-full transition-colors relative ${isPinEnabled ? 'bg-primary' : 'bg-slate-200'}`}
                >
                  <motion.div 
                    animate={{ x: isPinEnabled ? 24 : 4 }}
                    className="absolute top-1 w-6 h-6 bg-white rounded-full shadow-sm"
                  />
                </button>
              </div>

              {isPinEnabled && (
                <motion.div 
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-2"
                >
                  <label className="text-sm font-bold text-slate-700 ml-1">Survey Access PIN</label>
                  <input 
                    type="text" 
                    maxLength={4}
                    value={surveyPin}
                    onChange={(e) => setSurveyPin(e.target.value.replace(/\D/g, ''))}
                    className="w-full glass-input px-6 py-4 rounded-2xl text-2xl tracking-[0.5em] font-mono text-slate-900 border border-slate-200 text-center"
                    placeholder="1234"
                  />
                  <p className="text-[10px] text-slate-400 text-center">Enter a 4-digit code that users will need to provide.</p>
                </motion.div>
              )}

              <button 
                onClick={handleSaveSettings}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-primary to-secondary text-white font-bold text-lg shadow-md hover:shadow-lg transition-all mt-4"
              >
                Save Security Settings
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 bg-slate-50 rounded-2xl border border-slate-200 p-6 overflow-y-auto max-h-[60vh] custom-scrollbar">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-extrabold text-slate-900">{showAnalytics ? 'Analytics Dashboard 📈' : 'Mission Logs 📜'}</h3>
            <button
              onClick={() => setShowAnalytics(!showAnalytics)}
              className="bg-secondary/10 text-secondary hover:bg-secondary/20 px-4 py-2 rounded-xl text-sm font-bold transition-colors flex items-center gap-2"
            >
              {showAnalytics ? <><FileText className="w-4 h-4" /> View Raw Logs</> : <><BarChart2 className="w-4 h-4" /> View Analytics</>}
            </button>
          </div>

          {showAnalytics ? (
            <div className="space-y-8">
              {responses.length === 0 ? (
                <p className="text-slate-500 italic text-center py-8 font-medium">No data to analyze yet.</p>
              ) : (
                surveys.map(q => {
                  const counts: Record<string, number> = {};
                  responses.forEach(res => {
                    try {
                      const answers = JSON.parse(res.answers || '{}');
                      const ans = answers[q.id];
                      if (ans !== undefined && ans !== null && ans !== '') {
                        const key = String(ans);
                        counts[key] = (counts[key] || 0) + 1;
                      }
                    } catch (e) {}
                  });
                  
                  const chartData = Object.entries(counts).map(([name, value]) => ({ name, value }));
                  if (q.type === 'linear-scale') {
                    chartData.sort((a, b) => Number(a.name) - Number(b.name));
                  } else {
                    chartData.sort((a, b) => b.value - a.value);
                  }
                  
                  const COLORS = ['#332266', '#337ce4', '#4c1d95', '#1e40af', '#1e3a8a', '#312e81'];

                  return (
                    <div key={q.id} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                      <h4 className="text-lg font-bold text-slate-900 mb-6">{q.title}</h4>
                      {chartData.length === 0 ? (
                        <p className="text-slate-500 italic text-sm">No responses for this question yet.</p>
                      ) : (
                        <div className="h-64 w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            {q.type === 'multiple-choice' || q.type === 'mood' ? (
                              <PieChart>
                                <Pie
                                  data={chartData}
                                  cx="50%"
                                  cy="50%"
                                  innerRadius={60}
                                  outerRadius={80}
                                  paddingAngle={5}
                                  dataKey="value"
                                  label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                                  labelLine={false}
                                >
                                  {chartData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                  ))}
                                </Pie>
                                <Tooltip 
                                  contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', color: '#1e293b' }}
                                  itemStyle={{ color: '#337ce4', fontWeight: 'bold' }}
                                />
                              </PieChart>
                            ) : (
                              <BarChart data={chartData} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                                <XAxis dataKey="name" stroke="#64748b" tick={{ fill: '#64748b' }} />
                                <YAxis stroke="#64748b" tick={{ fill: '#64748b' }} allowDecimals={false} />
                                <Tooltip 
                                  cursor={{ fill: 'rgba(0,0,0,0.02)' }}
                                  contentStyle={{ backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '12px', color: '#1e293b' }}
                                  itemStyle={{ color: '#332266', fontWeight: 'bold' }}
                                />
                                <Bar dataKey="value" fill="#332266" radius={[6, 6, 0, 0]}>
                                  {chartData.map((entry, index) => (
                                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                  ))}
                                </Bar>
                              </BarChart>
                            )}
                          </ResponsiveContainer>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {responses.map(res => (
                <div key={res.id} className="bg-white p-5 rounded-xl border border-slate-100 shadow-sm">
                <div className="flex items-center gap-3 mb-4 border-b border-slate-100 pb-3">
                  <div className="w-10 h-10 bg-slate-50 rounded-full flex items-center justify-center overflow-hidden border border-slate-100">
                    {res.avatar?.startsWith('http') ? (
                      <img src={res.avatar} alt="Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                    ) : (
                      <span className="text-xl">{res.avatar || '👤'}</span>
                    )}
                  </div>
                  <div>
                    <p className="text-slate-900 font-bold text-sm truncate w-40">{res.username || 'Anonymous'}</p>
                    <p className="text-slate-500 text-xs">{new Date(res.submittedAt).toLocaleDateString()}</p>
                  </div>
                </div>
                <div className="space-y-3">
                  {Object.entries(JSON.parse(res.answers || '{}')).map(([qId, answer]) => {
                    const q = surveys.find(s => s.id === qId);
                    return (
                      <div key={qId}>
                        <p className="text-xs text-slate-500 mb-1">{q?.title || qId}</p>
                        <p className="text-sm text-slate-900 font-medium bg-slate-50 px-3 py-1.5 rounded-lg inline-block">{String(answer)}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            {responses.length === 0 && <p className="text-slate-500 italic col-span-full text-center py-8">No responses yet.</p>}
          </div>
          )}
        </div>
      )}
    </motion.div>
  );
};
