import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Settings, Wallet, Clock, Target, Trophy, LayoutDashboard, BarChart3, Eye, EyeOff, LogOut } from 'lucide-react';
import confetti from 'canvas-confetti';
import { UserSettings, WishItem, EarningsState, Priority, WorkRecord } from './types';
import { calculateEarnings, formatCurrency, getTodayStr, calculateFixedDailyWage, calculateBenchmark, calculateTotalHours } from './utils';
import { api } from './api';
import SettingsModal from './components/SettingsModal';
import Wishlist from './components/Wishlist';
import StatsView from './components/StatsView';
import { supabase } from './supabaseClient';
import AuthEmail from './components/AuthEmail';
import { User } from '@supabase/supabase-js';

// Default Settings
const DEFAULT_SETTINGS: UserSettings = {
  salaryType: 'annual',
  salaryAmount: 120000,
  weeklyHours: 40,
  workDaysPerWeek: 5,
  startTimeHour: 9,
  currencySymbol: '¥',
  dailyGoalType: 'hours',
  dailyGoalValue: 8,
  privacyMode: false,
  carryOverAmount: 0
};

type View = 'home' | 'stats';

const App: React.FC = () => {
  // --- STATE ---
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [currentView, setCurrentView] = useState<View>('home');

  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [wishlist, setWishlist] = useState<WishItem[]>([]);
  const [records, setRecords] = useState<WorkRecord[]>([]);

  // Derived State (Earnings Ticker)
  const [earnings, setEarnings] = useState<EarningsState>({
    perSecond: 0,
    perMinute: 0,
    perHour: 0,
    perDay: 0,
    earnedToday: 0,
    earnedYear: 0,
    secondsWorkedToday: 0,
    workingDaysInMonth: 21.75
  });

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showCelebration, setShowCelebration] = useState<string | null>(null);

  // --- AUTH CHECK ---
  useEffect(() => {
    // Check current session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // --- API LOADING ---
  const initData = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const [fetchedSettings, fetchedWishlist, fetchedRecords] = await Promise.all([
        api.getSettings().catch(() => DEFAULT_SETTINGS),
        api.getWishlist().catch(() => []),
        api.getRecords().catch(() => [])
      ]);

      setSettings({ ...DEFAULT_SETTINGS, ...fetchedSettings });
      setWishlist(fetchedWishlist);
      setRecords(fetchedRecords);
    } catch (err) {
      console.error("Failed to load data", err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    initData();
  }, [initData]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
  };

  // Helper to find today's record
  const getTodayRecord = () => {
    const today = getTodayStr();
    return records.find(r => r.date === today) || null;
  };

  const activePunch = getTodayRecord();

  // --- COMPUTATIONS & ANIMATION ---

  // Animation Loop
  const requestRef = useRef<number>(0);
  const updateEarnings = useCallback(() => {
    setEarnings(calculateEarnings(settings));
    requestRef.current = requestAnimationFrame(updateEarnings);
  }, [settings]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(updateEarnings);
    return () => cancelAnimationFrame(requestRef.current);
  }, [updateEarnings]);

  // Check Completions
  useEffect(() => {
    const checkCompletions = () => {
      if (loading) return;

      const currentYear = new Date().getFullYear();
      const spentThisYear = wishlist
        .filter(i => i.completed && i.completedAt && new Date(i.completedAt).getFullYear() === currentYear)
        .reduce((sum, i) => sum + i.price, 0);

      const availableBalance = (earnings.earnedYear + (settings.carryOverAmount || 0)) - spentThisYear;

      let hasChanges = false;
      const updatedList = wishlist.map(item => {
        const affordable = availableBalance >= item.price;

        // Just local state updates for celebration flags, no need to sync to DB for "celebrated" unless we want to persist "seen celebration"
        // Ideally we do. My schema has 'celebrated'.
        if (affordable && !item.celebrated && !item.completed) {
          confetti({ particleCount: 150, spread: 70, origin: { y: 0.6 }, colors: ['#34d399', '#fbbf24', '#818cf8'] });
          setShowCelebration(item.name);
          setTimeout(() => setShowCelebration(null), 4000);

          item.celebrated = true; // Mutating clone logic below
          // Create temp updated item to sync
          api.syncWishlistItem({ ...item, celebrated: true });
          hasChanges = true;
          return { ...item, celebrated: true };
        }

        if (!affordable && item.celebrated && !item.completed) {
          item.celebrated = false;
          api.syncWishlistItem({ ...item, celebrated: false });
          hasChanges = true;
          return { ...item, celebrated: false };
        }
        return item;
      });

      if (hasChanges) {
        setWishlist(updatedList);
      }
    };
    const interval = setInterval(checkCompletions, 1000);
    return () => clearInterval(interval);
  }, [earnings.earnedYear, wishlist, settings.carryOverAmount, loading]);

  // --- HANDLERS (With API Sync) ---

  const handleUpdateSettings = (newSettings: UserSettings) => {
    setSettings(newSettings);
    api.saveSettings(newSettings).catch(err => console.error("Failed to save settings", err));
  };

  const togglePrivacy = () => {
    const styles = { ...settings, privacyMode: !settings.privacyMode };
    handleUpdateSettings(styles);
  };

  const handleAddItem = (name: string, price: number, priority: Priority) => {
    const maxOrder = wishlist.length > 0 ? Math.max(...wishlist.map(i => i.order || 0)) : 0;
    const newItem: WishItem = {
      id: Date.now().toString(),
      name,
      price,
      priority,
      completed: false,
      celebrated: false,
      order: maxOrder + 1,
      createdAt: Date.now(),
      completedAt: null
    };
    setWishlist([...wishlist, newItem]);
    api.syncWishlistItem(newItem);
  };

  const handleRemoveItem = (id: string) => {
    setWishlist(wishlist.filter(i => i.id !== id));
    api.deleteWishlistItem(id);
  };

  const handleUpdateItem = (id: string, updates: Partial<WishItem>) => {
    const target = wishlist.find(i => i.id === id);
    if (!target) return;
    const updated = { ...target, ...updates };
    setWishlist(wishlist.map(item => item.id === id ? updated : item));
    api.syncWishlistItem(updated);
  };

  const handleCompleteItem = (id: string) => {
    const target = wishlist.find(i => i.id === id);
    if (!target) return;

    const updated = {
      ...target,
      completed: true,
      completedAt: Date.now()
    };

    setWishlist(wishlist.map(item => item.id === id ? updated : item));
    api.syncWishlistItem(updated);
    confetti({ particleCount: 100, spread: 60, origin: { y: 0.7 } });
  };

  const handleReorderItems = (newOrderList: WishItem[]) => {
    const updated = newOrderList.map((item, index) => ({
      ...item,
      order: index
    }));
    setWishlist(updated);
    // Sync all reordered items (could be optimized efficiently but keeping simple)
    updated.forEach(item => api.syncWishlistItem(item));
  };

  const updateRecordInList = (newRecord: WorkRecord) => {
    const totalHours = calculateTotalHours(newRecord);
    const benchmark = calculateBenchmark(settings);

    const finalized: WorkRecord = {
      ...newRecord,
      actualDurationHours: totalHours,
      realHourlyRate: totalHours > 0 ? newRecord.dailyWageFixed / totalHours : 0,
      isStandardMet: (totalHours > 0 ? newRecord.dailyWageFixed / totalHours : 0) >= benchmark
    };

    setRecords(prev => {
      const others = prev.filter(r => r.date !== finalized.date);
      return [...others, finalized];
    });
    api.syncRecord(finalized);
  };

  const handlePunchIn = () => {
    if (activePunch) return;
    const now = new Date();
    const todayStr = getTodayStr();

    const newRecord: WorkRecord = {
      date: todayStr,
      startTime: now.getTime(),
      endTime: null,
      overtimeLogs: [],
      actualDurationHours: 0,
      dailyWageFixed: calculateFixedDailyWage(settings, now),
      realHourlyRate: 0,
      isStandardMet: false
    };
    updateRecordInList(newRecord);
  };

  const handlePunchOut = () => {
    if (!activePunch) return;
    const now = new Date();
    updateRecordInList({
      ...activePunch,
      endTime: now.getTime()
    });
  };

  const handleStartOvertime = () => {
    if (!activePunch) return;
    const now = new Date();
    const updatedLogs = [...activePunch.overtimeLogs, { start: now.getTime(), end: null }];
    updateRecordInList({ ...activePunch, overtimeLogs: updatedLogs });
  };

  const handleEndOvertime = () => {
    if (!activePunch) return;
    const now = new Date();
    const logs = [...activePunch.overtimeLogs];
    if (logs.length > 0) {
      const last = logs[logs.length - 1];
      if (!last.end) {
        last.end = now.getTime();
      }
    }
    updateRecordInList({ ...activePunch, overtimeLogs: logs });
  };

  const handleUpdateRecord = (updated: WorkRecord) => {
    updateRecordInList(updated);
  };

  const goalStatus = (() => {
    let current = 0;
    let target = settings.dailyGoalValue || 1;
    let unit = '';
    if (settings.dailyGoalType === 'hours') {
      current = earnings.secondsWorkedToday / 3600;
      unit = '小时';
    } else {
      current = earnings.earnedToday;
      unit = settings.currencySymbol;
    }
    const percentage = Math.min(100, (current / target) * 100);
    return { current, target, percentage, isReached: current >= target, unit };
  })();

  const formatPrivate = (val: string) => settings.privacyMode ? '****' : val;

  if (authLoading) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-emerald-500">
      <div className="animate-pulse">Loading MoneyFlow...</div>
    </div>;
  }

  if (!user) {
    return <AuthEmail onLogin={() => initData()} />;
  }

  if (loading) {
    return <div className="min-h-screen bg-slate-950 flex items-center justify-center text-emerald-500">
      <div className="animate-pulse">Loading Your Data...</div>
    </div>;
  }

  // --- RENDER ---
  return (
    <div className="min-h-screen bg-slate-950 pb-20 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-96 bg-gradient-to-b from-emerald-900/20 to-transparent pointer-events-none" />

      {/* Header */}
      <header className="relative z-10 p-4 flex justify-between items-center bg-slate-950/80 backdrop-blur sticky top-0 border-b border-slate-800/50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 bg-emerald-500 rounded-lg flex items-center justify-center shadow-lg shadow-emerald-500/30">
            <Wallet className="text-slate-900" size={18} />
          </div>
          <h1 className="font-bold text-lg text-slate-100 tracking-tight">MoneyFlow</h1>
        </div>
        <div className="flex items-center gap-2">
          <button onClick={handleLogout} className="p-2 bg-slate-800/80 text-slate-300 rounded-full hover:bg-red-500/20 hover:text-red-400 transition">
            <LogOut size={20} />
          </button>
          <button onClick={() => setIsSettingsOpen(true)} className="p-2 bg-slate-800/80 text-slate-300 rounded-full hover:bg-slate-700 transition">
            <Settings size={20} />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 px-4 pt-4">

        {currentView === 'home' && (
          <>
            {/* Ticker */}
            <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-3xl p-6 shadow-2xl border border-slate-700/50 mb-6 relative group">
              <button
                onClick={togglePrivacy}
                className="absolute top-4 right-4 text-slate-500 hover:text-emerald-400 transition-colors p-2"
              >
                {settings.privacyMode ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>

              <div className="flex items-center gap-2 text-emerald-400 mb-2 text-sm font-medium uppercase tracking-wider">
                <Clock size={14} className="animate-pulse" /> 今日已赚 (理论值)
              </div>
              <div className="text-5xl font-bold text-white font-mono tracking-tighter mb-1">
                {settings.currencySymbol}
                {earnings.earnedToday.toLocaleString('zh-CN', { minimumFractionDigits: 4, maximumFractionDigits: 4 })}
              </div>

              <div className="grid grid-cols-2 gap-4 mt-6">
                <div className="bg-slate-950/50 rounded-xl p-3 border border-slate-800">
                  <div className="text-slate-400 text-xs mb-1">今年累计</div>
                  <div className="text-slate-200 font-mono font-bold">
                    {formatPrivate(formatCurrency(earnings.earnedYear, settings.currencySymbol))}
                  </div>
                </div>
                <div className="bg-slate-950/50 rounded-xl p-3 border border-slate-800">
                  <div className="text-slate-400 text-xs mb-1">秒薪</div>
                  <div className="text-emerald-400 font-mono font-bold">
                    {formatPrivate(earnings.perSecond.toFixed(4))}
                  </div>
                </div>
              </div>
            </div>

            {/* Stats Breakdown (Hidden in Privacy Mode) */}
            {!settings.privacyMode && (
              <div className="grid grid-cols-3 gap-2 mb-4 animate-fade-in">
                <div className="bg-slate-900/50 p-3 rounded-xl text-center border border-slate-800/50">
                  <div className="text-slate-500 text-[10px] uppercase">时薪</div>
                  <div className="text-slate-200 font-bold text-sm">{formatCurrency(earnings.perHour, '')}</div>
                </div>
                <div className="bg-slate-900/50 p-3 rounded-xl text-center border border-slate-800/50">
                  <div className="text-slate-500 text-[10px] uppercase">分薪</div>
                  <div className="text-slate-200 font-bold text-sm">{formatCurrency(earnings.perMinute, '')}</div>
                </div>
                <div className="bg-slate-900/50 p-3 rounded-xl text-center border border-slate-800/50">
                  <div className="text-slate-500 text-[10px] uppercase">日薪</div>
                  <div className="text-slate-200 font-bold text-sm">{formatCurrency(earnings.perDay, '')}</div>
                </div>
              </div>
            )}

            {settings.privacyMode && (
              <div className="mb-4 text-center text-xs text-slate-600 italic border border-slate-800 rounded-lg py-2">
                隐私模式已开启，敏感数据已隐藏
              </div>
            )}

            {/* Daily Goal */}
            <div className="bg-slate-900/80 rounded-2xl p-4 border border-slate-800 mb-6 relative overflow-hidden">
              {goalStatus.isReached && (
                <div className="absolute top-0 right-0 p-4 opacity-10">
                  <Trophy size={64} className="text-yellow-500" />
                </div>
              )}
              <div className="flex justify-between items-center mb-2 relative z-10">
                <div className="flex items-center gap-2">
                  <Target size={16} className={goalStatus.isReached ? "text-yellow-400" : "text-blue-400"} />
                  <h3 className="text-sm font-bold text-slate-200">
                    {goalStatus.isReached ? "今日目标达成！🎉" : "今日小目标"}
                  </h3>
                </div>
                <div className="text-xs text-slate-400 font-mono">
                  {settings.dailyGoalType === 'earnings'
                    ? `${formatCurrency(goalStatus.current, settings.currencySymbol)} / ${formatPrivate(formatCurrency(goalStatus.target, settings.currencySymbol))}`
                    : `${goalStatus.current.toFixed(2)}h / ${goalStatus.target}h`
                  }
                </div>
              </div>
              <div className="w-full h-3 bg-slate-950 rounded-full overflow-hidden mb-2 border border-slate-800 relative z-10">
                <div
                  className={`h-full rounded-full transition-all duration-1000 ${goalStatus.isReached ? 'bg-gradient-to-r from-yellow-400 to-orange-500' : 'bg-blue-500'}`}
                  style={{ width: `${goalStatus.percentage}%` }}
                />
              </div>
            </div>

            <Wishlist
              items={wishlist}
              accumulatedMoney={earnings.earnedYear}
              carryOverAmount={settings.carryOverAmount || 0}
              hourlyWage={earnings.perHour}
              currencySymbol={settings.currencySymbol}
              onAddItem={handleAddItem}
              onRemoveItem={handleRemoveItem}
              onUpdateItem={handleUpdateItem}
              onCompleteItem={handleCompleteItem}
              onReorderItems={handleReorderItems}
            />
          </>
        )}

        {currentView === 'stats' && (
          <StatsView
            records={records}
            settings={settings}
            todayRecord={activePunch || null}
            onPunchIn={handlePunchIn}
            onPunchOut={handlePunchOut}
            onStartOvertime={handleStartOvertime}
            onEndOvertime={handleEndOvertime}
            onUpdateRecord={handleUpdateRecord}
          />
        )}

        {/* Celebration Toast - Fixed Mobile Responsive */}
        {showCelebration && (
          <div className="fixed inset-0 z-50 flex items-center justify-center px-4 pointer-events-none">
            <div className="bg-emerald-500 text-slate-900 p-6 rounded-2xl shadow-2xl flex flex-col items-center text-center border-4 border-emerald-400/50 w-full max-w-sm animate-[scale-in_0.3s_ease-out] pointer-events-auto">
              <span className="text-5xl mb-3">🎉</span>
              <h3 className="font-bold text-2xl mb-2">愿望达成!</h3>
              <p className="text-base font-medium opacity-90 leading-tight">
                你能买得起 <span className="font-bold underline decoration-wavy decoration-slate-900">{showCelebration}</span> 了!
              </p>
              <button
                onClick={() => setShowCelebration(null)}
                className="mt-6 bg-slate-900 text-white px-6 py-2 rounded-lg font-bold text-sm hover:bg-slate-800 transition"
              >
                太棒了
              </button>
            </div>
          </div>
        )}

      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 w-full bg-slate-950 border-t border-slate-800 px-6 py-3 flex justify-around items-center z-40 pb-safe">
        <button
          onClick={() => setCurrentView('home')}
          className={`flex flex-col items-center gap-1 transition ${currentView === 'home' ? 'text-emerald-400' : 'text-slate-500'}`}
        >
          <LayoutDashboard size={24} />
          <span className="text-[10px] font-bold">看板</span>
        </button>
        <div className="w-px h-8 bg-slate-800" />
        <button
          onClick={() => setCurrentView('stats')}
          className={`flex flex-col items-center gap-1 transition ${currentView === 'stats' ? 'text-emerald-400' : 'text-slate-500'}`}
        >
          <BarChart3 size={24} />
          <span className="text-[10px] font-bold">打卡/数据</span>
        </button>
      </nav>

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        settings={settings}
        onSave={handleUpdateSettings}
      />
    </div>
  );
};

export default App;