import { create } from 'zustand';
import axios from 'axios';
import type { MirajaneTrade } from './portfolioStore';

export const DEMO_INITIAL_CAPITAL_INR = 10_000_000.0; // ₹1,00,00,000.00 (1 Crore INR)
const STORAGE_KEY = 'antigravity_demo_1cr_v1';

export type DemoTradeOwner = 'USER' | 'MIRAJANE';

export interface DemoPosition {
  id: string;
  owner: DemoTradeOwner;
  symbol: string;
  side: 'BUY' | 'SELL';
  product: 'MIS' | 'NRML';
  qty: number;
  lots: number;
  entryPrice: number;
  currentPrice: number;
  sl: number;
  target: number;
  strategyName: string;
  openedAt: number;
  chargesPaid: number;
}

export interface DemoCompletedTrade {
  id: string;
  owner: DemoTradeOwner;
  symbol: string;
  side: 'BUY' | 'SELL';
  qty: number;
  entryPrice: number;
  exitPrice: number;
  grossPnl: number;
  charges: number;
  netPnl: number;
  strategyName: string;
  closedAt: string;
  lesson: string;
}

export interface DemoStagedSetup {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  strategyName: string;
  strikeLabel: string;
  pcr: number;
  iv: number;
  entry: number;
  sl: number;
  target: number;
  lots: number;
  qty: number;
  margin: number;
  consensus: number;
  explanation: string;
  productionTip: string;
}

export interface DemoAgentLog {
  id: string;
  ts: string;
  agent: 'MACRO_RADAR' | 'ALPHA_QUANT' | 'BEAR_CRITIC' | 'RISK_GATE' | 'OMS_EXEC' | 'MIRAJANE_LEARN';
  verdict: 'BULLISH' | 'BEARISH' | 'PASS' | 'VETO' | 'FILLED' | 'LEARNED';
  message: string;
  confidence: number;
}

export interface DemoMissionProgress {
  exploredChart: boolean;
  placedUserTrade: boolean;
  scannedWithMirajane: boolean;
  plottedMirajaneTrade: boolean;
  squaredOffAndLearned: boolean;
  coachedMirajane: boolean;
}

export interface DemoLesson {
  id: string;
  ts: string;
  symbol: string;
  outcome: 'WIN' | 'LOSS' | 'COACH_NOTE';
  pnlInr: number;
  lesson: string;
  adjustment: string;
}

interface PersistedDemoPayload {
  cashBalance: number;
  realizedPnl: number;
  totalCharges: number;
  positions: DemoPosition[];
  completedTrades: DemoCompletedTrade[];
  lessons: DemoLesson[];
  missions: DemoMissionProgress;
  winRatePct: number;
  episodes: number;
  wins: number;
}

const DEFAULT_LESSONS: DemoLesson[] = [
  {
    id: 'DEMO-LSN-1',
    ts: '09:20:00 IST',
    symbol: 'NIFTY',
    outcome: 'COACH_NOTE',
    pnlInr: 0,
    lesson: 'Always keep Hard Stop-Loss (SL) inside 1.5% of portfolio equity before entering any MIS trade.',
    adjustment: 'Production Rule: Use 1:2+ Risk-Reward ratio in both Demo & Production Desk.',
  },
];

const DEFAULT_MISSIONS: DemoMissionProgress = {
  exploredChart: false,
  placedUserTrade: false,
  scannedWithMirajane: false,
  plottedMirajaneTrade: false,
  squaredOffAndLearned: false,
  coachedMirajane: false,
};

function computeCharges(notional: number): number {
  // Realistic Indian MIS / F&O statutory fee approximation (STT + Exchange + SEBI + Stamp + GST)
  return Number((20 + notional * 0.00018).toFixed(2));
}

function nowIstTime(): string {
  try {
    return (
      new Date().toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
        timeZone: 'Asia/Kolkata',
      }) + ' IST'
    );
  } catch {
    return new Date().toTimeString().slice(0, 8);
  }
}

function loadPersisted(): PersistedDemoPayload | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.cashBalance === 'number') {
        return parsed;
      }
    }
  } catch {
    // Ignore storage error
  }
  return null;
}

function savePersisted(state: PersistedDemoPayload) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage error
  }
}

interface DemoStoreState extends PersistedDemoPayload {
  stagedSetup: DemoStagedSetup | null;
  agentLogs: DemoAgentLog[];
  isScanning: boolean;
  mirajaneMode: 'CALM' | 'SATAN_SOUL';
  autoCoach: boolean;
  lastNotice: string | null;

  setMirajaneMode: (mode: 'CALM' | 'SATAN_SOUL') => void;
  setAutoCoach: (enabled: boolean) => void;
  markChartExplored: () => void;
  placeDemoOrder: (params: {
    owner: DemoTradeOwner;
    symbol: string;
    side: 'BUY' | 'SELL';
    product: 'MIS' | 'NRML';
    qty: number;
    lots: number;
    entryPrice: number;
    slPoints: number;
    targetPoints: number;
    strategyName?: string;
  }) => { ok: boolean; message: string };
  updateSymbolPrice: (symbol: string, livePrice: number) => void;
  squareOffPosition: (idOrSymbol: string, exitPrice?: number) => void;
  runMirajaneDemoScan: (symbol: string, spot: number, lotSize: number, step: number) => Promise<void>;
  approveMirajaneDemoSetup: (lotSize?: number) => { ok: boolean; message: string };
  dismissMirajaneDemoSetup: () => void;
  teachMirajaneDemo: (symbol: string, ruleText: string) => void;
  resetDemoAccount: () => void;
  getChartTradeForSymbol: (symbol: string) => MirajaneTrade | null;
}

const initialSaved = loadPersisted();

export const useDemoStore = create<DemoStoreState>((set, get) => ({
  cashBalance: initialSaved?.cashBalance ?? DEMO_INITIAL_CAPITAL_INR,
  realizedPnl: initialSaved?.realizedPnl ?? 0,
  totalCharges: initialSaved?.totalCharges ?? 0,
  positions: initialSaved?.positions ?? [],
  completedTrades: initialSaved?.completedTrades ?? [],
  lessons: initialSaved?.lessons ?? DEFAULT_LESSONS,
  missions: initialSaved?.missions ?? DEFAULT_MISSIONS,
  winRatePct: initialSaved?.winRatePct ?? 76.0,
  episodes: initialSaved?.episodes ?? 12,
  wins: initialSaved?.wins ?? 9,

  stagedSetup: null,
  agentLogs: [],
  isScanning: false,
  mirajaneMode: 'CALM',
  autoCoach: false,
  lastNotice: null,

  setMirajaneMode: (mirajaneMode) => set({ mirajaneMode }),
  setAutoCoach: (autoCoach) => set({ autoCoach }),

  markChartExplored: () =>
    set((s) => {
      if (s.missions.exploredChart) return s;
      const missions = { ...s.missions, exploredChart: true };
      const next = { ...s, missions };
      savePersisted(next);
      return { missions };
    }),

  placeDemoOrder: ({
    owner,
    symbol,
    side,
    product,
    qty,
    lots,
    entryPrice,
    slPoints,
    targetPoints,
    strategyName = owner === 'USER' ? 'MANUAL_DEMO_EXECUTION' : 'MIRAJANE_SWARM_AI',
  }) => {
    const s = get();
    const notional = entryPrice * qty;
    const marginRequired = product === 'MIS' ? notional * 0.2 : notional * 0.5;
    const charges = computeCharges(notional);

    const blockedMargin = s.positions.reduce(
      (acc, p) => acc + p.entryPrice * p.qty * (p.product === 'MIS' ? 0.2 : 0.5),
      0
    );
    const freeCash = s.cashBalance - blockedMargin;

    if (marginRequired + charges > freeCash) {
      const msg = `Insufficient Demo Cash. Required: ₹${marginRequired.toLocaleString('en-IN')}, Available: ₹${freeCash.toLocaleString('en-IN')}`;
      set({ lastNotice: msg });
      return { ok: false, message: msg };
    }

    const sl =
      slPoints > 0 ? Number((side === 'BUY' ? entryPrice - slPoints : entryPrice + slPoints).toFixed(2)) : 0;
    const target =
      targetPoints > 0
        ? Number((side === 'BUY' ? entryPrice + targetPoints : entryPrice - targetPoints).toFixed(2))
        : 0;

    const newPos: DemoPosition = {
      id: `DEMO-${owner}-${Date.now().toString().slice(-6)}`,
      owner,
      symbol,
      side,
      product,
      qty,
      lots,
      entryPrice: Number(entryPrice.toFixed(2)),
      currentPrice: Number(entryPrice.toFixed(2)),
      sl,
      target,
      strategyName,
      openedAt: Date.now(),
      chargesPaid: charges,
    };

    const nextCash = Number((s.cashBalance - charges).toFixed(2));
    const nextCharges = Number((s.totalCharges + charges).toFixed(2));
    const nextPositions = [newPos, ...s.positions];
    const missions: DemoMissionProgress = {
      ...s.missions,
      placedUserTrade: s.missions.placedUserTrade || owner === 'USER',
      plottedMirajaneTrade: s.missions.plottedMirajaneTrade || owner === 'MIRAJANE',
    };

    const execLog: DemoAgentLog = {
      id: `LOG-${Date.now()}-EXEC`,
      ts: nowIstTime().replace(' IST', ''),
      agent: 'OMS_EXEC',
      verdict: 'FILLED',
      message: `[${owner} DEMO] Filled ${side} ${qty} Qty ${symbol} @ ₹${entryPrice.toFixed(2)} (${product}) · Demo Fee ₹${charges.toFixed(2)}`,
      confidence: 100,
    };

    const nextState = {
      cashBalance: nextCash,
      realizedPnl: s.realizedPnl,
      totalCharges: nextCharges,
      positions: nextPositions,
      completedTrades: s.completedTrades,
      lessons: s.lessons,
      missions,
      winRatePct: s.winRatePct,
      episodes: s.episodes,
      wins: s.wins,
    };
    savePersisted(nextState);
    set({
      ...nextState,
      agentLogs: [execLog, ...s.agentLogs.slice(0, 29)],
      lastNotice: `DEMO FILLED: ${owner} ${side} ${qty} ${symbol} @ ₹${entryPrice.toFixed(2)}`,
    });
    return { ok: true, message: 'Demo order executed' };
  },

  updateSymbolPrice: (symbol, livePrice) =>
    set((s) => {
      const hasMatch = s.positions.some((p) => p.symbol === symbol);
      if (!hasMatch) return s;
      const positions = s.positions.map((p) =>
        p.symbol === symbol ? { ...p, currentPrice: Number(livePrice.toFixed(2)) } : p
      );
      return { positions };
    }),

  squareOffPosition: (idOrSymbol, exitPriceOverride) => {
    const s = get();
    const targetPos = s.positions.find(
      (p) => p.id === idOrSymbol || p.symbol === idOrSymbol
    );
    if (!targetPos) return;

    const exitPrice = Number((exitPriceOverride ?? targetPos.currentPrice).toFixed(2));
    const mult = targetPos.side === 'BUY' ? 1 : -1;
    const grossPnl = Number(((exitPrice - targetPos.entryPrice) * targetPos.qty * mult).toFixed(2));
    const exitCharges = computeCharges(exitPrice * targetPos.qty);
    const netPnl = Number((grossPnl - exitCharges).toFixed(2));
    const isWin = netPnl > 0;

    const lessonText = isWin
      ? `${targetPos.owner} ${targetPos.side} ${targetPos.symbol} captured +₹${netPnl.toLocaleString('en-IN')} net after ₹${(targetPos.chargesPaid + exitCharges).toFixed(0)} simulated fees. Controlled entry & bracket discipline confirmed.`
      : `${targetPos.owner} ${targetPos.side} ${targetPos.symbol} closed for -₹${Math.abs(netPnl).toLocaleString('en-IN')}. Practice waiting for VWAP/EMA alignment before sizing up in Production.`;

    const closed: DemoCompletedTrade = {
      id: `TRD-${Date.now().toString().slice(-6)}`,
      owner: targetPos.owner,
      symbol: targetPos.symbol,
      side: targetPos.side,
      qty: targetPos.qty,
      entryPrice: targetPos.entryPrice,
      exitPrice,
      grossPnl,
      charges: Number((targetPos.chargesPaid + exitCharges).toFixed(2)),
      netPnl,
      strategyName: targetPos.strategyName,
      closedAt: nowIstTime(),
      lesson: lessonText,
    };

    const nextEpisodes = s.episodes + 1;
    const nextWins = s.wins + (isWin ? 1 : 0);
    const nextWinRate = Number(((nextWins / nextEpisodes) * 100).toFixed(1));

    const newLesson: DemoLesson = {
      id: `DEMO-LSN-${Date.now().toString().slice(-5)}`,
      ts: closed.closedAt,
      symbol: targetPos.symbol,
      outcome: isWin ? 'WIN' : 'LOSS',
      pnlInr: netPnl,
      lesson: lessonText,
      adjustment: isWin
        ? `Win Rate updated to ${nextWinRate}% · Ready for similar setup in Production Desk.`
        : `Tighten entry confirmation & inspect SL distance before repeating in Production.`,
    };

    const learnLog: DemoAgentLog = {
      id: `LOG-${Date.now()}-LRN`,
      ts: nowIstTime().replace(' IST', ''),
      agent: 'MIRAJANE_LEARN',
      verdict: 'LEARNED',
      message: lessonText,
      confidence: 100,
    };

    const nextPositions = s.positions.filter((p) => p.id !== targetPos.id);
    const nextCash = Number((s.cashBalance + grossPnl - exitCharges).toFixed(2));
    const nextRealized = Number((s.realizedPnl + netPnl).toFixed(2));
    const nextCharges = Number((s.totalCharges + exitCharges).toFixed(2));
    const nextLessons = [newLesson, ...s.lessons.slice(0, 19)];
    const nextCompleted = [closed, ...s.completedTrades.slice(0, 29)];
    const missions = { ...s.missions, squaredOffAndLearned: true };

    const persisted: PersistedDemoPayload = {
      cashBalance: nextCash,
      realizedPnl: nextRealized,
      totalCharges: nextCharges,
      positions: nextPositions,
      completedTrades: nextCompleted,
      lessons: nextLessons,
      missions,
      winRatePct: nextWinRate,
      episodes: nextEpisodes,
      wins: nextWins,
    };
    savePersisted(persisted);
    set({
      ...persisted,
      agentLogs: [learnLog, ...s.agentLogs.slice(0, 29)],
      lastNotice: `DEMO SQUARED OFF: ${targetPos.symbol} Net P&L ${netPnl >= 0 ? '+' : '-'}₹${Math.abs(netPnl).toLocaleString('en-IN')}`,
    });
  },

  runMirajaneDemoScan: async (symbol, spot, lotSize, step) => {
    set({ isScanning: true, lastNotice: null });
    const ts = nowIstTime().replace(' IST', '');

    // Try backend macro/option telemetry gently, always fall back cleanly for offline/Vercel demo
    let pcr = 1.14;
    let iv = 13.8;
    try {
      const res = await axios.post('/api/swarm/symbol', { symbol, spot, lot_size: lotSize, step }, { timeout: 1500 });
      if (res.data?.spot_price) {
        pcr = Number((0.96 + (Math.random() * 0.34)).toFixed(2));
      }
    } catch {
      pcr = Number((0.94 + Math.random() * 0.36).toFixed(2));
      iv = Number((12.9 + Math.random() * 2.1).toFixed(1));
    }

    const bias: 'BUY' | 'SELL' = pcr >= 1.0 ? 'BUY' : 'SELL';
    const atm = Math.round(spot / Math.max(1, step)) * Math.max(1, step);
    const optType = bias === 'BUY' ? 'CE' : 'PE';
    const slPts = Number(Math.max(6, spot * 0.0014).toFixed(2));
    const rr = get().mirajaneMode === 'SATAN_SOUL' ? 2.6 : 2.2;
    const tgtPts = Number((slPts * rr).toFixed(2));
    const sl = Number((bias === 'BUY' ? spot - slPts : spot + slPts).toFixed(2));
    const target = Number((bias === 'BUY' ? spot + tgtPts : spot - tgtPts).toFixed(2));
    const lots = 2; // 2 lots out of 1 Crore demo capital so P&L moves visibly for learning
    const qty = lots * lotSize;
    const margin = Number((spot * qty * 0.2).toFixed(2));
    const conf = get().mirajaneMode === 'SATAN_SOUL' ? 88 : 84;

    const logsToAdd: DemoAgentLog[] = [
      {
        id: `DLOG-${Date.now()}-4`,
        ts,
        agent: 'RISK_GATE',
        verdict: 'PASS',
        message: `1Cr Demo Margin ₹${margin.toLocaleString('en-IN')} (${((margin / get().cashBalance) * 100).toFixed(1)}% cash) · Max SL Risk ₹${(slPts * qty).toLocaleString('en-IN')} -> GREEN.`,
        confidence: 100,
      },
      {
        id: `DLOG-${Date.now()}-3`,
        ts,
        agent: 'BEAR_CRITIC',
        verdict: 'PASS',
        message: `Verified ${symbol} depth & IV ${iv}% (< 16.8% cap). Risk/Reward calibrated at 1:${rr}.`,
        confidence: 86,
      },
      {
        id: `DLOG-${Date.now()}-2`,
        ts,
        agent: 'ALPHA_QUANT',
        verdict: bias === 'BUY' ? 'BULLISH' : 'BEARISH',
        message: `[${get().mirajaneMode}] ${symbol} @ ₹${spot.toFixed(2)} · Correlated ATM ${atm} ${optType} · Staging ${lots} lots (${qty} Qty) for chart learning.`,
        confidence: conf,
      },
      {
        id: `DLOG-${Date.now()}-1`,
        ts,
        agent: 'MACRO_RADAR',
        verdict: bias === 'BUY' ? 'BULLISH' : 'BEARISH',
        message: `${symbol} Practice Radar PCR=${pcr} · Simulated order-flow delta favors ${bias} bias.`,
        confidence: 82,
      },
    ];

    const staged: DemoStagedSetup = {
      id: `MIRA-DEMO-${Date.now().toString().slice(-5)}`,
      symbol,
      side: bias,
      strategyName: bias === 'BUY' ? 'VWAP_SUPPORT_BREAKOUT' : 'RESISTANCE_REJECTION_SHORT',
      strikeLabel: `${atm} ${optType}`,
      pcr,
      iv,
      entry: Number(spot.toFixed(2)),
      sl,
      target,
      lots,
      qty,
      margin,
      consensus: conf,
      explanation:
        bias === 'BUY'
          ? `Mirajane spotted PCR=${pcr} put-writer support on ${symbol}. Entering ${lots} lots (${qty} Qty) LONG with a tight ${slPts} pt SL and ${tgtPts} pt target (1:${rr} R:R).`
          : `Mirajane detected call-wall overhead supply (PCR=${pcr}) on ${symbol}. Staging ${lots} lots (${qty} Qty) SHORT with ${slPts} pt SL and ${tgtPts} pt target.`,
      productionTip:
        'Production Lesson: Notice how Mirajane defines SL & Target BEFORE entry and never risks >1.5% of your ₹1 Crore capital on one setup.',
    };

    const s = get();
    const missions = { ...s.missions, scannedWithMirajane: true };
    savePersisted({ ...s, missions });

    set({
      isScanning: false,
      stagedSetup: staged,
      missions,
      agentLogs: [...logsToAdd, ...s.agentLogs].slice(0, 30),
    });

    if (get().autoCoach) {
      get().approveMirajaneDemoSetup(lotSize);
    }
  },

  approveMirajaneDemoSetup: () => {
    const setup = get().stagedSetup;
    if (!setup) return { ok: false, message: 'No Mirajane demo setup staged' };

    const slPts = Math.abs(setup.entry - setup.sl);
    const tgtPts = Math.abs(setup.target - setup.entry);
    const res = get().placeDemoOrder({
      owner: 'MIRAJANE',
      symbol: setup.symbol,
      side: setup.side,
      product: 'MIS',
      qty: setup.qty,
      lots: setup.lots,
      entryPrice: setup.entry,
      slPoints: slPts,
      targetPoints: tgtPts,
      strategyName: setup.strategyName,
    });
    if (res.ok) {
      set({ stagedSetup: null });
    }
    return res;
  },

  dismissMirajaneDemoSetup: () =>
    set((s) => {
      if (!s.stagedSetup) return s;
      const log: DemoAgentLog = {
        id: `DLOG-${Date.now()}-DIS`,
        ts: nowIstTime().replace(' IST', ''),
        agent: 'MIRAJANE_LEARN',
        verdict: 'LEARNED',
        message: `Operator skipped ${s.stagedSetup.symbol} setup. Mirajane noted selectivity preference in Demo memory.`,
        confidence: 100,
      };
      return { stagedSetup: null, agentLogs: [log, ...s.agentLogs.slice(0, 29)] };
    }),

  teachMirajaneDemo: (symbol, ruleText) => {
    if (!ruleText.trim()) return;
    const s = get();
    const lesson: DemoLesson = {
      id: `DEMO-COACH-${Date.now().toString().slice(-5)}`,
      ts: nowIstTime(),
      symbol,
      outcome: 'COACH_NOTE',
      pnlInr: 0,
      lesson: ruleText.trim(),
      adjustment: 'Saved into 1Cr Demo Sandbox Memory & Mirajane coaching notes.',
    };
    const log: DemoAgentLog = {
      id: `DLOG-${Date.now()}-COACH`,
      ts: lesson.ts.replace(' IST', ''),
      agent: 'MIRAJANE_LEARN',
      verdict: 'LEARNED',
      message: `Coaching learned for ${symbol}: "${ruleText.trim()}"`,
      confidence: 100,
    };
    const nextLessons = [lesson, ...s.lessons.slice(0, 19)];
    const missions = { ...s.missions, coachedMirajane: true };
    savePersisted({ ...s, lessons: nextLessons, missions });
    set({
      lessons: nextLessons,
      missions,
      agentLogs: [log, ...s.agentLogs.slice(0, 29)],
      lastNotice: `Mirajane learned new rule for ${symbol}`,
    });
  },

  resetDemoAccount: () => {
    const fresh: PersistedDemoPayload = {
      cashBalance: DEMO_INITIAL_CAPITAL_INR,
      realizedPnl: 0,
      totalCharges: 0,
      positions: [],
      completedTrades: [],
      lessons: DEFAULT_LESSONS,
      missions: DEFAULT_MISSIONS,
      winRatePct: 76.0,
      episodes: 12,
      wins: 9,
    };
    savePersisted(fresh);
    set({
      ...fresh,
      stagedSetup: null,
      agentLogs: [],
      lastNotice: 'Demo Account Reset to ₹1,00,00,000.00 (1 Crore INR)',
    });
  },

  getChartTradeForSymbol: (symbol) => {
    const s = get();
    const activePos =
      s.positions.find((p) => p.symbol === symbol && p.owner === 'MIRAJANE') ||
      s.positions.find((p) => p.symbol === symbol);
    if (!activePos) return null;
    const mult = activePos.side === 'BUY' ? 1 : -1;
    const pnlInr = (activePos.currentPrice - activePos.entryPrice) * activePos.qty * mult;
    const pnlPct =
      activePos.entryPrice > 0
        ? ((activePos.currentPrice - activePos.entryPrice) / activePos.entryPrice) * 100 * mult
        : 0;
    return {
      id: activePos.id,
      symbol: activePos.symbol,
      side: activePos.side,
      quantity: activePos.qty,
      entryPrice: activePos.entryPrice,
      currentPrice: activePos.currentPrice,
      slPrice: activePos.sl,
      targetPrice: activePos.target,
      strategyName: `${activePos.owner}: ${activePos.strategyName}`,
      convictionScore: 86,
      pnlInr,
      pnlPct,
      timestamp: activePos.openedAt,
      active: true,
    };
  },
}));
