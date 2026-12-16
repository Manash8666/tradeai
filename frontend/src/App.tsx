import { useState, useEffect } from 'react';
import { ThemeProvider } from './store/ThemeContext';
import { useAuthStore } from './store/authStore';
import { Header, type ActivePlatformView } from './components/Header';
import { CreativeShowcase } from './components/CreativeShowcase';
import { LiveTradingDesk } from './pages/LiveTradingDesk';
import { DemoPortalPage } from './pages/DemoPortalPage';
import { Dashboard } from './pages/Dashboard';
import { OptionStrategyBuilder } from './components/OptionStrategyBuilder';
import { QuantResearchStudio } from './components/QuantResearchStudio';
import { MirajaneBotPanel } from './components/MirajaneBotPanel';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  SignInGateView,
  TerminalLockOverlay,
  RoleGovernanceModal,
  SignOutConfirmModal,
} from './components/AntigravityAuthSystem';

function App() {
  const [currentView, setCurrentView] = useState<ActivePlatformView>('live_trading');
  const { authState, lockTerminal } = useAuthStore();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        if (useAuthStore.getState().authState === 'SIGNED_IN') {
          lockTerminal();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lockTerminal]);

  if (authState === 'SIGNED_OUT') {
    return (
      <ThemeProvider>
        <SignInGateView />
      </ThemeProvider>
    );
  }

  return (
    <ThemeProvider>
      <div className="min-h-screen bg-[#09090B] text-[#F4F4F6] flex flex-col font-sans selection:bg-[#16A34A]/30 selection:text-[#F4F4F6] overflow-x-hidden">
        <Header currentView={currentView} onSelectView={setCurrentView} />

        <main className="flex-1 w-full bg-[#09090B]">
          {currentView === 'showcase' && (
            <ErrorBoundary fallbackTitle="Creative Showcase">
              <CreativeShowcase onSelectView={setCurrentView} />
            </ErrorBoundary>
          )}

          {currentView === 'live_trading' && (
            <ErrorBoundary fallbackTitle="Live Trading Desk">
              <LiveTradingDesk />
            </ErrorBoundary>
          )}

          {currentView === 'demo_portal' && (
            <ErrorBoundary fallbackTitle="1 Crore INR Demo Account Portal">
              <DemoPortalPage onGraduateToProduction={() => setCurrentView('live_trading')} />
            </ErrorBoundary>
          )}

          {currentView === 'strategy_builder' && (
            <div className="max-w-[1520px] mx-auto p-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#242429]">
                <div>
                  <h1 className="text-lg font-bold text-[#F4F4F6] tracking-tight uppercase">
                    OPTIONS STRATEGY BUILDER
                  </h1>
                  <p className="text-xs font-mono text-[#8E8E98] mt-0.5">
                    Real-Time Option Chain · 32 Ready-Made Topologies · Fast IV &lt;0.25ms · SEBI SPAN Margin
                  </p>
                </div>
                <div className="flex items-center gap-2 font-mono">
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#18181C] text-[#22C55E] border border-[#242429]">
                    NSE DERIVATIVES
                  </span>
                  <span className="px-2 py-0.5 rounded text-[10px] text-[#8E8E98] bg-[#111114] border border-[#242429]">
                    ₹ INR PRICING
                  </span>
                </div>
              </div>

              <ErrorBoundary fallbackTitle="Option Strategy Builder Module">
                <OptionStrategyBuilder />
              </ErrorBoundary>
            </div>
          )}

          {currentView === 'quant_lab' && (
            <ErrorBoundary fallbackTitle="Quant Research & Committee Studio">
              <QuantResearchStudio />
            </ErrorBoundary>
          )}

          {currentView === 'mirajane' && (
            <div className="max-w-6xl mx-auto p-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#242429]">
                <div>
                  <h1 className="text-lg font-bold text-[#F4F4F6] tracking-tight uppercase flex items-center gap-2">
                    MIRAJANE STRAUSS <span className="text-[#EAB308] font-semibold">// VOICE AI</span>
                  </h1>
                  <p className="text-xs font-mono text-[#8E8E98] mt-0.5">
                    Voice Intercom · Live Global Macro Scanner · Multi-Persona Quant Committee · SEBI 1-Touch
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono font-semibold bg-[#18181C] text-[#22C55E] border border-[#242429]">
                    VOICE INTERCOM ACTIVE
                  </span>
                </div>
              </div>

              <ErrorBoundary fallbackTitle="Mirajane Autonomous Bot">
                <MirajaneBotPanel onSelectView={setCurrentView} />
              </ErrorBoundary>
            </div>
          )}

          {currentView === 'dashboard' && (
            <ErrorBoundary fallbackTitle="Command Terminal">
              <Dashboard />
            </ErrorBoundary>
          )}
        </main>
        {authState === 'LOCKED' && <TerminalLockOverlay />}
        <RoleGovernanceModal />
        <SignOutConfirmModal />
      </div>
    </ThemeProvider>
  );
}

export default App;
