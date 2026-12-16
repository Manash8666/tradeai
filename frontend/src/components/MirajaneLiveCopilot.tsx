import React, { useState } from 'react';
import {
  Activity,
  BookOpen,
  Bot,
  Brain,
  Check,
  Cpu,
  Flame,
  Lock,
  Pause,
  Play,
  RefreshCw,
  Send,
  ShieldCheck,
  Terminal,
  TrendingUp,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import {
  useSwarmStore,
  type SwarmAgentLog,
  type ExecutionMode,
  type MirajanePersonaMode,
} from '../store/swarmStore';
import { ROLES, useAuthStore } from '../store/authStore';

function verdictBadgeStyle(verdict: SwarmAgentLog['verdict']) {
  switch (verdict) {
    case 'BULLISH':
    case 'PASS':
    case 'FILLED':
      return 'bg-[#16A34A]/15 text-[#22C55E] border-[#22C55E]/30';
    case 'LEARNED':
      return 'bg-[#EAB308]/15 text-[#EAB308] border-[#EAB308]/30';
    case 'BEARISH':
    case 'VETO':
      return 'bg-[#DC2626]/15 text-[#EF4444] border-[#EF4444]/30';
  }
}

interface MirajaneSidebarProps {
  activeSymbol: string;
  liveSpot: number;
  onTradeSynced?: () => void;
}

export const MirajaneDeskSidebar: React.FC<MirajaneSidebarProps> = ({
  activeSymbol,
  liveSpot,
  onTradeSynced,
}) => {
  const {
    wsConnected,
    isRunning,
    isScanning,
    isExecuting,
    mode,
    mirajaneMode,
    pcr,
    logs,
    stagedSetup,
    orders,
    optionChain,
    learning,
    lastError,
    setMode,
    switchPersona,
    toggleRunning,
    triggerScanNow,
    approveSetup,
    dismissSetup,
    closeOrderAndLearn,
    submitCoachingNote,
  } = useSwarmStore();

  const { currentRole } = useAuthStore();
  const perms = ROLES[currentRole].permissions;

  const [coachNote, setCoachNote] = useState('');
  const [coachBusy, setCoachBusy] = useState(false);

  const handleApprove = async () => {
    if (!perms.paperDesk) return;
    const ord = await approveSetup();
    if (ord) onTradeSynced?.();
  };

  const handleSquareOff = async (id: string) => {
    await closeOrderAndLearn(id, liveSpot);
    onTradeSynced?.();
  };

  const handleQuickTeach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coachNote.trim()) return;
    setCoachBusy(true);
    await submitCoachingNote(activeSymbol, coachNote.trim(), 'NEUTRAL');
    setCoachNote('');
    setCoachBusy(false);
  };

  const symbolOrders = orders.filter((o) => o.symbol === activeSymbol);
  const displayOrders = symbolOrders.length > 0 ? symbolOrders : orders;

  return (
    <div className="p-3 rounded-md bg-[#111114] border border-[#242429] space-y-3">
      {/* Header: Identity + WS Link + Evolution Gen */}
      <div className="flex items-center justify-between pb-2 border-b border-[#242429]">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded bg-[#18181C] border border-[#242429] flex items-center justify-center text-[#22C55E]">
            <Bot className="w-3.5 h-3.5" />
          </div>
          <div>
            <div className="text-xs font-bold text-[#F4F4F6] uppercase tracking-tight leading-none">
              MIRAJANE AI COPILOT
            </div>
            <div className="text-[10px] font-mono text-[#8E8E98] tabular-nums mt-0.5">
              GEN-{learning?.generation ?? 7} · {learning?.win_rate_pct ?? 75.9}% WR · PCR {pcr.toFixed(2)}
            </div>
          </div>
        </div>

        <span
          className={`text-[10px] font-mono px-1.5 py-0.5 rounded border flex items-center gap-1 tabular-nums ${
            wsConnected
              ? 'bg-[#16A34A]/15 border-[#22C55E]/30 text-[#22C55E]'
              : 'bg-[#DC2626]/15 border-[#EF4444]/30 text-[#EF4444]'
          }`}
        >
          {wsConnected ? <Wifi className="w-2.5 h-2.5" /> : <WifiOff className="w-2.5 h-2.5" />}
          <span>{wsConnected ? 'WS LIVE' : 'OFFLINE'}</span>
        </span>
      </div>

      {/* Mode Switchers: Execution Mode & Persona */}
      <div className="grid grid-cols-2 gap-1.5">
        <div className="grid grid-cols-2 p-0.5 bg-[#09090B] border border-[#242429] rounded text-[10px] font-mono">
          {(['HITL_APPROVAL', 'FULL_AUTONOMOUS'] as ExecutionMode[]).map((m) => (
            <button
              key={m}
              onClick={() => setMode(m)}
              className={`py-1 rounded-[3px] transition cursor-pointer ${
                mode === m
                  ? m === 'HITL_APPROVAL'
                    ? 'bg-[#18181C] text-[#22C55E] font-semibold'
                    : 'bg-[#18181C] text-[#EAB308] font-semibold'
                  : 'text-[#8E8E98] hover:text-[#F4F4F6]'
              }`}
            >
              {m === 'HITL_APPROVAL' ? 'HITL 1-CLICK' : 'AUTO-EXEC'}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-2 p-0.5 bg-[#09090B] border border-[#242429] rounded text-[10px] font-mono">
          {(['CALM', 'SATAN_SOUL'] as MirajanePersonaMode[]).map((p) => (
            <button
              key={p}
              onClick={() => switchPersona(p)}
              className={`py-1 rounded-[3px] flex items-center justify-center gap-1 transition cursor-pointer ${
                mirajaneMode === p
                  ? p === 'CALM'
                    ? 'bg-[#18181C] text-[#F4F4F6] font-semibold'
                    : 'bg-[#18181C] text-[#EF4444] font-semibold'
                  : 'text-[#8E8E98] hover:text-[#F4F4F6]'
              }`}
            >
              {p === 'SATAN_SOUL' && <Flame className="w-2.5 h-2.5" />}
              <span>{p === 'CALM' ? 'CALM' : 'SATAN'}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Swarm Controls: Scan Now & Halt/Resume */}
      <div className="flex gap-1.5">
        <button
          onClick={triggerScanNow}
          disabled={isScanning}
          className="flex-1 py-1.5 px-2.5 rounded bg-[#18181C] hover:bg-[#242429] border border-[#242429] text-[11px] font-mono text-[#F4F4F6] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`w-3 h-3 text-[#22C55E] ${isScanning ? 'animate-spin' : ''}`} />
          <span>{isScanning ? 'SCANNING CHAIN...' : `SCAN ${activeSymbol} NOW`}</span>
        </button>

        <button
          onClick={toggleRunning}
          className={`px-2.5 py-1.5 rounded border text-[11px] font-mono font-semibold flex items-center gap-1 cursor-pointer ${
            isRunning
              ? 'bg-[#DC2626]/10 border-[#DC2626]/40 text-[#EF4444] hover:bg-[#DC2626]/20'
              : 'bg-[#16A34A] border-[#16A34A] text-[#F4F4F6]'
          }`}
        >
          {isRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
          <span>{isRunning ? 'HALT' : 'LIVE'}</span>
        </button>
      </div>

      {/* Inline NSE Option Chain Strip */}
      {optionChain.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 font-mono text-[10px] tabular-nums">
          {optionChain.slice(0, 4).map((opt) => (
            <div
              key={`${opt.strike}-${opt.option_type}`}
              className="px-2 py-1 rounded bg-[#09090B] border border-[#242429] shrink-0"
            >
              <span className="text-[#F4F4F6] font-semibold">
                {opt.strike} {opt.option_type}
              </span>{' '}
              <span className="text-[#22C55E]">₹{opt.ltp.toFixed(1)}</span>{' '}
              <span className="text-[#565660]">IV {opt.iv}%</span>
            </div>
          ))}
        </div>
      )}

      {/* Staged Swarm Proposal Card */}
      <div className="p-2.5 rounded bg-[#09090B] border border-[#242429] space-y-2.5">
        <div className="flex items-center justify-between border-b border-[#242429] pb-1.5">
          <div className="flex items-center gap-1.5 text-[10px] font-mono font-semibold text-[#F4F4F6]">
            <Cpu className="w-3 h-3 text-[#EAB308]" />
            <span>STAGED SWARM PROPOSAL</span>
          </div>
          <span className="text-[10px] font-mono text-[#22C55E]">NEURO GATE ARMED</span>
        </div>

        {lastError && (
          <div className="px-2 py-1 rounded bg-[#DC2626]/10 border border-[#DC2626]/40 text-[10px] font-mono text-[#EF4444]">
            {lastError}
          </div>
        )}

        {stagedSetup ? (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-mono font-bold text-[#F4F4F6]">
                  {stagedSetup.symbol} · {stagedSetup.strike}
                </div>
                <p className="text-[10px] text-[#8E8E98] leading-snug mt-0.5">
                  {stagedSetup.rationale}
                </p>
              </div>
              <span
                className={`px-1.5 py-0.5 rounded font-mono text-[10px] font-bold shrink-0 ${
                  stagedSetup.side === 'BUY'
                    ? 'bg-[#16A34A]/15 text-[#22C55E]'
                    : 'bg-[#DC2626]/15 text-[#EF4444]'
                }`}
              >
                {stagedSetup.side} · {stagedSetup.consensus}%
              </span>
            </div>

            <div className="grid grid-cols-4 gap-1 bg-[#111114] border border-[#242429] rounded p-1.5 font-mono text-[10px] tabular-nums">
              <div>
                <span className="text-[9px] text-[#565660] block">ENTRY</span>
                <span className="text-[#F4F4F6] font-semibold">₹{stagedSetup.entry}</span>
              </div>
              <div>
                <span className="text-[9px] text-[#565660] block">SL</span>
                <span className="text-[#EF4444] font-semibold">₹{stagedSetup.sl}</span>
              </div>
              <div>
                <span className="text-[9px] text-[#565660] block">TARGET</span>
                <span className="text-[#22C55E] font-semibold">₹{stagedSetup.target}</span>
              </div>
              <div>
                <span className="text-[9px] text-[#565660] block">SIZE</span>
                <span className="text-[#F4F4F6] font-semibold">{stagedSetup.qty}</span>
              </div>
            </div>

            <div className="flex gap-1.5">
              <button
                onClick={dismissSetup}
                className="px-2.5 py-1.5 rounded bg-[#18181C] border border-[#242429] text-[10px] font-mono text-[#8E8E98] hover:text-[#F4F4F6] cursor-pointer"
              >
                DISMISS
              </button>
              <button
                onClick={handleApprove}
                disabled={isExecuting || !perms.paperDesk}
                className={`flex-1 py-1.5 rounded text-[11px] font-semibold flex items-center justify-center gap-1.5 transition ${
                  !perms.paperDesk
                    ? 'bg-[#18181C] text-[#565660] border border-[#242429] cursor-not-allowed'
                    : 'bg-[#16A34A] hover:bg-[#15803D] text-[#F4F4F6] cursor-pointer'
                }`}
              >
                {!perms.paperDesk ? <Lock className="w-3.5 h-3.5 text-[#EF4444]" /> : <ShieldCheck className="w-3.5 h-3.5" />}
                <span>
                  {!perms.paperDesk
                    ? `LOCKED (${currentRole})`
                    : isExecuting
                    ? 'ROUTING...'
                    : `APPROVE & PLOT (${stagedSetup.qty} QTY)`}
                </span>
              </button>
            </div>
          </div>
        ) : (
          <div className="py-3 text-center text-[11px] font-mono text-[#565660]">
            Click SCAN {activeSymbol} NOW or await 14s swarm cycle.
          </div>
        )}
      </div>

      {/* Active Mirajane Live Chart Positions */}
      {displayOrders.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-[#8E8E98]">
            <span>ACTIVE MIRAJANE TRADES ({displayOrders.length})</span>
            <span className="text-[#22C55E]">PLOTTED ON CHART</span>
          </div>
          {displayOrders.map((ord) => (
            <div
              key={ord.id}
              className="p-2 rounded bg-[#09090B] border border-[#242429] flex items-center justify-between gap-2 font-mono text-[11px] tabular-nums"
            >
              <div>
                <div className="font-semibold text-[#F4F4F6] flex items-center gap-1.5">
                  <span>{ord.symbol}</span>
                  <span
                    className={`text-[9px] px-1 rounded ${
                      ord.side === 'BUY' ? 'bg-[#16A34A]/15 text-[#22C55E]' : 'bg-[#DC2626]/15 text-[#EF4444]'
                    }`}
                  >
                    {ord.side} {ord.qty}
                  </span>
                </div>
                <div className="text-[10px] text-[#8E8E98]">
                  Entry ₹{ord.price.toFixed(1)} · SL ₹{ord.sl.toFixed(1)} · T ₹{ord.target.toFixed(1)}
                </div>
              </div>
              <div className="text-right space-y-1">
                <div className={`font-bold ${ord.pnl >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
                  {ord.pnl >= 0 ? '+' : '-'}₹{Math.abs(ord.pnl).toFixed(0)}
                </div>
                <button
                  onClick={() => handleSquareOff(ord.id)}
                  className="px-1.5 py-0.5 rounded bg-[#DC2626]/15 hover:bg-[#DC2626]/30 border border-[#DC2626]/40 text-[#EF4444] text-[9px] font-semibold cursor-pointer"
                >
                  SQUARE OFF &amp; LEARN
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Compact LangGraph Stream Preview */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[10px] font-mono text-[#8E8E98]">
          <span className="flex items-center gap-1">
            <Terminal className="w-3 h-3 text-[#22C55E]" />
            <span>SWARM &amp; LEARNING FEED</span>
          </span>
          <span className="tabular-nums">{logs.length} EVENTS</span>
        </div>
        <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5 font-mono text-[10px]">
          {logs.slice(0, 6).map((log) => (
            <div key={log.id} className="p-1.5 rounded bg-[#09090B] border border-[#242429]">
              <div className="flex items-center justify-between gap-1">
                <div className="flex items-center gap-1.5">
                  <span className="text-[#565660] tabular-nums">{log.ts}</span>
                  <span className="font-bold text-[#F4F4F6]">{log.agent}</span>
                  <span className={`px-1 rounded border text-[9px] ${verdictBadgeStyle(log.verdict)}`}>
                    {log.verdict}
                  </span>
                </div>
                <span className="text-[#565660] tabular-nums">{log.confidence}%</span>
              </div>
              <p className="font-sans text-[10px] text-[#8E8E98] mt-0.5 line-clamp-2">{log.message}</p>
            </div>
          ))}
          {logs.length === 0 && (
            <div className="text-center py-3 text-[#565660]">Initializing LangGraph node feed...</div>
          )}
        </div>
      </div>

      {/* Quick Coach Mirajane Bar */}
      <form onSubmit={handleQuickTeach} className="flex gap-1 pt-1 border-t border-[#242429]">
        <input
          type="text"
          value={coachNote}
          onChange={(e) => setCoachNote(e.target.value)}
          placeholder={`Teach Mirajane rule for ${activeSymbol}...`}
          className="flex-1 bg-[#09090B] border border-[#242429] focus:border-[#34343C] rounded px-2 py-1 text-[11px] font-mono text-[#F4F4F6] placeholder:text-[#565660] focus:outline-none"
        />
        <button
          type="submit"
          disabled={coachBusy || !coachNote.trim()}
          className="px-2 py-1 rounded bg-[#18181C] hover:bg-[#242429] border border-[#242429] text-[10px] font-mono text-[#EAB308] disabled:opacity-40 cursor-pointer flex items-center gap-1"
        >
          <Brain className="w-3 h-3" />
          <span>TEACH</span>
        </button>
      </form>
    </div>
  );
};

export const MirajaneSwarmLearningTab: React.FC<{ activeSymbol: string }> = ({ activeSymbol }) => {
  const { logs, optionChain, learning, submitCoachingNote, triggerScanNow, isScanning } = useSwarmStore();
  const [lessonInput, setLessonInput] = useState('');
  const [biasHint, setBiasHint] = useState<'NEUTRAL' | 'CONSERVATIVE' | 'AGGRESSIVE'>('NEUTRAL');
  const [submitting, setSubmitting] = useState(false);

  const handleTeach = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!lessonInput.trim()) return;
    setSubmitting(true);
    await submitCoachingNote(activeSymbol, lessonInput.trim(), biasHint);
    setLessonInput('');
    setSubmitting(false);
  };

  const patterns = Object.entries(learning?.pattern_weights || {});
  const lessons = learning?.lessons || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 font-mono text-xs">
      {/* LEFT 7 COLS: LANGGRAPH MULTI-AGENT STREAM + LIVE OPTION CHAIN */}
      <div className="lg:col-span-7 bg-[#09090B] border border-[#242429] rounded-md flex flex-col overflow-hidden">
        <div className="px-3 py-2 border-b border-[#242429] bg-[#111114] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Terminal className="w-3.5 h-3.5 text-[#22C55E]" />
            <span className="font-semibold text-[#F4F4F6]">
              LANGGRAPH SWARM EXECUTION STREAM ({activeSymbol})
            </span>
          </div>
          <button
            onClick={triggerScanNow}
            disabled={isScanning}
            className="px-2 py-0.5 rounded bg-[#18181C] hover:bg-[#242429] border border-[#242429] text-[10px] text-[#22C55E] cursor-pointer"
          >
            {isScanning ? 'RUNNING DAG...' : 'RUN CYCLE NOW'}
          </button>
        </div>

        {/* Option Chain Matrix Strip */}
        {optionChain.length > 0 && (
          <div className="px-3 py-2 border-b border-[#242429] flex items-center gap-2 overflow-x-auto tabular-nums text-[11px]">
            <span className="text-[10px] text-[#8E8E98] shrink-0">ATM CHAIN:</span>
            {optionChain.slice(0, 6).map((opt) => (
              <div
                key={`${opt.strike}-${opt.option_type}`}
                className="px-2 py-0.5 rounded bg-[#111114] border border-[#242429] flex items-center gap-1.5 shrink-0"
              >
                <span className="text-[#F4F4F6] font-semibold">
                  {opt.strike} {opt.option_type}
                </span>
                <span className="text-[#22C55E]">₹{opt.ltp.toFixed(1)}</span>
                <span className="text-[#565660]">IV {opt.iv}%</span>
              </div>
            ))}
          </div>
        )}

        <div className="p-3 space-y-2 max-h-72 overflow-y-auto">
          {logs.length === 0 ? (
            <div className="py-6 text-center text-[#565660]">
              Awaiting first LangGraph node execution cycle...
            </div>
          ) : (
            logs.map((log) => (
              <div
                key={log.id}
                className="p-2 rounded bg-[#111114] border border-[#242429] flex items-start justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-[#565660] tabular-nums">{log.ts}</span>
                    <span className="font-bold text-[#F4F4F6]">{log.agent}</span>
                    <span className={`px-1.5 py-0.2 rounded border text-[10px] ${verdictBadgeStyle(log.verdict)}`}>
                      {log.verdict}
                    </span>
                  </div>
                  <p className="font-sans text-xs text-[#8E8E98]">{log.message}</p>
                </div>
                <span className="text-[10px] text-[#565660] shrink-0 tabular-nums">
                  {log.confidence}% CONF
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* RIGHT 5 COLS: MIRAJANE CONTINUOUS LEARNING & EPISODIC MEMORY */}
      <div className="lg:col-span-5 bg-[#09090B] border border-[#242429] rounded-md flex flex-col overflow-hidden">
        <div className="px-3 py-2 border-b border-[#242429] bg-[#111114] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Brain className="w-3.5 h-3.5 text-[#EAB308]" />
            <span className="font-semibold text-[#F4F4F6]">
              ONLINE LEARNING &amp; MEMORY (GEN-{learning?.generation ?? 7})
            </span>
          </div>
          <span className="text-[10px] text-[#22C55E] tabular-nums">
            STREAK {learning?.survival_streak_days ?? 14}D
          </span>
        </div>

        <div className="p-3 space-y-3 overflow-y-auto max-h-80">
          {/* KPI Strip */}
          <div className="grid grid-cols-4 gap-1.5 tabular-nums">
            <div className="p-2 rounded bg-[#111114] border border-[#242429]">
              <span className="text-[9px] text-[#565660] block">EPISODES</span>
              <span className="text-sm font-bold text-[#F4F4F6]">{learning?.total_episodes ?? 29}</span>
            </div>
            <div className="p-2 rounded bg-[#111114] border border-[#242429]">
              <span className="text-[9px] text-[#565660] block">WIN RATE</span>
              <span className="text-sm font-bold text-[#22C55E]">{learning?.win_rate_pct ?? 75.9}%</span>
            </div>
            <div className="p-2 rounded bg-[#111114] border border-[#242429]">
              <span className="text-[9px] text-[#565660] block">LEARNED P&amp;L</span>
              <span className="text-sm font-bold text-[#22C55E]">
                ₹{((learning?.cumulative_learned_pnl_inr ?? 68450) / 1000).toFixed(1)}k
              </span>
            </div>
            <div className="p-2 rounded bg-[#111114] border border-[#242429]">
              <span className="text-[9px] text-[#565660] block">KELLY / R:R</span>
              <span className="text-sm font-bold text-[#EAB308]">
                {learning?.hyperparameters?.kelly_fraction ?? 0.45} / {learning?.hyperparameters?.risk_reward_ratio ?? 2.4}
              </span>
            </div>
          </div>

          {/* Strategy Pattern Q-Weights */}
          <div className="space-y-1">
            <div className="text-[10px] text-[#8E8E98] flex items-center justify-between">
              <span className="flex items-center gap-1">
                <TrendingUp className="w-3 h-3 text-[#22C55E]" />
                <span>ADAPTIVE STRATEGY Q-WEIGHTS</span>
              </span>
              <span>IV CAP: {learning?.iv_veto_threshold ?? 16.8}%</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 tabular-nums">
              {patterns.map(([name, stats]) => (
                <div key={name} className="p-2 rounded bg-[#111114] border border-[#242429] text-[10px]">
                  <div className="font-semibold text-[#F4F4F6] truncate">{name}</div>
                  <div className="flex items-center justify-between mt-1 text-[#8E8E98]">
                    <span>
                      W:{stats.wins} / L:{stats.losses}
                    </span>
                    <span className="text-[#22C55E] font-bold">Q={stats.q_score.toFixed(2)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Operator Coaching Form */}
          <form onSubmit={handleTeach} className="space-y-1.5 pt-1 border-t border-[#242429]">
            <div className="flex items-center justify-between text-[10px] text-[#8E8E98]">
              <span className="flex items-center gap-1">
                <BookOpen className="w-3 h-3 text-[#EAB308]" />
                <span>COACH MIRAJANE ({activeSymbol})</span>
              </span>
              <select
                value={biasHint}
                onChange={(e) => setBiasHint(e.target.value as any)}
                className="bg-[#111114] border border-[#242429] rounded px-1.5 py-0.5 text-[10px] text-[#F4F4F6] focus:outline-none"
              >
                <option value="NEUTRAL">LOG RULE</option>
                <option value="CONSERVATIVE">TIGHTEN RISK</option>
                <option value="AGGRESSIVE">EXPAND TARGET</option>
              </select>
            </div>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={lessonInput}
                onChange={(e) => setLessonInput(e.target.value)}
                placeholder="e.g. Skip longs if India VIX > 16.5% at resistance"
                className="flex-1 bg-[#111114] border border-[#242429] focus:border-[#34343C] rounded px-2.5 py-1.5 text-[11px] text-[#F4F4F6] placeholder:text-[#565660] focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting || !lessonInput.trim()}
                className="px-3 py-1.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-[#F4F4F6] text-[11px] font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
              >
                <Send className="w-3 h-3" />
                <span>LEARN</span>
              </button>
            </div>
          </form>

          {/* Episodic Lessons Memory Bank */}
          <div className="space-y-1.5">
            <div className="text-[10px] text-[#8E8E98]">EPISODIC MEMORY LESSONS ({lessons.length})</div>
            {lessons.slice(0, 6).map((item) => (
              <div key={item.id} className="p-2 rounded bg-[#111114] border border-[#242429] space-y-0.5">
                <div className="flex items-center justify-between text-[10px] tabular-nums">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[#565660]">{item.ts}</span>
                    <span className="font-bold text-[#F4F4F6]">{item.symbol}</span>
                    <span
                      className={`px-1 rounded text-[9px] inline-flex items-center gap-0.5 ${
                        item.outcome === 'WIN'
                          ? 'bg-[#16A34A]/15 text-[#22C55E]'
                          : item.outcome === 'LOSS'
                          ? 'bg-[#DC2626]/15 text-[#EF4444]'
                          : 'bg-[#EAB308]/15 text-[#EAB308]'
                      }`}
                    >
                      {item.outcome === 'WIN' ? (
                        <Check className="w-2.5 h-2.5" />
                      ) : item.outcome === 'LOSS' ? (
                        <X className="w-2.5 h-2.5" />
                      ) : (
                        <Activity className="w-2.5 h-2.5" />
                      )}
                      <span>{item.outcome}</span>
                    </span>
                  </div>
                  {item.pnl_inr !== 0 && (
                    <span className={item.pnl_inr >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                      {item.pnl_inr >= 0 ? '+' : '-'}₹{Math.abs(item.pnl_inr).toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
                <p className="font-sans text-[11px] text-[#8E8E98] leading-snug">{item.lesson}</p>
                <div className="text-[9px] text-[#EAB308]">{item.adjustment}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
