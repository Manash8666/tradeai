import React, { useState, useEffect, useMemo } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  Bot,
  Brain,
  Check,
  CheckCircle2,
  Cpu,
  Flame,
  GraduationCap,
  Minus,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Shield,
  ShieldCheck,
  Terminal,
  TrendingUp,
} from 'lucide-react';
import axios from 'axios';
import { TradingViewChart, type ChartCandle } from '../components/TradingViewChart';
import {
  DEMO_INITIAL_CAPITAL_INR,
  useDemoStore,
  type DemoAgentLog,
} from '../store/demoStore';

interface DemoAsset {
  symbol: string;
  code: string;
  spot: number;
  changePct: number;
  lotSize: number;
  step: number;
}

const DEMO_ASSETS: DemoAsset[] = [
  { symbol: 'NIFTY 50', code: 'NIFTY', spot: 24801.35, changePct: 1.08, lotSize: 75, step: 50 },
  { symbol: 'BANK NIFTY', code: 'BANKNIFTY', spot: 58524.05, changePct: 1.30, lotSize: 15, step: 100 },
  { symbol: 'FINNIFTY', code: 'FINNIFTY', spot: 26961.00, changePct: 1.36, lotSize: 25, step: 50 },
  { symbol: 'RELIANCE', code: 'RELIANCE', spot: 2985.40, changePct: 0.84, lotSize: 250, step: 20 },
  { symbol: 'TCS', code: 'TCS', spot: 4125.75, changePct: 0.93, lotSize: 175, step: 20 },
  { symbol: 'HDFC BANK', code: 'HDFCBANK', spot: 1745.20, changePct: 0.72, lotSize: 550, step: 10 },
];

function generateSyntheticCandles(baseSpot: number, count = 60): ChartCandle[] {
  const nowSec = Math.floor(Date.now() / 1000);
  const candles: ChartCandle[] = [];
  let px = baseSpot * 0.996;
  for (let i = count; i > 0; i--) {
    const t = nowSec - i * 300;
    const drift = (Math.random() - 0.48) * (baseSpot * 0.0012);
    const open = Number(px.toFixed(2));
    const close = Number((open + drift).toFixed(2));
    const high = Number((Math.max(open, close) + Math.random() * baseSpot * 0.0006).toFixed(2));
    const low = Number((Math.min(open, close) - Math.random() * baseSpot * 0.0006).toFixed(2));
    candles.push({
      time: t,
      open,
      high,
      low,
      close,
      volume: Math.floor(12000 + Math.random() * 48000),
    });
    px = close;
  }
  return candles;
}

function logBadgeStyle(verdict: DemoAgentLog['verdict']) {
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

interface DemoPortalPageProps {
  onGraduateToProduction?: () => void;
}

export function DemoPortalPage({ onGraduateToProduction }: DemoPortalPageProps) {
  const {
    cashBalance,
    realizedPnl,
    totalCharges,
    positions,
    completedTrades,
    lessons,
    missions,
    winRatePct,
    episodes,
    stagedSetup,
    agentLogs,
    isScanning,
    mirajaneMode,
    autoCoach,
    lastNotice,
    setMirajaneMode,
    setAutoCoach,
    markChartExplored,
    placeDemoOrder,
    updateSymbolPrice,
    squareOffPosition,
    runMirajaneDemoScan,
    approveMirajaneDemoSetup,
    dismissMirajaneDemoSetup,
    teachMirajaneDemo,
    resetDemoAccount,
  } = useDemoStore();

  const [selectedAsset, setSelectedAsset] = useState<DemoAsset>(DEMO_ASSETS[0]);
  const [timeframe, setTimeframe] = useState<string>('15m');
  const [candles, setCandles] = useState<ChartCandle[]>(() =>
    generateSyntheticCandles(DEMO_ASSETS[0].spot)
  );
  const [deskTab, setDeskTab] = useState<'MIRAJANE' | 'USER'>('MIRAJANE');
  const [bottomTab, setBottomTab] = useState<'positions' | 'history' | 'academy'>('positions');

  // User Demo Ticket State
  const [orderSide, setOrderSide] = useState<'BUY' | 'SELL'>('BUY');
  const [productType, setProductType] = useState<'MIS' | 'NRML'>('MIS');
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT'>('MARKET');
  const [lotCount, setLotCount] = useState<number>(2);
  const [slPoints, setSlPoints] = useState<number>(30);
  const [targetPoints, setTargetPoints] = useState<number>(60);
  const [coachText, setCoachText] = useState<string>('');

  // Load candles for selected Demo symbol (backend live candles + clean fallback)
  useEffect(() => {
    let active = true;
    const loadCandles = async () => {
      try {
        const res = await axios.get(
          `/api/mirajane/market/candles?symbol=${selectedAsset.code}&horizon=${timeframe}`,
          { timeout: 2500 }
        );
        const list = res.data?.candles;
        if (active && Array.isArray(list) && list.length > 5) {
          setCandles(list);
          return;
        }
      } catch {
        // Offline / Vercel static mode fallback
      }
      if (active) {
        setCandles(generateSyntheticCandles(selectedAsset.spot));
      }
    };
    loadCandles();
    return () => {
      active = false;
    };
  }, [selectedAsset.code, selectedAsset.spot, timeframe]);

  // Live micro-tick simulation for Demo Chart
  useEffect(() => {
    const timer = setInterval(() => {
      setCandles((prev) => {
        if (!prev.length) return prev;
        const last = prev[prev.length - 1];
        const delta = (Math.random() - 0.49) * Math.max(0.4, selectedAsset.spot * 0.00025);
        const nextClose = Number((last.close + delta).toFixed(2));
        const updated: ChartCandle = {
          ...last,
          high: Math.max(last.high, nextClose),
          low: Math.min(last.low, nextClose),
          close: nextClose,
          volume: last.volume + Math.floor(Math.random() * 350),
        };
        return [...prev.slice(0, -1), updated];
      });
    }, 1500);
    return () => clearInterval(timer);
  }, [selectedAsset.spot]);

  const liveSpot = candles.length > 0 ? candles[candles.length - 1].close : selectedAsset.spot;

  // Sync live spot ticks into open Demo positions cleanly outside setState updater
  useEffect(() => {
    updateSymbolPrice(selectedAsset.code, liveSpot);
  }, [selectedAsset.code, liveSpot, updateSymbolPrice]);

  // Derived Demo Portfolio Metrics (₹1,00,00,000 base)
  const unrealizedPnl = useMemo(() => {
    return positions.reduce((sum, p) => {
      const mult = p.side === 'BUY' ? 1 : -1;
      return sum + (p.currentPrice - p.entryPrice) * p.qty * mult;
    }, 0);
  }, [positions]);

  const demoEquity = cashBalance + unrealizedPnl;
  const totalQty = lotCount * selectedAsset.lotSize;
  const estMargin = liveSpot * totalQty * (productType === 'MIS' ? 0.2 : 0.5);
  const maxGapDrawdown = liveSpot * totalQty * 0.02;

  const activeChartMirajaneTrade = useMemo(() => {
    const pos =
      positions.find((p) => p.symbol === selectedAsset.code && p.owner === 'MIRAJANE') ||
      positions.find((p) => p.symbol === selectedAsset.code);
    if (!pos) return null;
    const mult = pos.side === 'BUY' ? 1 : -1;
    const pnlInr = (liveSpot - pos.entryPrice) * pos.qty * mult;
    const pnlPct = pos.entryPrice > 0 ? ((liveSpot - pos.entryPrice) / pos.entryPrice) * 100 * mult : 0;
    return {
      id: pos.id,
      symbol: pos.symbol,
      side: pos.side,
      quantity: pos.qty,
      entryPrice: pos.entryPrice,
      currentPrice: liveSpot,
      slPrice: pos.sl,
      targetPrice: pos.target,
      strategyName: `${pos.owner}: ${pos.strategyName}`,
      convictionScore: 86,
      pnlInr,
      pnlPct,
      timestamp: pos.openedAt,
      active: true,
    };
  }, [positions, selectedAsset.code, liveSpot]);

  const missionList = [
    { key: 'exploredChart', label: 'Switch Chart Timeframe', done: missions.exploredChart },
    { key: 'placedUserTrade', label: 'Place User Demo Order', done: missions.placedUserTrade },
    { key: 'scannedWithMirajane', label: 'Run Mirajane Scan', done: missions.scannedWithMirajane },
    { key: 'plottedMirajaneTrade', label: 'Plot Mirajane Trade', done: missions.plottedMirajaneTrade },
    { key: 'squaredOffAndLearned', label: 'Square Off & Learn', done: missions.squaredOffAndLearned },
    { key: 'coachedMirajane', label: 'Teach Mirajane Rule', done: missions.coachedMirajane },
  ];
  const completedMissionCount = missionList.filter((m) => m.done).length;

  const handlePlaceUserOrder = () => {
    placeDemoOrder({
      owner: 'USER',
      symbol: selectedAsset.code,
      side: orderSide,
      product: productType,
      qty: totalQty,
      lots: lotCount,
      entryPrice: liveSpot,
      slPoints,
      targetPoints,
      strategyName: `${productType}_${orderType}_PRACTICE`,
    });
  };

  const handleTeachSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!coachText.trim()) return;
    teachMirajaneDemo(selectedAsset.code, coachText);
    setCoachText('');
  };

  return (
    <div className="min-h-[calc(100vh-44px)] bg-[#09090B] text-[#F4F4F6] flex flex-col font-sans antialiased">
      {/* ── DEMO SANDBOX PORTFOLIO KPI & INSTRUMENT STRIP ── */}
      <div className="w-full min-h-[36px] bg-[#09090B] border-b border-[#242429] px-3 py-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-[#EAB308]/10 border border-[#EAB308]/40 text-[#EAB308] font-semibold text-[10px]">
            <GraduationCap className="w-3.5 h-3.5" />
            <span>DEMO ACCOUNT · ₹1 CRORE VIRTUAL PRACTICE</span>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[#565660]">DEMO CASH</span>
            <span className="text-[#F4F4F6] font-bold">
              ₹{cashBalance.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <span className="h-3.5 w-px bg-[#242429]" />

          <div className="flex items-center gap-1.5">
            <span className="text-[#565660]">DEMO EQUITY</span>
            <span className="text-[#F4F4F6] font-bold">
              ₹{demoEquity.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <span className="h-3.5 w-px bg-[#242429]" />

          <div className="flex items-center gap-1.5">
            <span className="text-[#565660]">UNREALIZED P&amp;L</span>
            <span className={`font-bold ${unrealizedPnl >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
              {unrealizedPnl >= 0 ? '+' : '-'}₹{Math.abs(unrealizedPnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <span className="h-3.5 w-px bg-[#242429] hidden sm:inline" />

          <div className="hidden sm:flex items-center gap-1.5">
            <span className="text-[#565660]">REALIZED</span>
            <span className={`font-semibold ${realizedPnl >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
              {realizedPnl >= 0 ? '+' : '-'}₹{Math.abs(realizedPnl).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </span>
          </div>

          <div className="hidden md:flex items-center gap-1.5">
            <span className="text-[#565660]">SIM FEES</span>
            <span className="text-[#8E8E98]">₹{totalCharges.toFixed(2)}</span>
          </div>
        </div>

        {/* Right Controls: Reset ₹1 Cr + Graduate to Production */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={resetDemoAccount}
            className="px-2 py-0.5 rounded bg-[#18181C] hover:bg-[#242429] border border-[#242429] text-[#8E8E98] hover:text-[#F4F4F6] text-[10px] flex items-center gap-1 cursor-pointer"
            title="Reset Demo Sandbox back to ₹1,00,00,000.00 (1 Crore INR)"
          >
            <RotateCcw className="w-3 h-3" />
            <span>RESET ₹1 CR</span>
          </button>

          {onGraduateToProduction && (
            <button
              onClick={onGraduateToProduction}
              className="px-2.5 py-0.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-[#F4F4F6] font-semibold text-[10px] flex items-center gap-1 cursor-pointer"
            >
              <span>PRODUCTION APP</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* ── SLIM TRAINING ACADEMY PROGRESS & ASSET SELECTOR STRIP ── */}
      <div className="w-full min-h-[28px] bg-[#111114] border-b border-[#242429] px-3 py-1 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
        {/* Practice Assets */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          <span className="text-[10px] text-[#565660] mr-1">PRACTICE TAPE:</span>
          {DEMO_ASSETS.map((asset) => {
            const active = selectedAsset.code === asset.code;
            return (
              <button
                key={asset.code}
                onClick={() => setSelectedAsset(asset)}
                className={`px-2 py-0.5 rounded text-[10px] transition cursor-pointer shrink-0 border ${
                  active
                    ? 'bg-[#18181C] text-[#F4F4F6] border-[#34343C] font-semibold'
                    : 'bg-transparent text-[#8E8E98] border-transparent hover:text-[#F4F4F6]'
                }`}
              >
                <span>{asset.symbol}</span>{' '}
                <span className={asset.changePct >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                  {asset.changePct >= 0 ? '+' : ''}
                  {asset.changePct}%
                </span>
              </button>
            );
          })}
        </div>

        {/* Production Readiness Missions */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] text-[#8E8E98] flex items-center gap-1">
            <Award className="w-3 h-3 text-[#EAB308]" />
            <span>TRAINING MASTERY:</span>
            <strong className="text-[#22C55E]">
              {completedMissionCount}/{missionList.length}
            </strong>
          </span>
          <div className="hidden lg:flex items-center gap-1">
            {missionList.map((m) => (
              <span
                key={m.key}
                title={m.label}
                className={`px-1.5 py-0.2 rounded text-[9px] border flex items-center gap-1 ${
                  m.done
                    ? 'bg-[#16A34A]/15 border-[#22C55E]/30 text-[#22C55E]'
                    : 'bg-[#09090B] border-[#242429] text-[#565660]'
                }`}
              >
                {m.done && <Check className="w-2.5 h-2.5" />}
                <span>{m.label}</span>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ── MAIN DEMO WORKSPACE (LEFT 9 CHARTS · RIGHT 3 USER + MIRAJANE TRAINING DESK) ── */}
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-12 p-2 gap-2">
        {/* LEFT 9 COLUMNS: LIVE PRACTICE CHART */}
        <div className="xl:col-span-9 flex flex-col rounded-md bg-[#111114] border border-[#242429] overflow-hidden min-h-[520px]">
          <TradingViewChart
            symbol={`${selectedAsset.symbol} (DEMO ₹1CR)`}
            candles={candles}
            spot={liveSpot}
            height="100%"
            timeframe={timeframe}
            mirajaneTrade={activeChartMirajaneTrade}
            onSquareOffTrade={(id) => squareOffPosition(id, liveSpot)}
            onTimeframeChange={(tf) => {
              setTimeframe(tf);
              markChartExplored();
            }}
            showIndicatorsToolbar={true}
            showSMCByDefault={true}
            showVolumeByDefault={true}
            showEMAsByDefault={true}
            className="rounded-none border-none h-full"
          />
        </div>

        {/* RIGHT 3 COLUMNS: MIRAJANE MENTOR + USER DEMO ORDER DESK */}
        <div className="xl:col-span-3 flex flex-col gap-2 shrink-0">
          {/* Dual Practice Desk Toggle */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#111114] border border-[#242429] rounded-md text-[11px] font-mono">
            <button
              onClick={() => setDeskTab('MIRAJANE')}
              className={`py-1.5 rounded-[4px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                deskTab === 'MIRAJANE'
                  ? 'bg-[#18181C] text-[#22C55E] border border-[#34343C] font-semibold'
                  : 'text-[#8E8E98] hover:text-[#F4F4F6]'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>MIRAJANE MENTOR</span>
            </button>
            <button
              onClick={() => setDeskTab('USER')}
              className={`py-1.5 rounded-[4px] flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                deskTab === 'USER'
                  ? 'bg-[#18181C] text-[#F4F4F6] border border-[#34343C] font-semibold'
                  : 'text-[#8E8E98] hover:text-[#F4F4F6]'
              }`}
            >
              <Shield className="w-3.5 h-3.5 text-[#EAB308]" />
              <span>USER DEMO DESK</span>
            </button>
          </div>

          {lastNotice && (
            <div className="px-2.5 py-1.5 rounded bg-[#18181C] border border-[#34343C] text-[10px] font-mono text-[#22C55E] flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{lastNotice}</span>
            </div>
          )}

          {deskTab === 'MIRAJANE' ? (
            <div className="p-3 rounded-md bg-[#111114] border border-[#242429] space-y-3">
              {/* Mirajane Header */}
              <div className="flex items-center justify-between pb-2 border-b border-[#242429]">
                <div>
                  <div className="text-xs font-bold text-[#F4F4F6] uppercase">
                    MIRAJANE CO-PILOT (DEMO)
                  </div>
                  <div className="text-[10px] font-mono text-[#8E8E98] tabular-nums">
                    {episodes} EPISODES · {winRatePct}% WIN RATE · ₹1 CR POOL
                  </div>
                </div>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#EAB308]/10 border border-[#EAB308]/30 text-[#EAB308]">
                  SANDBOX
                </span>
              </div>

              {/* Persona & Auto-Coach Controls */}
              <div className="grid grid-cols-2 gap-1.5">
                <div className="grid grid-cols-2 p-0.5 bg-[#09090B] border border-[#242429] rounded text-[10px] font-mono">
                  <button
                    onClick={() => setMirajaneMode('CALM')}
                    className={`py-1 rounded-[3px] cursor-pointer ${
                      mirajaneMode === 'CALM' ? 'bg-[#18181C] text-[#F4F4F6] font-semibold' : 'text-[#8E8E98]'
                    }`}
                  >
                    CALM
                  </button>
                  <button
                    onClick={() => setMirajaneMode('SATAN_SOUL')}
                    className={`py-1 rounded-[3px] flex items-center justify-center gap-1 cursor-pointer ${
                      mirajaneMode === 'SATAN_SOUL' ? 'bg-[#18181C] text-[#EF4444] font-semibold' : 'text-[#8E8E98]'
                    }`}
                  >
                    <Flame className="w-2.5 h-2.5" />
                    <span>SATAN</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 p-0.5 bg-[#09090B] border border-[#242429] rounded text-[10px] font-mono">
                  <button
                    onClick={() => setAutoCoach(false)}
                    className={`py-1 rounded-[3px] cursor-pointer ${
                      !autoCoach ? 'bg-[#18181C] text-[#22C55E] font-semibold' : 'text-[#8E8E98]'
                    }`}
                  >
                    HITL 1-CLICK
                  </button>
                  <button
                    onClick={() => setAutoCoach(true)}
                    className={`py-1 rounded-[3px] cursor-pointer ${
                      autoCoach ? 'bg-[#18181C] text-[#EAB308] font-semibold' : 'text-[#8E8E98]'
                    }`}
                  >
                    AUTO-PLOT
                  </button>
                </div>
              </div>

              <button
                onClick={() =>
                  runMirajaneDemoScan(
                    selectedAsset.code,
                    liveSpot,
                    selectedAsset.lotSize,
                    selectedAsset.step
                  )
                }
                disabled={isScanning}
                className="w-full py-2 rounded bg-[#18181C] hover:bg-[#242429] border border-[#34343C] text-xs font-mono font-semibold text-[#22C55E] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
                <span>{isScanning ? 'ANALYZING CHART...' : `SCAN ${selectedAsset.code} WITH MIRAJANE`}</span>
              </button>

              {/* Staged Proposal */}
              <div className="p-2.5 rounded bg-[#09090B] border border-[#242429] space-y-2">
                <div className="flex items-center justify-between border-b border-[#242429] pb-1.5 text-[10px] font-mono">
                  <span className="text-[#F4F4F6] font-semibold flex items-center gap-1">
                    <Cpu className="w-3 h-3 text-[#EAB308]" />
                    STAGED TRAINING TRADE
                  </span>
                  <span className="text-[#22C55E]">1 CR SANDBOX</span>
                </div>

                {stagedSetup ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="font-bold text-[#F4F4F6]">
                        {stagedSetup.symbol} · {stagedSetup.strikeLabel}
                      </span>
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          stagedSetup.side === 'BUY'
                            ? 'bg-[#16A34A]/15 text-[#22C55E]'
                            : 'bg-[#DC2626]/15 text-[#EF4444]'
                        }`}
                      >
                        {stagedSetup.side} · {stagedSetup.consensus}%
                      </span>
                    </div>

                    <p className="text-[11px] text-[#8E8E98] leading-snug">{stagedSetup.explanation}</p>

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

                    <div className="p-2 rounded bg-[#111114] border border-[#242429] text-[10px] text-[#EAB308]">
                      {stagedSetup.productionTip}
                    </div>

                    <div className="flex gap-1.5">
                      <button
                        onClick={dismissMirajaneDemoSetup}
                        className="px-2.5 py-1.5 rounded bg-[#18181C] border border-[#242429] text-[10px] font-mono text-[#8E8E98] hover:text-[#F4F4F6] cursor-pointer"
                      >
                        SKIP
                      </button>
                      <button
                        onClick={() => approveMirajaneDemoSetup(selectedAsset.lotSize)}
                        className="flex-1 py-1.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-[#F4F4F6] text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>APPROVE &amp; PLOT ({stagedSetup.qty} QTY)</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="py-3 text-center text-[11px] font-mono text-[#565660]">
                    Click SCAN {selectedAsset.code} WITH MIRAJANE to practice AI-assisted trading on the chart.
                  </p>
                )}
              </div>

              {/* Compact Swarm & Learning Log */}
              <div className="space-y-1">
                <div className="text-[10px] font-mono text-[#8E8E98] flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Terminal className="w-3 h-3 text-[#22C55E]" />
                    <span>MIRAJANE REASONING FEED</span>
                  </span>
                  <span>{agentLogs.length}</span>
                </div>
                <div className="space-y-1 max-h-36 overflow-y-auto font-mono text-[10px]">
                  {agentLogs.slice(0, 5).map((log) => (
                    <div key={log.id} className="p-1.5 rounded bg-[#09090B] border border-[#242429]">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[#565660] tabular-nums">{log.ts}</span>
                          <span className="font-bold text-[#F4F4F6]">{log.agent}</span>
                          <span className={`px-1 rounded border text-[9px] ${logBadgeStyle(log.verdict)}`}>
                            {log.verdict}
                          </span>
                        </div>
                        <span className="text-[#565660]">{log.confidence}%</span>
                      </div>
                      <p className="font-sans text-[10px] text-[#8E8E98] mt-0.5 line-clamp-2">{log.message}</p>
                    </div>
                  ))}
                  {agentLogs.length === 0 && (
                    <div className="py-2 text-center text-[#565660]">No demo swarm logs yet.</div>
                  )}
                </div>
              </div>

              {/* Quick Coaching Rule Input */}
              <form onSubmit={handleTeachSubmit} className="flex gap-1 pt-1 border-t border-[#242429]">
                <input
                  type="text"
                  value={coachText}
                  onChange={(e) => setCoachText(e.target.value)}
                  placeholder={`Teach Mirajane rule for ${selectedAsset.code}...`}
                  className="flex-1 bg-[#09090B] border border-[#242429] focus:border-[#34343C] rounded px-2 py-1 text-[11px] font-mono text-[#F4F4F6] placeholder:text-[#565660] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!coachText.trim()}
                  className="px-2 py-1 rounded bg-[#18181C] hover:bg-[#242429] border border-[#242429] text-[10px] font-mono text-[#EAB308] disabled:opacity-40 cursor-pointer flex items-center gap-1"
                >
                  <Brain className="w-3 h-3" />
                  <span>TEACH</span>
                </button>
              </form>
            </div>
          ) : (
            /* USER DEMO ORDER DESK (Mirrors Production Paper Desk 1:1) */
            <div className="p-3 rounded-md bg-[#111114] border border-[#242429] space-y-3">
              <div className="flex items-center justify-between pb-2 border-b border-[#242429]">
                <span className="text-xs font-bold text-[#F4F4F6] uppercase">USER DEMO ORDER DESK</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#EAB308]/10 text-[#EAB308] border border-[#EAB308]/30">
                  ₹1 CR SANDBOX
                </span>
              </div>

              {/* Direction Switcher */}
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#09090B] rounded border border-[#242429]">
                <button
                  onClick={() => setOrderSide('BUY')}
                  className={`py-1.5 rounded-[4px] text-xs font-sans cursor-pointer ${
                    orderSide === 'BUY'
                      ? 'bg-[#16A34A] text-[#F4F4F6] font-semibold'
                      : 'text-[#8E8E98] hover:text-[#F4F4F6]'
                  }`}
                >
                  BUY / LONG
                </button>
                <button
                  onClick={() => setOrderSide('SELL')}
                  className={`py-1.5 rounded-[4px] text-xs font-sans cursor-pointer ${
                    orderSide === 'SELL'
                      ? 'bg-[#DC2626] text-[#F4F4F6] font-semibold'
                      : 'text-[#8E8E98] hover:text-[#F4F4F6]'
                  }`}
                >
                  SELL / SHORT
                </button>
              </div>

              {/* Product & Order Type Matrix */}
              <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
                <div className="grid grid-cols-2 p-0.5 bg-[#09090B] border border-[#242429] rounded">
                  {(['MIS', 'NRML'] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => setProductType(p)}
                      className={`py-1 rounded-[3px] cursor-pointer ${
                        productType === p ? 'bg-[#18181C] text-[#F4F4F6] font-semibold' : 'text-[#8E8E98]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 p-0.5 bg-[#09090B] border border-[#242429] rounded">
                  {(['MARKET', 'LIMIT'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setOrderType(t)}
                      className={`py-1 rounded-[3px] cursor-pointer ${
                        orderType === t ? 'bg-[#18181C] text-[#F4F4F6] font-semibold' : 'text-[#8E8E98]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Lot Stepper */}
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] font-mono text-[#8E8E98] tabular-nums">
                  <span>LOTS · {selectedAsset.lotSize} QTY / LOT</span>
                  <span className="text-[#F4F4F6] font-semibold">{totalQty} Qty</span>
                </div>
                <div className="flex items-center bg-[#09090B] border border-[#242429] rounded">
                  <button
                    onClick={() => setLotCount((c) => Math.max(1, c - 1))}
                    className="p-2 text-[#8E8E98] hover:text-[#F4F4F6] cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={lotCount}
                    onChange={(e) => setLotCount(Math.max(1, Math.min(25, Number(e.target.value) || 1)))}
                    className="flex-1 bg-transparent text-center font-mono text-xs font-bold text-[#F4F4F6] tabular-nums focus:outline-none"
                  />
                  <button
                    onClick={() => setLotCount((c) => Math.min(25, c + 1))}
                    className="p-2 text-[#8E8E98] hover:text-[#F4F4F6] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* SL & Target Inputs */}
              <div className="grid grid-cols-2 gap-2 font-mono">
                <div>
                  <label className="block text-[10px] text-[#8E8E98] mb-1">SL (PTS)</label>
                  <input
                    type="number"
                    min={0}
                    value={slPoints}
                    onChange={(e) => setSlPoints(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-[#09090B] border border-[#242429] rounded px-2.5 py-1.5 text-xs text-[#F4F4F6] tabular-nums focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-[#8E8E98] mb-1">TARGET (PTS)</label>
                  <input
                    type="number"
                    min={0}
                    value={targetPoints}
                    onChange={(e) => setTargetPoints(Math.max(0, Number(e.target.value) || 0))}
                    className="w-full bg-[#09090B] border border-[#242429] rounded px-2.5 py-1.5 text-xs text-[#F4F4F6] tabular-nums focus:outline-none"
                  />
                </div>
              </div>

              {/* Margin & Risk Summary */}
              <div className="p-2.5 rounded bg-[#09090B] border border-[#242429] space-y-1 text-[11px] font-mono tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#8E8E98]">DEMO MARGIN REQ</span>
                  <span className="text-[#F4F4F6] font-semibold">
                    ₹{Math.round(estMargin).toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8E8E98]">MAX DRAWDOWN (-2% GAP)</span>
                  <span className="text-[#EF4444]">
                    -₹{Math.round(maxGapDrawdown).toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <div className="p-2 rounded bg-[#09090B] border border-[#242429] text-[10px] text-[#EAB308]">
                Production Guide: This ticket matches the Production Paper Desk 1:1. Practice sizing lots and SL brackets out of ₹1 Crore risk-free.
              </div>

              <button
                onClick={handlePlaceUserOrder}
                className={`w-full py-2.5 rounded text-xs font-semibold tracking-wide uppercase flex items-center justify-center gap-2 cursor-pointer ${
                  orderSide === 'BUY'
                    ? 'bg-[#16A34A] hover:bg-[#15803D] text-[#F4F4F6]'
                    : 'bg-[#DC2626] hover:bg-[#B91C1C] text-[#F4F4F6]'
                }`}
              >
                <Shield className="w-3.5 h-3.5" />
                <span>PLACE DEMO {orderSide} · {totalQty} QTY</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── BOTTOM PRACTICE LEDGER & ACADEMY ── */}
      <div className="mx-2 mb-2 p-3 rounded-md bg-[#111114] border border-[#242429]">
        <div className="flex flex-wrap items-center justify-between pb-2.5 border-b border-[#242429] mb-3 gap-2">
          <div className="flex items-center gap-1">
            {[
              { id: 'positions' as const, label: `Demo Open Positions (${positions.length})` },
              { id: 'history' as const, label: `Completed Trades & P&L (${completedTrades.length})` },
              { id: 'academy' as const, label: `Mirajane Lessons & Production Guide (${lessons.length})` },
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setBottomTab(t.id)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium cursor-pointer border ${
                  bottomTab === t.id
                    ? 'bg-[#18181C] text-[#F4F4F6] border-[#34343C]'
                    : 'text-[#8E8E98] hover:text-[#F4F4F6] border-transparent'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="text-[11px] font-mono tabular-nums text-[#8E8E98]">
            CAPITAL POOL: <strong className="text-[#EAB308]">₹{DEMO_INITIAL_CAPITAL_INR.toLocaleString('en-IN')}</strong> (DEMO ONLY)
          </div>
        </div>

        {bottomTab === 'positions' && (
          <div className="overflow-x-auto">
            {positions.length === 0 ? (
              <div className="py-6 text-center text-xs font-mono text-[#565660]">
                No open Demo positions. Place a User Demo Order or let Mirajane scan and plot a trade above.
              </div>
            ) : (
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead>
                  <tr className="text-[#8E8E98] border-b border-[#242429] uppercase text-[10px]">
                    <th className="pb-2">Trader</th>
                    <th className="pb-2">Symbol</th>
                    <th className="pb-2">Side</th>
                    <th className="pb-2">Qty</th>
                    <th className="pb-2">Entry</th>
                    <th className="pb-2">Live LTP</th>
                    <th className="pb-2">SL / Target</th>
                    <th className="pb-2">Net MTM (INR)</th>
                    <th className="pb-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#242429]">
                  {positions.map((pos) => {
                    const mult = pos.side === 'BUY' ? 1 : -1;
                    const pnl = (pos.currentPrice - pos.entryPrice) * pos.qty * mult;
                    return (
                      <tr key={pos.id} className="hover:bg-[#18181C]/60">
                        <td className="py-2">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold border ${
                              pos.owner === 'MIRAJANE'
                                ? 'bg-[#16A34A]/15 text-[#22C55E] border-[#22C55E]/30'
                                : 'bg-[#EAB308]/15 text-[#EAB308] border-[#EAB308]/30'
                            }`}
                          >
                            {pos.owner}
                          </span>
                        </td>
                        <td className="py-2 font-semibold text-[#F4F4F6]">{pos.symbol}</td>
                        <td className="py-2">
                          <span className={pos.side === 'BUY' ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                            {pos.side}
                          </span>
                        </td>
                        <td className="py-2 text-[#8E8E98]">{pos.qty}</td>
                        <td className="py-2 text-[#F4F4F6]">₹{pos.entryPrice.toFixed(2)}</td>
                        <td className="py-2 text-[#EAB308]">₹{pos.currentPrice.toFixed(2)}</td>
                        <td className="py-2 text-[#8E8E98]">
                          ₹{pos.sl.toFixed(1)} / ₹{pos.target.toFixed(1)}
                        </td>
                        <td className={`py-2 font-bold ${pnl >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
                          {pnl >= 0 ? '+' : '-'}₹{Math.abs(pnl).toFixed(2)}
                        </td>
                        <td className="py-2 text-right">
                          <button
                            onClick={() => squareOffPosition(pos.id)}
                            className="px-2 py-1 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-[#F4F4F6] text-[10px] font-semibold cursor-pointer"
                          >
                            SQUARE OFF &amp; LEARN
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        )}

        {bottomTab === 'history' && (
          <div className="overflow-x-auto">
            {completedTrades.length === 0 ? (
              <div className="py-6 text-center text-xs font-mono text-[#565660]">
                No closed Demo trades yet. Square off an active trade to see Net P&amp;L and Mirajane's post-trade feedback.
              </div>
            ) : (
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead>
                  <tr className="text-[#8E8E98] border-b border-[#242429] uppercase text-[10px]">
                    <th className="pb-2">Time</th>
                    <th className="pb-2">Trader</th>
                    <th className="pb-2">Symbol</th>
                    <th className="pb-2">Entry → Exit</th>
                    <th className="pb-2">Fees</th>
                    <th className="pb-2">Net P&amp;L</th>
                    <th className="pb-2">Mirajane Post-Trade Takeaway</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#242429]">
                  {completedTrades.map((t) => (
                    <tr key={t.id}>
                      <td className="py-2 text-[#565660]">{t.closedAt}</td>
                      <td className="py-2 text-[#F4F4F6]">{t.owner}</td>
                      <td className="py-2 font-semibold text-[#F4F4F6]">
                        {t.symbol} ({t.side} {t.qty})
                      </td>
                      <td className="py-2 text-[#8E8E98]">
                        ₹{t.entryPrice.toFixed(1)} → ₹{t.exitPrice.toFixed(1)}
                      </td>
                      <td className="py-2 text-[#8E8E98]">₹{t.charges.toFixed(2)}</td>
                      <td className={`py-2 font-bold ${t.netPnl >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
                        {t.netPnl >= 0 ? '+' : '-'}₹{Math.abs(t.netPnl).toFixed(2)}
                      </td>
                      <td className="py-2 font-sans text-[#8E8E98]">{t.lesson}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {bottomTab === 'academy' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 font-mono text-xs">
            {/* Production App Onboarding Steps */}
            <div className="lg:col-span-5 p-3 rounded bg-[#09090B] border border-[#242429] space-y-2">
              <div className="flex items-center gap-1.5 text-[#F4F4F6] font-semibold pb-1.5 border-b border-[#242429]">
                <TrendingUp className="w-3.5 h-3.5 text-[#22C55E]" />
                <span>HOW DEMO SKILLS MAP TO PRODUCTION APP</span>
              </div>
              <div className="space-y-2 text-[11px] font-sans text-[#8E8E98]">
                <p>
                  <strong className="text-[#F4F4F6]">1. Chart Analysis &amp; Drawings:</strong> Practice trendlines, Fibonacci retracements, and VWAP/EMA crossovers here — identical to the Production TradingView canvas.
                </p>
                <p>
                  <strong className="text-[#F4F4F6]">2. Risk-Defined Brackets (SL &amp; Target):</strong> Never submit naked market orders. Practice setting SL &amp; Target points so your max drawdown stays under 1.5% in Production.
                </p>
                <p>
                  <strong className="text-[#F4F4F6]">3. Co-Trading with Mirajane HITL:</strong> Review Mirajane&apos;s `MACRO_RADAR` + `RISK_GATE` reasoning and use 1-Touch approval before switching to live capital.
                </p>
                <p>
                  <strong className="text-[#F4F4F6]">4. Feedback Loop:</strong> Every time you click <span className="text-[#EF4444]">SQUARE OFF &amp; LEARN</span> or submit a coaching rule, Mirajane saves the lesson cleanly.
                </p>
              </div>
            </div>

            {/* Demo Episodic Memory Lessons + Coaching Form */}
            <div className="lg:col-span-7 p-3 rounded bg-[#09090B] border border-[#242429] space-y-2.5">
              <div className="flex items-center justify-between pb-1.5 border-b border-[#242429]">
                <span className="text-[#F4F4F6] font-semibold flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-[#EAB308]" />
                  <span>DEMO EPISODIC LESSONS ({lessons.length})</span>
                </span>
                <span className="text-[10px] text-[#22C55E]">{winRatePct}% PRACTICE WR</span>
              </div>

              <form onSubmit={handleTeachSubmit} className="flex gap-1.5">
                <input
                  type="text"
                  value={coachText}
                  onChange={(e) => setCoachText(e.target.value)}
                  placeholder={`Record a Demo trading lesson for ${selectedAsset.code}...`}
                  className="flex-1 bg-[#111114] border border-[#242429] rounded px-2.5 py-1.5 text-xs text-[#F4F4F6] placeholder:text-[#565660] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!coachText.trim()}
                  className="px-3 py-1.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-[#F4F4F6] text-[11px] font-semibold flex items-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3 h-3" />
                  <span>SAVE LESSON</span>
                </button>
              </form>

              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {lessons.map((item) => (
                  <div key={item.id} className="p-2 rounded bg-[#111114] border border-[#242429] space-y-0.5">
                    <div className="flex items-center justify-between text-[10px] tabular-nums">
                      <span className="text-[#8E8E98]">
                        {item.ts} · <strong className="text-[#F4F4F6]">{item.symbol}</strong> · {item.outcome}
                      </span>
                      {item.pnlInr !== 0 && (
                        <span className={item.pnlInr >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                          {item.pnlInr >= 0 ? '+' : '-'}₹{Math.abs(item.pnlInr).toLocaleString('en-IN')}
                        </span>
                      )}
                    </div>
                    <p className="font-sans text-[11px] text-[#F4F4F6]">{item.lesson}</p>
                    <div className="text-[10px] text-[#EAB308]">{item.adjustment}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
