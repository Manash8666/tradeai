import { create } from 'zustand';
import axios from 'axios';
import { usePortfolioStore } from './portfolioStore';

export type ExecutionMode = 'HITL_APPROVAL' | 'FULL_AUTONOMOUS';
export type MirajanePersonaMode = 'CALM' | 'SATAN_SOUL';

export interface SwarmAgentLog {
  id: string;
  ts: string;
  agent: 'MACRO_RADAR' | 'ALPHA_QUANT' | 'BEAR_CRITIC' | 'RISK_GATE' | 'OMS_EXEC' | 'MIRAJANE_LEARN';
  verdict: 'BULLISH' | 'BEARISH' | 'PASS' | 'VETO' | 'FILLED' | 'LEARNED';
  message: string;
  confidence: number;
}

export interface StagedSwarmSetup {
  id: string;
  symbol: string;
  side: 'BUY' | 'SELL';
  strategyName: string;
  strike: string;
  fyers_symbol: string;
  option_ltp: number;
  pcr: number;
  entry: number;
  sl: number;
  target: number;
  sl_points: number;
  target_points: number;
  lots: number;
  qty: number;
  margin: number;
  rationale: string;
  consensus: number;
  mirajane_mode: string;
  learned_edge_boost: number;
}

export interface SwarmActiveOrder {
  id: string;
  symbol: string;
  strike?: string;
  fyers_symbol?: string;
  side: 'BUY' | 'SELL';
  qty: number;
  lots: number;
  price: number;
  current_price: number;
  sl: number;
  target: number;
  strategyName: string;
  consensus: number;
  pnl: number;
  pnlPct: number;
  time: string;
  broker: string;
  timestamp_ms: number;
}

export interface OptionChainRow {
  strike: number;
  option_type: 'CE' | 'PE';
  symbol: string;
  ltp: number;
  oi: number;
  oich: number;
  iv: number;
  source?: string;
}

export interface LearnedLesson {
  id: string;
  ts: string;
  symbol: string;
  strategy: string;
  outcome: 'WIN' | 'LOSS' | 'COACH_NOTE' | string;
  pnl_inr: number;
  lesson: string;
  adjustment: string;
  confidence_delta: number;
}

export interface PatternWeight {
  wins: number;
  losses: number;
  q_score: number;
  avg_pnl: number;
}

export interface MirajaneLearningState {
  generation: number;
  version: string;
  total_episodes: number;
  wins: number;
  losses: number;
  win_rate_pct: number;
  cumulative_learned_pnl_inr: number;
  survival_streak_days: number;
  iv_veto_threshold: number;
  min_consensus: number;
  pattern_weights: Record<string, PatternWeight>;
  lessons: LearnedLesson[];
  hyperparameters: {
    kelly_fraction?: number;
    risk_reward_ratio?: number;
    atr_stop_loss_multiple?: number;
  };
}

interface SwarmStoreState {
  wsConnected: boolean;
  isRunning: boolean;
  isScanning: boolean;
  isExecuting: boolean;
  mode: ExecutionMode;
  mirajaneMode: MirajanePersonaMode;
  activeSymbol: string;
  spotPrice: number;
  pcr: number;
  logs: SwarmAgentLog[];
  stagedSetup: StagedSwarmSetup | null;
  orders: SwarmActiveOrder[];
  optionChain: OptionChainRow[];
  learning: MirajaneLearningState | null;
  lastError: string | null;

  connect: () => void;
  disconnect: () => void;
  syncSymbol: (symbol: string, spot: number, lotSize?: number, step?: number) => Promise<void>;
  setMode: (mode: ExecutionMode) => Promise<void>;
  switchPersona: (mode: MirajanePersonaMode) => Promise<void>;
  toggleRunning: () => Promise<void>;
  triggerScanNow: () => Promise<void>;
  approveSetup: () => Promise<SwarmActiveOrder | null>;
  dismissSetup: () => Promise<void>;
  closeOrderAndLearn: (orderIdOrSymbol: string, exitPrice?: number) => Promise<void>;
  submitCoachingNote: (symbol: string, lesson: string, biasHint: 'NEUTRAL' | 'CONSERVATIVE' | 'AGGRESSIVE') => Promise<void>;
}

let wsInstance: WebSocket | null = null;
let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
let disconnectTimer: ReturnType<typeof setTimeout> | null = null;
let refCount = 0;

function dedupeLogs(logs: SwarmAgentLog[]): SwarmAgentLog[] {
  const seen = new Set<string>();
  const out: SwarmAgentLog[] = [];
  for (const log of logs) {
    if (log && log.id && !seen.has(log.id)) {
      seen.add(log.id);
      out.push(log);
    }
  }
  return out.slice(0, 40);
}

function syncOrdersToPortfolioStore(orders: SwarmActiveOrder[]) {
  const portfolio = usePortfolioStore.getState();
  for (const ord of orders) {
    portfolio.addMirajaneTrade({
      id: ord.id,
      symbol: ord.symbol,
      side: ord.side,
      quantity: ord.qty,
      entryPrice: ord.price,
      currentPrice: ord.current_price,
      slPrice: ord.sl,
      targetPrice: ord.target,
      strategyName: ord.strategyName,
      convictionScore: ord.consensus,
      pnlInr: ord.pnl,
      pnlPct: ord.pnlPct,
      timestamp: ord.timestamp_ms || Date.now(),
      active: true,
    });
  }
}

export const useSwarmStore = create<SwarmStoreState>((set, get) => ({
  wsConnected: false,
  isRunning: true,
  isScanning: false,
  isExecuting: false,
  mode: 'HITL_APPROVAL',
  mirajaneMode: 'CALM',
  activeSymbol: 'NIFTY',
  spotPrice: 24801.35,
  pcr: 1.08,
  logs: [],
  stagedSetup: null,
  orders: [],
  optionChain: [],
  learning: null,
  lastError: null,

  connect: () => {
    refCount += 1;
    if (disconnectTimer) {
      clearTimeout(disconnectTimer);
      disconnectTimer = null;
    }
    if (wsInstance && (wsInstance.readyState === WebSocket.OPEN || wsInstance.readyState === WebSocket.CONNECTING)) {
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${proto}://${window.location.host}/ws/swarm`;

    const openSocket = () => {
      if (refCount <= 0) return;
      if (wsInstance && (wsInstance.readyState === WebSocket.OPEN || wsInstance.readyState === WebSocket.CONNECTING)) {
        return;
      }
      try {
        const ws = new WebSocket(wsUrl);
        wsInstance = ws;

        ws.onopen = () => {
          if (wsInstance !== ws) {
            ws.close();
            return;
          }
          set({ wsConnected: true, lastError: null });
          const { activeSymbol, spotPrice } = get();
          ws.send(JSON.stringify({ type: 'SET_SYMBOL', symbol: activeSymbol, spot: spotPrice }));
        };

        ws.onclose = () => {
          if (wsInstance !== ws) return;
          set({ wsConnected: false });
          wsInstance = null;
          if (refCount > 0) {
            reconnectTimer = setTimeout(openSocket, 2500);
          }
        };

        ws.onerror = () => {
          if (wsInstance === ws) {
            set({ wsConnected: false });
          }
        };

        ws.onmessage = (evt) => {
          if (wsInstance !== ws) return;
          try {
            const msg = JSON.parse(evt.data);
            const { type, payload } = msg;
            switch (type) {
              case 'INIT_STATE':
                set((s) => ({
                  isRunning: payload.is_running,
                  mode: payload.mode,
                  mirajaneMode: payload.mirajane_mode || 'CALM',
                  activeSymbol: payload.active_symbol || 'NIFTY',
                  spotPrice: payload.spot_price || 24801.35,
                  pcr: payload.pcr || 1.08,
                  logs: dedupeLogs([...(payload.logs || []), ...s.logs]),
                  stagedSetup: payload.staged_setup || null,
                  orders: payload.orders || [],
                  optionChain: payload.option_chain || [],
                  learning: payload.learning || null,
                }));
                if (Array.isArray(payload.orders) && payload.orders.length > 0) {
                  syncOrdersToPortfolioStore(payload.orders);
                }
                break;
              case 'TICK':
                set({
                  spotPrice: payload.spot_price ?? get().spotPrice,
                  orders: payload.orders ?? get().orders,
                });
                if (Array.isArray(payload.orders)) {
                  const activeMap = new Set(payload.orders.map((o: SwarmActiveOrder) => o.id));
                  const prevOrders = get().orders;
                  for (const prev of prevOrders) {
                    if (!activeMap.has(prev.id)) {
                      usePortfolioStore.getState().closeMirajaneTrade(prev.id);
                    }
                  }
                  for (const o of payload.orders as SwarmActiveOrder[]) {
                    usePortfolioStore.getState().updateTradePrice(o.symbol, o.current_price);
                  }
                }
                break;
              case 'AGENT_LOG':
                set((s) => ({ logs: dedupeLogs([payload, ...s.logs]) }));
                break;
              case 'STAGED_SETUP':
                set({ stagedSetup: payload.setup || null });
                break;
              case 'ORDERS_UPDATE': {
                const nextOrders: SwarmActiveOrder[] = payload.orders || [];
                const nextIds = new Set(nextOrders.map((o) => o.id));
                for (const prev of get().orders) {
                  if (!nextIds.has(prev.id)) {
                    usePortfolioStore.getState().closeMirajaneTrade(prev.id);
                  }
                }
                syncOrdersToPortfolioStore(nextOrders);
                set({ orders: nextOrders });
                break;
              }
              case 'OPTION_CHAIN':
                set({ optionChain: payload.chain || [] });
                break;
              case 'MODE_UPDATE':
                set({ mode: payload.mode });
                break;
              case 'ENGINE_STATUS':
                set({ isRunning: payload.is_running });
                break;
              case 'LEARNING_UPDATE':
                set({ learning: payload });
                break;
            }
          } catch {
            // Ignore malformed JSON frames
          }
        };
      } catch {
        set({ wsConnected: false });
      }
    };

    openSocket();

    // REST hydration fallback in parallel
    axios
      .get('/api/swarm/state')
      .then((res) => {
        const d = res.data;
        if (d) {
          set((s) => ({
            isRunning: d.is_running ?? s.isRunning,
            mode: d.mode ?? s.mode,
            mirajaneMode: d.mirajane_mode ?? s.mirajaneMode,
            pcr: d.pcr ?? s.pcr,
            logs: d.logs?.length ? dedupeLogs([...s.logs, ...d.logs]) : s.logs,
            stagedSetup: d.staged_setup ?? s.stagedSetup,
            orders: d.orders ?? s.orders,
            optionChain: d.option_chain?.length ? d.option_chain : s.optionChain,
            learning: d.learning ?? s.learning,
          }));
        }
      })
      .catch(() => {});
  },

  disconnect: () => {
    refCount = Math.max(0, refCount - 1);
    if (refCount === 0) {
      if (disconnectTimer) clearTimeout(disconnectTimer);
      disconnectTimer = setTimeout(() => {
        if (refCount > 0) return;
        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
          reconnectTimer = null;
        }
        if (wsInstance) {
          const closing = wsInstance;
          wsInstance = null;
          closing.close();
        }
        set({ wsConnected: false });
      }, 150);
    }
  },

  syncSymbol: async (symbol, spot, lotSize, step) => {
    set({ activeSymbol: symbol, spotPrice: spot });
    if (wsInstance && wsInstance.readyState === WebSocket.OPEN) {
      wsInstance.send(JSON.stringify({ type: 'SET_SYMBOL', symbol, spot, lot_size: lotSize, step }));
    }
    try {
      await axios.post('/api/swarm/symbol', { symbol, spot, lot_size: lotSize, step });
    } catch {
      // Non-fatal during offline mode
    }
  },

  setMode: async (mode) => {
    set({ mode });
    try {
      await axios.post('/api/swarm/mode', { mode });
    } catch {
      // Non-fatal
    }
  },

  switchPersona: async (mirajaneMode) => {
    set({ mirajaneMode });
    try {
      await axios.post('/api/mirajane/mode', { mode: mirajaneMode });
    } catch {
      // Non-fatal
    }
  },

  toggleRunning: async () => {
    const next = !get().isRunning;
    set({ isRunning: next });
    try {
      await axios.post('/api/swarm/toggle', { is_running: next });
    } catch {
      // Non-fatal
    }
  },

  triggerScanNow: async () => {
    set({ isScanning: true, lastError: null });
    try {
      const res = await axios.post('/api/swarm/cycle');
      if (res.data?.staged_setup) {
        set({ stagedSetup: res.data.staged_setup });
      }
    } catch (err: any) {
      set({ lastError: err?.response?.data?.detail || 'Scan cycle unavailable' });
    } finally {
      set({ isScanning: false });
    }
  },

  approveSetup: async () => {
    set({ isExecuting: true, lastError: null });
    try {
      const res = await axios.post('/api/swarm/approve');
      const order: SwarmActiveOrder | undefined = res.data?.order;
      if (order) {
        syncOrdersToPortfolioStore([order]);
        set((s) => ({
          stagedSetup: null,
          orders: [order, ...s.orders.filter((o) => o.symbol !== order.symbol)],
        }));
        return order;
      }
      return null;
    } catch (err: any) {
      set({ lastError: err?.response?.data?.detail || 'Execution rejected by Risk Gate' });
      return null;
    } finally {
      set({ isExecuting: false });
    }
  },

  dismissSetup: async () => {
    set({ stagedSetup: null });
    try {
      await axios.post('/api/swarm/dismiss');
    } catch {
      // Non-fatal
    }
  },

  closeOrderAndLearn: async (orderIdOrSymbol, exitPrice) => {
    set({ lastError: null });
    usePortfolioStore.getState().closeMirajaneTrade(orderIdOrSymbol);
    try {
      const res = await axios.post(`/api/swarm/close/${encodeURIComponent(orderIdOrSymbol)}`, {
        exit_price: exitPrice,
        reason: 'LIVE_CHART_SQUARE_OFF',
      });
      if (res.data?.learning) {
        set({ learning: res.data.learning });
      }
      set((s) => ({
        orders: s.orders.filter(
          (o) => o.id !== orderIdOrSymbol && o.symbol.toUpperCase() !== orderIdOrSymbol.toUpperCase()
        ),
      }));
    } catch {
      // Local fallback already closed chart marker
    }
  },

  submitCoachingNote: async (symbol, lesson, biasHint) => {
    if (!lesson.trim()) return;
    try {
      const res = await axios.post('/api/swarm/learning/feedback', {
        symbol,
        lesson,
        bias_hint: biasHint,
      });
      if (res.data?.learning) {
        set({ learning: res.data.learning });
      }
    } catch (err: any) {
      set({ lastError: err?.response?.data?.detail || 'Could not save coaching feedback' });
    }
  },
}));
