import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, TrendingDown, Shield, Zap, Bell, 
  Settings, LayoutDashboard, History, MessageSquare,
  LogOut, User, ChevronRight, AlertCircle, Info,
  BarChart3, Wallet, Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db } from './firebase';
import { 
  signInWithPopup, 
  GoogleAuthProvider, 
  onAuthStateChanged, 
  signOut,
  User as FirebaseUser
} from 'firebase/auth';
import { 
  doc, 
  getDoc, 
  setDoc, 
  onSnapshot, 
  collection, 
  query, 
  orderBy, 
  limit 
} from 'firebase/firestore';
import { GoogleGenAI } from '@google/genai';
import { cn } from './lib/utils';

// --- Types ---
interface MarketStatus {
  btcPrice: number;
  ethPrice: number;
  fearGreedIndex: number;
  btcDominance: number;
  marketSentiment: string;
  activeSignals: number;
  timestamp: string;
}

interface Signal {
  id: string;
  asset: string;
  direction: 'LONG' | 'SHORT';
  entryPrice: number;
  takeProfit: number[];
  stopLoss: number;
  leverage: number;
  confidence: number;
  reasoning: string;
  type: 'FREE' | 'PREMIUM';
  status: 'active' | 'hit_tp' | 'hit_sl' | 'cancelled';
  createdAt: any;
}

interface UserProfile {
  uid: string;
  email: string;
  subscriptionStatus: 'free' | 'premium' | 'admin';
  riskSettings?: {
    maxPositionSize: number;
    maxDailyLoss: number;
    maxSimultaneousTrades: number;
    preferredLeverage: number;
  };
}

// --- Components ---

const SidebarItem = ({ icon: Icon, label, active, onClick }: { icon: any, label: string, active?: boolean, onClick: () => void }) => (
  <button
    onClick={onClick}
    className={cn(
      "flex items-center gap-3 w-full px-4 py-3 text-sm font-medium transition-colors rounded-lg",
      active 
        ? "bg-zinc-800 text-white" 
        : "text-zinc-400 hover:text-white hover:bg-zinc-900"
    )}
  >
    <Icon size={18} />
    <span>{label}</span>
  </button>
);

const StatCard = ({ label, value, subValue, trend }: { label: string, value: string, subValue?: string, trend?: 'up' | 'down' }) => (
  <div className="bg-zinc-900 border border-zinc-800 p-5 rounded-xl">
    <p className="text-xs font-mono uppercase tracking-wider text-zinc-500 mb-1">{label}</p>
    <div className="flex items-end gap-2">
      <h3 className="text-2xl font-semibold text-white">{value}</h3>
      {trend && (
        <span className={cn(
          "text-xs font-medium mb-1 flex items-center",
          trend === 'up' ? "text-emerald-500" : "text-rose-500"
        )}>
          {trend === 'up' ? <TrendingUp size={12} className="mr-1" /> : <TrendingDown size={12} className="mr-1" />}
          {subValue}
        </span>
      )}
    </div>
  </div>
);

const SignalCard: React.FC<{ signal: Signal, isPremium: boolean }> = ({ signal, isPremium }) => {
  const isLocked = signal.type === 'PREMIUM' && !isPremium;

  return (
    <div className={cn(
      "bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden transition-all",
      isLocked ? "opacity-75" : "hover:border-zinc-700"
    )}>
      <div className="p-4 border-bottom border-zinc-800 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <span className="font-bold text-white">{signal.asset}</span>
          <span className={cn(
            "text-[10px] px-1.5 py-0.5 rounded font-bold uppercase",
            signal.direction === 'LONG' ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500"
          )}>
            {signal.direction}
          </span>
        </div>
        <span className={cn(
          "text-[10px] px-1.5 py-0.5 rounded font-bold uppercase",
          signal.type === 'PREMIUM' ? "bg-amber-500/10 text-amber-500" : "bg-zinc-800 text-zinc-400"
        )}>
          {signal.type}
        </span>
      </div>
      
      <div className="p-4 space-y-3">
        {isLocked ? (
          <div className="py-8 flex flex-col items-center justify-center text-center space-y-3">
            <Shield size={32} className="text-amber-500 opacity-50" />
            <div>
              <p className="text-sm font-medium text-white">Premium Signal</p>
              <p className="text-xs text-zinc-500">Upgrade to unlock full details</p>
            </div>
            <button className="text-xs bg-amber-500 text-black font-bold px-4 py-2 rounded-lg hover:bg-amber-400 transition-colors">
              Upgrade Now
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] uppercase text-zinc-500 font-mono">Entry Zone</p>
                <p className="text-sm font-medium text-white">${signal.entryPrice.toLocaleString()}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-zinc-500 font-mono">Leverage</p>
                <p className="text-sm font-medium text-white">{signal.leverage}x</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-zinc-500 font-mono">Take Profit</p>
                <p className="text-sm font-medium text-emerald-500">${signal.takeProfit[0].toLocaleString()}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-zinc-500 font-mono">Stop Loss</p>
                <p className="text-sm font-medium text-rose-500">${signal.stopLoss.toLocaleString()}</p>
              </div>
            </div>
            <div className="pt-2 border-t border-zinc-800">
              <div className="flex justify-between items-center mb-1">
                <p className="text-[10px] uppercase text-zinc-500 font-mono">Confidence</p>
                <p className="text-xs font-bold text-white">{signal.confidence}%</p>
              </div>
              <div className="w-full bg-zinc-800 h-1 rounded-full overflow-hidden">
                <div 
                  className="bg-emerald-500 h-full" 
                  style={{ width: `${signal.confidence}%` }}
                />
              </div>
            </div>
            <p className="text-xs text-zinc-400 line-clamp-2 italic">"{signal.reasoning}"</p>
          </>
        )}
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [marketStatus, setMarketStatus] = useState<MarketStatus | null>(null);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        // Fetch or create profile
        const path = `users/${firebaseUser.uid}`;
        const userRef = doc(db, 'users', firebaseUser.uid);
        try {
          const userSnap = await getDoc(userRef);
          
          if (userSnap.exists()) {
            setProfile(userSnap.data() as UserProfile);
          } else {
            const newProfile: UserProfile = {
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              subscriptionStatus: 'free',
              riskSettings: {
                maxPositionSize: 2,
                maxDailyLoss: 5,
                maxSimultaneousTrades: 3,
                preferredLeverage: 10
              }
            };
            await setDoc(userRef, newProfile);
            setProfile(newProfile);
          }
        } catch (error) {
          import('./firebase').then(({ handleFirestoreError, OperationType }) => {
            handleFirestoreError(error, OperationType.GET, path);
          });
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    // Fetch market status
    fetch('/api/market-status')
      .then(res => res.json())
      .then(data => setMarketStatus(data))
      .catch(err => console.error("Market fetch error:", err));
  }, []);

  useEffect(() => {
    if (!user) {
      setSignals([]);
      return;
    }

    // Listen to signals
    const path = 'signals';
    const signalsQuery = query(collection(db, path), orderBy('createdAt', 'desc'), limit(10));
    const unsubscribeSignals = onSnapshot(signalsQuery, (snapshot) => {
      const newSignals = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Signal));
      setSignals(newSignals);
    }, (error) => {
      // Gracefully handle permission denied for unauthenticated state
      if (error.code === 'permission-denied') {
        console.warn("Firestore: Permission denied for signals. User might not be fully authenticated yet.");
        return;
      }
      import('./firebase').then(({ handleFirestoreError, OperationType }) => {
        handleFirestoreError(error, OperationType.GET, path);
      });
    });

    return () => unsubscribeSignals();
  }, [user]);

  const handleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleLogout = () => signOut(auth);

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Zap className="text-emerald-500 animate-pulse" size={48} />
          <p className="text-zinc-500 font-mono text-sm tracking-widest uppercase">Initializing CryptoEdge AI...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-black flex flex-col items-center justify-center p-6">
        <div className="max-w-md w-full space-y-8 text-center">
          <div className="space-y-2">
            <div className="flex justify-center">
              <div className="bg-emerald-500/10 p-4 rounded-2xl">
                <Zap className="text-emerald-500" size={48} />
              </div>
            </div>
            <h1 className="text-4xl font-bold text-white tracking-tight">CryptoEdge AI</h1>
            <p className="text-zinc-400">Professional Futures Trading Intelligence</p>
          </div>

          <div className="bg-zinc-900 border border-zinc-800 p-8 rounded-3xl space-y-6">
            <div className="space-y-4 text-left">
              <div className="flex items-start gap-3">
                <div className="mt-1 bg-emerald-500/20 p-1.5 rounded-lg">
                  <TrendingUp size={16} className="text-emerald-500" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">Real-time Signals</p>
                  <p className="text-xs text-zinc-500">High-confidence LONG/SHORT setups with entry, TP, and SL.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="mt-1 bg-blue-500/20 p-1.5 rounded-lg">
                  <Shield size={16} className="text-blue-500" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">Risk Management</p>
                  <p className="text-xs text-zinc-500">Automated protection based on your personal risk profile.</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <div className="mt-1 bg-purple-500/20 p-1.5 rounded-lg">
                  <Zap size={16} className="text-purple-500" />
                </div>
                <div>
                  <p className="text-sm font-medium text-white">Auto-Execution</p>
                  <p className="text-xs text-zinc-500">Connect your exchange and let the AI trade for you.</p>
                </div>
              </div>
            </div>

            <button 
              onClick={handleLogin}
              className="w-full bg-white text-black font-bold py-4 rounded-xl flex items-center justify-center gap-2 hover:bg-zinc-200 transition-colors"
            >
              <img src="https://www.google.com/favicon.ico" className="w-4 h-4" alt="Google" referrerPolicy="no-referrer" />
              Continue with Google
            </button>

            <p className="text-[10px] text-zinc-600 uppercase tracking-widest font-mono">
              Secure Authentication via Firebase
            </p>
          </div>

          <div className="text-[10px] text-zinc-500 max-w-xs mx-auto">
            Trading crypto futures involves significant risk. CryptoEdge AI provides tools and signals to assist your trading — final responsibility lies with the user.
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-zinc-300 flex">
      {/* Sidebar */}
      <aside className="w-64 border-r border-zinc-800 flex flex-col hidden md:flex">
        <div className="p-6 flex items-center gap-3">
          <Zap className="text-emerald-500" size={24} />
          <span className="text-xl font-bold text-white tracking-tight">CryptoEdge</span>
        </div>

        <nav className="flex-1 px-4 space-y-1">
          <SidebarItem 
            icon={LayoutDashboard} 
            label="Dashboard" 
            active={activeTab === 'dashboard'} 
            onClick={() => setActiveTab('dashboard')} 
          />
          <SidebarItem 
            icon={TrendingUp} 
            label="Signals" 
            active={activeTab === 'signals'} 
            onClick={() => setActiveTab('signals')} 
          />
          <SidebarItem 
            icon={History} 
            label="Trade History" 
            active={activeTab === 'history'} 
            onClick={() => setActiveTab('history')} 
          />
          <SidebarItem 
            icon={Settings} 
            label="Risk Settings" 
            active={activeTab === 'settings'} 
            onClick={() => setActiveTab('settings')} 
          />
          <SidebarItem 
            icon={MessageSquare} 
            label="Support" 
            active={activeTab === 'support'} 
            onClick={() => setActiveTab('support')} 
          />
        </nav>

        <div className="p-4 mt-auto">
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-xl p-4 mb-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[10px] font-mono uppercase text-zinc-500">AI Engine Active</span>
            </div>
            <p className="text-xs text-zinc-400">Monitoring 42 pairs across 3 exchanges.</p>
          </div>

          <button 
            onClick={handleLogout}
            className="flex items-center gap-3 w-full px-4 py-3 text-sm font-medium text-rose-500 hover:bg-rose-500/10 rounded-lg transition-colors"
          >
            <LogOut size={18} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-screen overflow-hidden">
        {/* Header */}
        <header className="h-16 border-b border-zinc-800 flex items-center justify-between px-8 bg-black/50 backdrop-blur-md sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <h2 className="text-lg font-semibold text-white capitalize">{activeTab}</h2>
            {marketStatus && (
              <div className="hidden lg:flex items-center gap-6 border-l border-zinc-800 ml-4 pl-6">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-zinc-500 uppercase">BTC</span>
                  <span className="text-xs font-bold text-white">${marketStatus.btcPrice.toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-zinc-500 uppercase">ETH</span>
                  <span className="text-xs font-bold text-white">${marketStatus.ethPrice.toLocaleString()}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-zinc-500 uppercase">Fear & Greed</span>
                  <span className={cn(
                    "text-xs font-bold",
                    marketStatus.fearGreedIndex > 60 ? "text-emerald-500" : marketStatus.fearGreedIndex < 40 ? "text-rose-500" : "text-amber-500"
                  )}>{marketStatus.fearGreedIndex}</span>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-4">
            <button className="p-2 text-zinc-400 hover:text-white transition-colors">
              <Bell size={20} />
            </button>
            <div className="flex items-center gap-3 pl-4 border-l border-zinc-800">
              <div className="text-right hidden sm:block">
                <p className="text-xs font-bold text-white">{user.displayName || 'Trader'}</p>
                <p className="text-[10px] text-amber-500 font-bold uppercase tracking-tighter">
                  {profile?.subscriptionStatus || 'Free'} Plan
                </p>
              </div>
              <div className="w-8 h-8 rounded-full bg-zinc-800 overflow-hidden border border-zinc-700">
                {user.photoURL ? (
                  <img src={user.photoURL} alt="User" referrerPolicy="no-referrer" />
                ) : (
                  <User className="w-full h-full p-1.5 text-zinc-500" />
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Scrollable Area */}
        <div className="flex-1 overflow-y-auto p-8">
          <AnimatePresence mode="wait">
            {activeTab === 'dashboard' && (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-8"
              >
                {/* Welcome & Quick Stats */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                  <StatCard label="Portfolio PnL" value="+12.4%" subValue="2.1% today" trend="up" />
                  <StatCard label="Active Trades" value="3" subValue="2 Long, 1 Short" />
                  <StatCard label="Win Rate" value="68.2%" subValue="+4.5% this week" trend="up" />
                  <StatCard label="Daily Limit" value="75%" subValue="$1,240 remaining" />
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                  {/* Market Overview */}
                  <div className="lg:col-span-2 space-y-6">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <BarChart3 size={20} className="text-emerald-500" />
                        Market Intelligence
                      </h3>
                      <button className="text-xs text-emerald-500 font-bold flex items-center gap-1 hover:underline">
                        Full Analysis <ChevronRight size={14} />
                      </button>
                    </div>
                    
                    <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-6">
                      <div className="flex items-center gap-4 mb-6">
                        <div className="bg-emerald-500/10 p-3 rounded-xl">
                          <Activity className="text-emerald-500" size={24} />
                        </div>
                        <div>
                          <h4 className="text-white font-bold">Current Sentiment: {marketStatus?.marketSentiment || 'Analyzing...'}</h4>
                          <p className="text-xs text-zinc-500">AI analysis based on price action, volume, and social sentiment.</p>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
                        <div className="space-y-1">
                          <p className="text-[10px] uppercase text-zinc-500 font-mono">BTC Dominance</p>
                          <p className="text-lg font-bold text-white">{marketStatus?.btcDominance}%</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[10px] uppercase text-zinc-500 font-mono">Volatility (24h)</p>
                          <p className="text-lg font-bold text-white">High</p>
                        </div>
                        <div className="space-y-1">
                          <p className="text-[10px] uppercase text-zinc-500 font-mono">Funding Rates</p>
                          <p className="text-lg font-bold text-emerald-500">Positive</p>
                        </div>
                      </div>

                      <div className="mt-8 p-4 bg-zinc-950 rounded-xl border border-zinc-800/50">
                        <div className="flex items-center gap-2 mb-2">
                          <Info size={14} className="text-blue-500" />
                          <span className="text-[10px] font-bold uppercase text-zinc-400">AI Market Insight</span>
                        </div>
                        <p className="text-sm text-zinc-300 leading-relaxed">
                          BTC is consolidating above the $65k support level. Order book data shows significant buy walls at $64,800. We expect a breakout attempt towards $67,200 in the next 12-24 hours. Funding rates are neutral, suggesting a healthy accumulation phase.
                        </p>
                      </div>
                    </div>

                    {/* Open Trades Table */}
                    <div className="space-y-4">
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Wallet size={20} className="text-blue-500" />
                        Active Positions
                      </h3>
                      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl overflow-hidden">
                        <table className="w-full text-left text-sm">
                          <thead className="bg-zinc-950 text-[10px] uppercase font-mono text-zinc-500">
                            <tr>
                              <th className="px-6 py-4">Asset</th>
                              <th className="px-6 py-4">Type</th>
                              <th className="px-6 py-4">Entry</th>
                              <th className="px-6 py-4">Current</th>
                              <th className="px-6 py-4">PnL</th>
                              <th className="px-6 py-4">Action</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-800">
                            <tr>
                              <td className="px-6 py-4 font-bold text-white">BTC/USDT</td>
                              <td className="px-6 py-4"><span className="text-emerald-500 font-bold">LONG 10x</span></td>
                              <td className="px-6 py-4 text-zinc-400">$64,200</td>
                              <td className="px-6 py-4 text-white">$65,432</td>
                              <td className="px-6 py-4"><span className="text-emerald-500 font-bold">+19.2%</span></td>
                              <td className="px-6 py-4">
                                <button className="text-[10px] bg-zinc-800 hover:bg-zinc-700 text-white px-3 py-1.5 rounded-lg transition-colors">Manage</button>
                              </td>
                            </tr>
                            <tr>
                              <td className="px-6 py-4 font-bold text-white">SOL/USDT</td>
                              <td className="px-6 py-4"><span className="text-rose-500 font-bold">SHORT 5x</span></td>
                              <td className="px-6 py-4 text-zinc-400">$142.50</td>
                              <td className="px-6 py-4 text-white">$138.20</td>
                              <td className="px-6 py-4"><span className="text-emerald-500 font-bold">+15.1%</span></td>
                              <td className="px-6 py-4">
                                <button className="text-[10px] bg-zinc-800 hover:bg-zinc-700 text-white px-3 py-1.5 rounded-lg transition-colors">Manage</button>
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>

                  {/* Latest Signals Sidebar */}
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-bold text-white flex items-center gap-2">
                        <Zap size={20} className="text-amber-500" />
                        Latest Signals
                      </h3>
                      <div className="flex gap-2">
                        <button 
                          onClick={async () => {
                            const { generateMarketSignal } = await import('./services/aiService');
                            await generateMarketSignal();
                          }}
                          className="text-[10px] bg-amber-500/10 text-amber-500 border border-amber-500/20 px-2 py-1 rounded hover:bg-amber-500/20 transition-colors"
                        >
                          Generate AI Signal
                        </button>
                        <button 
                          onClick={() => setActiveTab('signals')}
                          className="text-xs text-zinc-500 hover:text-white transition-colors"
                        >
                          View All
                        </button>
                      </div>
                    </div>

                    <div className="space-y-4">
                      {signals.length > 0 ? (
                        signals.map(signal => (
                          <SignalCard 
                            key={signal.id} 
                            signal={signal} 
                            isPremium={profile?.subscriptionStatus === 'premium' || profile?.subscriptionStatus === 'admin'} 
                          />
                        ))
                      ) : (
                        <div className="bg-zinc-900/50 border border-zinc-800 border-dashed rounded-2xl p-8 text-center space-y-3">
                          <Zap size={32} className="mx-auto text-zinc-700" />
                          <p className="text-sm text-zinc-500">No active signals at the moment. The AI is scanning the markets...</p>
                        </div>
                      )}
                    </div>

                    {/* Risk Alert */}
                    <div className="bg-rose-500/10 border border-rose-500/20 p-4 rounded-2xl flex gap-3">
                      <AlertCircle className="text-rose-500 shrink-0" size={20} />
                      <div>
                        <p className="text-xs font-bold text-white mb-1">High Volatility Warning</p>
                        <p className="text-[10px] text-zinc-400 leading-relaxed">
                          CPI data release in 2 hours. Expect significant market swings. AI has adjusted SL levels for all active positions.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'settings' && (
              <motion.div 
                key="settings"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="max-w-2xl space-y-8"
              >
                <div className="space-y-2">
                  <h3 className="text-2xl font-bold text-white">Risk Management Settings</h3>
                  <p className="text-zinc-400">Define your trading boundaries. The AI will never exceed these limits.</p>
                </div>

                <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-8 space-y-8">
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-white">Max Position Size</p>
                        <p className="text-xs text-zinc-500">Percentage of total portfolio per trade.</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <input 
                          type="range" 
                          min="1" max="10" 
                          defaultValue={profile?.riskSettings?.maxPositionSize || 2}
                          className="w-32 accent-emerald-500" 
                        />
                        <span className="text-sm font-mono text-white w-8 text-right">{profile?.riskSettings?.maxPositionSize || 2}%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-white">Max Daily Loss</p>
                        <p className="text-xs text-zinc-500">Trading stops automatically if hit.</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <input 
                          type="range" 
                          min="1" max="20" 
                          defaultValue={profile?.riskSettings?.maxDailyLoss || 5}
                          className="w-32 accent-rose-500" 
                        />
                        <span className="text-sm font-mono text-white w-8 text-right">{profile?.riskSettings?.maxDailyLoss || 5}%</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-sm font-bold text-white">Preferred Leverage</p>
                        <p className="text-xs text-zinc-500">Default leverage for auto-executed trades.</p>
                      </div>
                      <select 
                        defaultValue="10x"
                        className="bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-1.5 text-sm text-white outline-none"
                      >
                        <option>1x</option>
                        <option>3x</option>
                        <option>5x</option>
                        <option>10x</option>
                        <option>20x</option>
                      </select>
                    </div>
                  </div>

                  <div className="pt-8 border-t border-zinc-800">
                    <h4 className="text-sm font-bold text-white mb-4">Exchange API Connection</h4>
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1.5">
                          <label className="text-[10px] uppercase text-zinc-500 font-mono">Exchange</label>
                          <select className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white outline-none">
                            <option>Binance Futures</option>
                            <option>Bybit Inverse</option>
                            <option>OKX Perpetual</option>
                          </select>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-[10px] uppercase text-zinc-500 font-mono">API Key</label>
                          <input 
                            type="password" 
                            placeholder="••••••••••••••••"
                            className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-emerald-500" 
                          />
                        </div>
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[10px] uppercase text-zinc-500 font-mono">API Secret</label>
                        <input 
                          type="password" 
                          placeholder="••••••••••••••••••••••••••••••••"
                          className="w-full bg-zinc-800 border border-zinc-700 rounded-lg px-3 py-2 text-sm text-white outline-none focus:border-emerald-500" 
                        />
                      </div>
                      <button className="w-full bg-emerald-500 text-black font-bold py-3 rounded-xl hover:bg-emerald-400 transition-colors">
                        Save & Connect Exchange
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
