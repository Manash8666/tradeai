import { useState, useEffect, useMemo } from 'react';
import {
  Crosshair,
  TrendingUp,
  SlidersHorizontal,
  Ruler,
  Trash2,
  Download,
  ChevronDown,
  ChevronUp,
  Activity,
  BarChart2,
  Minus,
  Plus,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';

interface CandleBar {
  time: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  ema9: number;
  ema21: number;
}

interface IndexQuote {
  code: string;
  label: string;
  spot: number;
  changePct: number;
  lotSize: number;
}

type NavTabId =
  | 'showcase'
  | 'live_trading'
  | 'strategy_builder'
  | 'quant_research'
  | 'mirajane'
  | 'terminal';

const INDEX_QUOTES: IndexQuote[] = [
  { code: 'NIFTY', label: 'NIFTY 50', spot: 25747.44, changePct: 1.04, lotSize: 75 },
  { code: 'BANKNIFTY', label: 'BANK NIFTY', spot: 58524.85, changePct: 1.30, lotSize: 15 },
  { code: 'FINNIFTY', label: 'FINNIFTY', spot: 26961.00, changePct: 1.36, lotSize: 25 },
  { code: 'SENSEX', label: 'SENSEX', spot: 80480.20, changePct: 1.02, lotSize: 10 },
];

const INTERVALS = ['1m', '5m', '15m', '30m', '1h', '1D'] as const;
const HORIZONS = ['1D', '1W', '1M', '1Y'] as const;

function buildCandleSeries(anchorSpot: number, interval: string, count = 48): CandleBar[] {
  const stepScale = interval === '1m' ? 0.0007 : interval === '5m' ? 0.0012 : interval === '1D' ? 0.0045 : 0.0022;
  const seedBase = interval.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const raw: Omit<CandleBar, 'ema9' | 'ema21'>[] = [];
  let cursor = anchorSpot * (1 - stepScale * 7.5);

  for (let i = 0; i < count; i++) {
    const wave = Math.sin((i + seedBase) * 0.42) * 0.65 + Math.cos((i + seedBase) * 0.91) * 0.35;
    const drift = 0.00028;
    const pctMove = drift + wave * stepScale;
    const open = cursor;
    const close = i === count - 1 ? anchorSpot : open * (1 + pctMove);
    const wick = Math.abs(Math.sin(i * 1.3 + seedBase)) * anchorSpot * stepScale * 0.65 + 2.5;
    const high = Math.max(open, close) + wick;
    const low = Math.min(open, close) - wick * 0.85;
    const volume = Math.round(9200 + Math.abs(Math.sin(i * 0.77)) * 14500);
    const hh = 9 + Math.floor((i * 5) / 60);
    const mm = (15 + (i * 5) % 60) % 60;
    raw.push({
      time: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
      open: Number(open.toFixed(2)),
      high: Number(high.toFixed(2)),
      low: Number(low.toFixed(2)),
      close: Number(close.toFixed(2)),
      volume,
    });
    cursor = close;
  }

  let ema9 = raw[0].close;
  let ema21 = raw[0].close;
  const k9 = 2 / 10;
  const k21 = 2 / 22;

  return raw.map((bar) => {
    ema9 = bar.close * k9 + ema9 * (1 - k9);
    ema21 = bar.close * k21 + ema21 * (1 - k21);
    return {
      ...bar,
      ema9: Number(ema9.toFixed(2)),
      ema21: Number(ema21.toFixed(2)),
    };
  });
}

export function AntigravityQuantTerminal() {
  const [activeNav, setActiveNav] = useState<NavTabId>('live_trading');
  const [selectedIndex, setSelectedIndex] = useState<IndexQuote>(INDEX_QUOTES[0]);
  const [candleInterval, setCandleInterval] = useState<(typeof INTERVALS)[number]>('1h');
  const [horizon, setHorizon] = useState<(typeof HORIZONS)[number]>('1D');
  const [chartStyle, setChartStyle] = useState<'Candles' | 'Heikin Ashi' | 'Line'>('Candles');
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const [showIndicators, setShowIndicators] = useState(true);
  const [activeTool, setActiveTool] = useState<'crosshair' | 'trendline' | 'fib' | 'measure'>('crosshair');
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  // Header System Health Popover & Macro Drawer
  const [healthPopoverOpen, setHealthPopoverOpen] = useState(false);
  const [macroDrawerOpen, setMacroDrawerOpen] = useState(false);

  // Order Desk State
  const [side, setSide] = useState<'BUY' | 'SELL'>('BUY');
  const [product, setProduct] = useState<'MIS' | 'NRML'>('MIS');
  const [orderType, setOrderType] = useState<'MARKET' | 'LIMIT' | 'SL-M'>('MARKET');
  const [lots, setLots] = useState<number>(1);
  const [slPts, setSlPts] = useState<number>(30);
  const [targetPts, setTargetPts] = useState<number>(60);
  const [virtualCash, setVirtualCash] = useState<number>(1000000.0);
  const [chargesPaid, setChargesPaid] = useState<number>(0.0);
  const [orderBanner, setOrderBanner] = useState<string | null>(null);

  // Bar-close countdown timer
  const [barSecondsLeft, setBarSecondsLeft] = useState<number>(513);
  useEffect(() => {
    const t = setInterval(() => {
      setBarSecondsLeft((prev) => (prev <= 1 ? 600 : prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, []);

  const countdownStr = `${String(Math.floor(barSecondsLeft / 60)).padStart(2, '0')}:${String(
    barSecondsLeft % 60
  ).padStart(2, '0')}`;

  const candles = useMemo(
    () => buildCandleSeries(selectedIndex.spot, candleInterval, 48),
    [selectedIndex.spot, candleInterval]
  );

  const activeBar = hoverIdx !== null && candles[hoverIdx] ? candles[hoverIdx] : candles[candles.length - 1];
  const barDiff = activeBar.close - activeBar.open;
  const barDiffPct = activeBar.open > 0 ? (barDiff / activeBar.open) * 100 : 0;

  // Dynamic Sizing, Margin & Drawdown Computations
  const qty = lots * selectedIndex.lotSize;
  const notionalValue = qty * selectedIndex.spot;
  const marginRatio = product === 'MIS' ? 0.2 : 1.0;
  const estMarginRequired = Math.round(notionalValue * marginRatio);
  const maxDrawdownGapInr = Math.round(notionalValue * 0.02);
  const maxDrawdownPct = virtualCash > 0 ? (maxDrawdownGapInr / virtualCash) * 100 : 0;
  const estSttAndGst = Number((notionalValue * 0.00038).toFixed(2));

  const handleSubmitOrder = () => {
    if (estMarginRequired > virtualCash) {
      setOrderBanner('BLOCKED: Required margin exceeds available virtual cash.');
      return;
    }
    setVirtualCash((prev) => Number((prev - estSttAndGst).toFixed(2)));
    setChargesPaid((prev) => Number((prev + estSttAndGst).toFixed(2)));
    setOrderBanner(
      `${side} ${qty} QTY ${selectedIndex.label} (${product} · ${orderType}) @ ₹${selectedIndex.spot.toLocaleString(
        'en-IN',
        { minimumFractionDigits: 2 }
      )} · SL ${slPts} / TGT ${targetPts}`
    );
  };

  const handleResetPortfolio = () => {
    setVirtualCash(1000000.0);
    setChargesPaid(0.0);
    setLots(1);
    setOrderBanner('Paper portfolio reset to ₹10,00,000.00.');
    setHealthPopoverOpen(false);
  };

  const handleExportSebiCsv = () => {
    const csv = [
      'Date,Exchange,Client_ID,Symbol,Cash_INR,Margin_Utilized_INR,Status',
      `${new Date().toISOString().slice(0, 10)},NSE,FAL33350,${selectedIndex.code},${virtualCash.toFixed(
        2
      )},${estMarginRequired.toFixed(2)},COMPLIANT`,
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SEBI_EOD_${selectedIndex.code}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Chart SVG Coordinate Math
  const chartW = 840;
  const chartH = 420;
  const volZoneH = 74;
  const priceZoneH = chartH - volZoneH - 18;
  const minPrice = Math.min(...candles.map((c) => c.low));
  const maxPrice = Math.max(...candles.map((c) => c.high));
  const pricePad = (maxPrice - minPrice) * 0.14 || 10;
  const yMin = minPrice - pricePad;
  const yMax = maxPrice + pricePad;
  const maxVol = Math.max(...candles.map((c) => c.volume), 1);

  const priceToY = (p: number) => 10 + ((yMax - p) / Math.max(yMax - yMin, 1)) * (priceZoneH - 10);
  const ladderPrices = Array.from({ length: 6 }, (_, i) =>
    Number((yMax - ((yMax - yMin) * i) / 5).toFixed(2))
  );

  const navTabs: { id: NavTabId; label: string; count?: string; tag?: string }[] = [
    { id: 'showcase', label: 'Showcase Hub' },
    { id: 'live_trading', label: 'Live Trading Desk' },
    { id: 'strategy_builder', label: 'Strategy Builder', count: '32' },
    { id: 'quant_research', label: 'Quant Research', tag: 'PRO' },
    { id: 'mirajane', label: 'Mirajane Voice AI' },
    { id: 'terminal', label: 'Command Terminal' },
  ];

  return (
    <div className="min-h-screen w-full bg-[#09090B] text-[#F4F4F6] flex flex-col font-sans overflow-x-hidden">
      {/* ── LAYER 1: UNIFIED TOP NAVIGATION BAR (44px) ── */}
      <header className="h-11 w-full bg-[#0D0D10] border-b border-[#242429] px-3 flex items-center justify-between gap-2 shrink-0">
        {/* Left: Minimal Geometric Mark + Brand */}
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-5 h-5 rounded bg-[#18181C] border border-[#34343C] flex items-center justify-center">
            <span className="w-2 h-2 bg-[#22C55E] rounded-[1px]" />
          </div>
          <span className="text-[13px] font-bold tracking-tight text-[#F4F4F6] whitespace-nowrap">
            ANTIGRAVITY QUANT
          </span>
          <span className="px-1.5 py-0.5 rounded bg-[#18181C] border border-[#242429] text-[10px] font-mono tabular-nums text-[#8E8E98]">
            2026 HITL
          </span>
        </div>

        {/* Center: Flat Segmented Navigation Tabs */}
        <nav className="hidden lg:flex items-center h-full gap-1">
          {navTabs.map((tab) => {
            const active = activeNav === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveNav(tab.id)}
                className={`h-full px-2.5 flex items-center gap-1.5 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap border-b-2 ${
                  active
                    ? 'bg-[#18181C] text-[#F4F4F6] border-[#22C55E]'
                    : 'text-[#8E8E98] hover:text-[#F4F4F6] border-transparent'
                }`}
              >
                <span>{tab.label}</span>
                {tab.count && (
                  <span className="text-[10px] font-mono tabular-nums text-[#565660]">{tab.count}</span>
                )}
                {tab.tag && (
                  <span className="px-1 py-0.2 rounded bg-[#18181C] border border-[#242429] text-[9px] font-mono text-[#EAB308]">
                    {tab.tag}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right: Broker Telemetry & Consolidated System Healthy Popover */}
        <div className="flex items-center gap-2.5 shrink-0 relative">
          <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded bg-[#111114] border border-[#242429] text-[11px] font-mono tabular-nums">
            <span className="text-[#EAB308] font-semibold">FYERS</span>
            <span className="text-[#565660]">·</span>
            <span className="text-[#F4F4F6]">FAL33350</span>
            <span className="text-[#565660]">·</span>
            <span className="text-[#22C55E]">18.5ms</span>
          </div>

          <button
            onClick={() => setHealthPopoverOpen((prev) => !prev)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#18181C] hover:bg-[#242429] border border-[#242429] text-[11px] font-mono tabular-nums text-[#F4F4F6] cursor-pointer"
          >
            <span className="w-1.5 h-1.5 rounded-[1px] bg-[#22C55E]" />
            <span>SYSTEM HEALTHY</span>
            <ChevronDown className="w-3 h-3 text-[#8E8E98]" />
          </button>

          {healthPopoverOpen && (
            <div className="absolute right-0 top-10 w-[280px] rounded-md bg-[#111114] border border-[#34343C] p-3 z-50 space-y-2.5 text-[11px] font-mono">
              <div className="flex items-center justify-between pb-2 border-b border-[#242429]">
                <span className="text-[#8E8E98] uppercase">OMS Telemetry</span>
                <span className="text-[#22C55E] flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> VERIFIED
                </span>
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#8E8E98]">Routing:</span>
                  <span className="text-[#F4F4F6]">DIRECT · OMS ACTIVE</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8E8E98]">Ledger Audit:</span>
                  <span className="text-[#22C55E]">CONSERVED (100%)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#8E8E98]">Neuro Risk Gate:</span>
                  <span className="text-[#EAB308]">ARMED</span>
                </div>
              </div>
              <button
                onClick={handleResetPortfolio}
                className="w-full py-1.5 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-[#F4F4F6] font-semibold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                Reset Paper Portfolio
              </button>
            </div>
          )}
        </div>
      </header>

      {/* ── LAYER 2: PORTFOLIO KPI & INLINE INDEX TICKER STRIP (36px) ── */}
      <div className="h-9 w-full bg-[#09090B] border-b border-[#242429] px-3 flex items-center justify-between gap-3 text-[11px] font-mono tabular-nums overflow-x-auto no-scrollbar shrink-0">
        <div className="flex items-center gap-3 shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-[#565660]">VIRTUAL CASH</span>
            <span className="text-[#F4F4F6] font-semibold">
              ₹{virtualCash.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <span className="h-3.5 w-px bg-[#242429]" />
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-[#565660]">TOTAL EQUITY</span>
            <span className="text-[#F4F4F6] font-semibold">
              ₹{virtualCash.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
            </span>
          </div>
          <span className="h-3.5 w-px bg-[#242429]" />
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-[#565660]">UNREALIZED P&amp;L</span>
            <span className="text-[#22C55E] font-semibold">+₹0.00</span>
          </div>
          <span className="h-3.5 w-px bg-[#242429]" />
          <div className="flex items-center gap-1.5">
            <span className="text-[10px] text-[#565660]">CHARGES</span>
            <span className="text-[#8E8E98]">₹{chargesPaid.toFixed(2)}</span>
          </div>
        </div>

        {/* Inline Ticker Strip + SEBI EOD Export */}
        <div className="flex items-center gap-3 shrink-0">
          {INDEX_QUOTES.map((idx) => {
            const active = selectedIndex.code === idx.code;
            return (
              <button
                key={idx.code}
                onClick={() => setSelectedIndex(idx)}
                className={`px-1.5 py-0.5 rounded flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active ? 'bg-[#18181C] border border-[#34343C]' : 'hover:bg-[#111114]'
                }`}
              >
                <span className="text-[#8E8E98]">{idx.label}</span>
                <span className="text-[#F4F4F6] font-semibold">{idx.spot.toLocaleString('en-IN')}</span>
                <span className={idx.changePct >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                  +{idx.changePct.toFixed(2)}%
                </span>
              </button>
            );
          })}
          <button
            onClick={handleExportSebiCsv}
            className="px-2 py-0.5 rounded bg-[#18181C] hover:bg-[#242429] border border-[#242429] text-[#F4F4F6] text-[10px] flex items-center gap-1 cursor-pointer"
          >
            <Download className="w-3 h-3 text-[#8E8E98]" />
            <span>SEBI EOD</span>
          </button>
        </div>
      </div>

      {/* ── LAYER 3: SLIM SESSION & MACRO CATALYST STRIP (28px) ── */}
      <div className="h-7 w-full bg-[#111114] border-b border-[#242429] px-3 flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums shrink-0">
        <div className="flex items-center gap-2.5 truncate">
          <span className="w-1.5 h-1.5 rounded-[1px] bg-[#22C55E] shrink-0" />
          <span className="text-[#F4F4F6] font-medium">LIVE MORNING TRADING · WEEKLY EXPIRY</span>
          <span className="text-[#242429]">|</span>
          <span className="text-[#8E8E98]">
            GIFT Nifty <strong className="text-[#22C55E]">+112.5 (+0.47%)</strong>
          </span>
          <span className="text-[#242429] hidden md:inline">|</span>
          <span className="text-[#EAB308] hidden md:inline truncate">
            Macro Catalyst: FOMC Dot Plot Flags Higher-for-Longer Stance · US 10Y Yield 4.18%
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-1.5 py-0.2 rounded bg-[#EAB308]/10 border border-[#EAB308]/30 text-[#EAB308] text-[10px]">
            HEDGE_OTM_PUT
          </span>
          <button
            onClick={() => setMacroDrawerOpen((prev) => !prev)}
            className="px-2 py-0.2 rounded bg-[#18181C] border border-[#242429] text-[#8E8E98] hover:text-[#F4F4F6] text-[10px] flex items-center gap-1 cursor-pointer"
          >
            <span>Macro Radar (3)</span>
            {macroDrawerOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          </button>
        </div>
      </div>

      {/* Collapsible Macro Catalyst Drawer */}
      {macroDrawerOpen && (
        <div className="bg-[#111114] border-b border-[#242429] px-4 py-2 grid grid-cols-1 md:grid-cols-3 gap-2 text-[11px] font-mono">
          <div className="p-2 rounded bg-[#18181C] border border-[#242429]">
            <div className="text-[#EAB308] font-semibold">1. FOMC Higher-for-Longer</div>
            <div className="text-[#8E8E98]">US 10Y Yield at 4.18%; hedge IT/Rate-sensitives via OTM Puts.</div>
          </div>
          <div className="p-2 rounded bg-[#18181C] border border-[#242429]">
            <div className="text-[#22C55E] font-semibold">2. RBI Liquidity Surplus ₹1.4L Cr</div>
            <div className="text-[#8E8E98]">Private Banks &amp; NBFC spreads narrowing ahead of expiry.</div>
          </div>
          <div className="p-2 rounded bg-[#18181C] border border-[#242429]">
            <div className="text-[#F4F4F6] font-semibold">3. Brent Crude $81.20/bbl</div>
            <div className="text-[#8E8E98]">OMCs neutral; upstream oil &amp; gas bids absorbing DII flow.</div>
          </div>
        </div>
      )}

      {/* ── MAIN WORKSPACE: 12-COLUMN CSS GRID ── */}
      <main className="flex-1 p-2 grid grid-cols-1 xl:grid-cols-12 gap-2 min-h-[calc(100vh-108px)]">
        {/* LEFT 9 COLUMNS: PRIMARY CHART WORKSTATION */}
        <section className="xl:col-span-9 bg-[#111114] border border-[#242429] rounded-md flex flex-col overflow-hidden">
          {/* Unified Chart Toolbar (36px) */}
          <div className="h-9 px-3 border-b border-[#242429] flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="flex items-center gap-1.5">
                <span className="text-[#8E8E98]">NSE:</span>
                <span className="text-[#F4F4F6] font-semibold">{selectedIndex.label}</span>
                <span className="text-[#F4F4F6] font-bold">
                  {selectedIndex.spot.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </span>
                <span className="text-[#22C55E]">+{selectedIndex.changePct.toFixed(2)}%</span>
              </div>

              <span className="h-4 w-px bg-[#242429]" />

              {/* Candle Interval Segmented Control */}
              <div className="flex items-center bg-[#09090B] border border-[#242429] rounded p-0.5">
                {INTERVALS.map((iv) => (
                  <button
                    key={iv}
                    onClick={() => setCandleInterval(iv)}
                    className={`px-1.5 py-0.5 rounded-[3px] text-[10px] cursor-pointer ${
                      candleInterval === iv
                        ? 'bg-[#18181C] text-[#F4F4F6] font-semibold'
                        : 'text-[#8E8E98] hover:text-[#F4F4F6]'
                    }`}
                  >
                    {iv}
                  </button>
                ))}
              </div>

              {/* Chart Style Trigger */}
              <div className="relative">
                <button
                  onClick={() => setShowStyleMenu((p) => !p)}
                  className="px-2 py-0.5 rounded bg-[#18181C] border border-[#242429] text-[#F4F4F6] text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  <BarChart2 className="w-3 h-3 text-[#8E8E98]" />
                  <span>{chartStyle}</span>
                </button>
                {showStyleMenu && (
                  <div className="absolute left-0 top-7 w-28 rounded bg-[#18181C] border border-[#34343C] p-1 z-30">
                    {(['Candles', 'Heikin Ashi', 'Line'] as const).map((st) => (
                      <button
                        key={st}
                        onClick={() => {
                          setChartStyle(st);
                          setShowStyleMenu(false);
                        }}
                        className="w-full text-left px-2 py-1 text-[11px] text-[#F4F4F6] hover:bg-[#242429] rounded-[3px] cursor-pointer"
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Indicators Toggle */}
              <button
                onClick={() => setShowIndicators((p) => !p)}
                className={`px-2 py-0.5 rounded border text-[10px] flex items-center gap-1 cursor-pointer ${
                  showIndicators
                    ? 'bg-[#18181C] border-[#34343C] text-[#F4F4F6]'
                    : 'bg-[#09090B] border-[#242429] text-[#8E8E98]'
                }`}
              >
                <Activity className="w-3 h-3 text-[#EAB308]" />
                <span>Indicators (4)</span>
              </button>
            </div>

            {/* Right: Horizon + Countdown */}
            <div className="hidden md:flex items-center gap-2.5">
              <div className="flex items-center bg-[#09090B] border border-[#242429] rounded p-0.5">
                {HORIZONS.map((h) => (
                  <button
                    key={h}
                    onClick={() => setHorizon(h)}
                    className={`px-1.5 py-0.5 rounded-[3px] text-[10px] cursor-pointer ${
                      horizon === h ? 'bg-[#18181C] text-[#F4F4F6] font-semibold' : 'text-[#8E8E98]'
                    }`}
                  >
                    {h}
                  </button>
                ))}
              </div>
              <span className="text-[10px] text-[#565660]">
                Bar Close: <strong className="text-[#8E8E98]">{countdownStr}</strong>
              </span>
            </div>
          </div>

          {/* OHLC Telemetry Ribbon (28px) */}
          <div className="h-7 px-3 border-b border-[#242429]/60 flex items-center justify-between text-[11px] font-mono tabular-nums text-[#8E8E98] shrink-0">
            <div className="flex items-center gap-3">
              <span>
                O <strong className="text-[#F4F4F6]">{activeBar.open.toFixed(2)}</strong>
              </span>
              <span>
                H <strong className="text-[#22C55E]">{activeBar.high.toFixed(2)}</strong>
              </span>
              <span>
                L <strong className="text-[#EF4444]">{activeBar.low.toFixed(2)}</strong>
              </span>
              <span>
                C{' '}
                <strong className={barDiff >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}>
                  {activeBar.close.toFixed(2)} ({barDiff >= 0 ? '+' : ''}
                  {barDiffPct.toFixed(2)}%)
                </strong>
              </span>
              <span>
                Vol <strong className="text-[#F4F4F6]">{(activeBar.volume / 1000).toFixed(1)}k</strong>
              </span>
            </div>
            {showIndicators && (
              <div className="hidden sm:flex items-center gap-3 text-[10px]">
                <span className="text-[#EAB308]">EMA9: {activeBar.ema9.toFixed(2)}</span>
                <span className="text-[#8E8E98]">EMA21: {activeBar.ema21.toFixed(2)}</span>
              </div>
            )}
          </div>

          {/* Chart Area: 36px Left Tool Rail + Interactive SVG Candlestick & Volume Canvas + Price Ladder */}
          <div className="flex-1 flex min-h-[380px]">
            {/* Vertical Drawing Tool Rail (36px) */}
            <aside className="w-9 border-r border-[#242429] bg-[#0D0D10] py-2 flex flex-col items-center gap-1.5 shrink-0">
              {[
                { id: 'crosshair' as const, icon: Crosshair, title: 'Crosshair' },
                { id: 'trendline' as const, icon: TrendingUp, title: 'Trendline' },
                { id: 'fib' as const, icon: SlidersHorizontal, title: 'Fib Retracement' },
                { id: 'measure' as const, icon: Ruler, title: 'Price Measure' },
              ].map((tool) => {
                const Icon = tool.icon;
                const active = activeTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    onClick={() => setActiveTool(tool.id)}
                    title={tool.title}
                    className={`w-7 h-7 rounded flex items-center justify-center cursor-pointer ${
                      active ? 'bg-[#18181C] text-[#F4F4F6] border border-[#34343C]' : 'text-[#565660] hover:text-[#8E8E98]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </button>
                );
              })}
              <button
                onClick={() => setHoverIdx(null)}
                title="Reset Focus"
                className="w-7 h-7 rounded flex items-center justify-center text-[#565660] hover:text-[#EF4444] mt-auto cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </aside>

            {/* Candlestick + EMA + Volume SVG Canvas + Right Price Ladder */}
            <div className="flex-1 flex bg-[#09090B] relative overflow-hidden">
              <svg
                viewBox={`0 0 ${chartW} ${chartH}`}
                preserveAspectRatio="none"
                className="w-full h-full select-none"
                onMouseLeave={() => setHoverIdx(null)}
              >
                {/* Horizontal Hairline Grid */}
                {ladderPrices.map((lp, idx) => {
                  const y = priceToY(lp);
                  return (
                    <line
                      key={idx}
                      x1={0}
                      y1={y}
                      x2={chartW}
                      y2={y}
                      stroke="#242429"
                      strokeWidth="1"
                      strokeDasharray="2 3"
                    />
                  );
                })}

                {/* Candles & Volume Bars */}
                {candles.map((bar, i) => {
                  const stepW = chartW / candles.length;
                  const cx = i * stepW + stepW / 2;
                  const bodyW = Math.max(4, stepW * 0.58);
                  const isUp = bar.close >= bar.open;
                  const col = isUp ? '#16A34A' : '#DC2626';
                  const yHigh = priceToY(bar.high);
                  const yLow = priceToY(bar.low);
                  const yOpen = priceToY(bar.open);
                  const yClose = priceToY(bar.close);
                  const top = Math.min(yOpen, yClose);
                  const height = Math.max(2, Math.abs(yClose - yOpen));
                  const vH = (bar.volume / maxVol) * (volZoneH - 8);

                  return (
                    <g key={bar.time} onMouseEnter={() => setHoverIdx(i)} className="cursor-crosshair">
                      {chartStyle !== 'Line' && (
                        <>
                          <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={col} strokeWidth="1.2" />
                          <rect x={cx - bodyW / 2} y={top} width={bodyW} height={height} fill={col} rx="1" />
                        </>
                      )}
                      <rect
                        x={cx - bodyW / 2}
                        y={chartH - vH - 4}
                        width={bodyW}
                        height={vH}
                        fill={isUp ? 'rgba(22, 163, 74, 0.35)' : 'rgba(220, 38, 38, 0.35)'}
                      />
                    </g>
                  );
                })}

                {/* EMA9 & EMA21 Lines */}
                {showIndicators && (
                  <>
                    <polyline
                      fill="none"
                      stroke="#EAB308"
                      strokeWidth="1.5"
                      points={candles
                        .map((b, i) => `${i * (chartW / candles.length) + chartW / candles.length / 2},${priceToY(b.ema9)}`)
                        .join(' ')}
                    />
                    <polyline
                      fill="none"
                      stroke="#8E8E98"
                      strokeWidth="1.3"
                      strokeDasharray="3 2"
                      points={candles
                        .map((b, i) => `${i * (chartW / candles.length) + chartW / candles.length / 2},${priceToY(b.ema21)}`)
                        .join(' ')}
                    />
                  </>
                )}

                {/* Active Spot Reference Line */}
                <line
                  x1={0}
                  y1={priceToY(selectedIndex.spot)}
                  x2={chartW}
                  y2={priceToY(selectedIndex.spot)}
                  stroke="#16A34A"
                  strokeWidth="1"
                  strokeDasharray="4 2"
                />
              </svg>

              {/* Right-Aligned Price Ladder */}
              <div className="w-20 border-l border-[#242429] bg-[#0D0D10] flex flex-col justify-between py-2 px-1.5 text-[10px] font-mono tabular-nums text-[#8E8E98] relative shrink-0">
                {ladderPrices.map((lp, idx) => (
                  <div key={idx} className="text-right">
                    {lp.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </div>
                ))}
                {/* Live Spot Badge Highlight */}
                <div
                  className="absolute right-1 left-1 px-1 py-0.5 rounded bg-[#16A34A] text-[#F4F4F6] font-bold text-right"
                  style={{
                    top: `${Math.min(86, Math.max(8, (priceToY(selectedIndex.spot) / chartH) * 100))}%`,
                  }}
                >
                  {selectedIndex.spot.toFixed(2)}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT 3 COLUMNS: INSTITUTIONAL PAPER DESK */}
        <aside className="xl:col-span-3 bg-[#111114] border border-[#242429] rounded-md p-3 flex flex-col justify-between gap-3 font-mono tabular-nums">
          <div className="space-y-3">
            {/* Header */}
            <div className="flex items-center justify-between pb-2 border-b border-[#242429]">
              <span className="text-[12px] font-bold text-[#F4F4F6] font-sans tracking-tight">
                INSTITUTIONAL PAPER DESK
              </span>
              <span className="px-1.5 py-0.5 rounded bg-[#18181C] border border-[#242429] text-[10px] text-[#8E8E98]">
                SEBI 1-TOUCH
              </span>
            </div>

            {/* Direction Switcher */}
            <div className="grid grid-cols-2 gap-1 bg-[#09090B] p-1 rounded border border-[#242429]">
              <button
                onClick={() => setSide('BUY')}
                className={`py-1.5 rounded-[4px] text-[11px] font-sans cursor-pointer transition-colors ${
                  side === 'BUY' ? 'bg-[#16A34A] text-[#F4F4F6] font-semibold' : 'text-[#8E8E98] hover:text-[#F4F4F6]'
                }`}
              >
                BUY / LONG
              </button>
              <button
                onClick={() => setSide('SELL')}
                className={`py-1.5 rounded-[4px] text-[11px] font-sans cursor-pointer transition-colors ${
                  side === 'SELL' ? 'bg-[#DC2626] text-[#F4F4F6] font-semibold' : 'text-[#8E8E98] hover:text-[#F4F4F6]'
                }`}
              >
                SELL / SHORT
              </button>
            </div>

            {/* Order Matrix: Product + Order Type */}
            <div className="grid grid-cols-2 gap-2">
              <div className="grid grid-cols-2 bg-[#09090B] p-0.5 rounded border border-[#242429]">
                {(['MIS', 'NRML'] as const).map((p) => (
                  <button
                    key={p}
                    onClick={() => setProduct(p)}
                    className={`py-1 rounded-[3px] text-[10px] cursor-pointer ${
                      product === p ? 'bg-[#18181C] text-[#F4F4F6] font-semibold' : 'text-[#8E8E98]'
                    }`}
                  >
                    {p}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-3 bg-[#09090B] p-0.5 rounded border border-[#242429]">
                {(['MARKET', 'LIMIT', 'SL-M'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setOrderType(t)}
                    className={`py-1 rounded-[3px] text-[10px] cursor-pointer ${
                      orderType === t ? 'bg-[#18181C] text-[#F4F4F6] font-semibold' : 'text-[#8E8E98]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Mechanical Lot Stepper */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-[10px]">
                <span className="text-[#565660]">LOTS · {selectedIndex.lotSize} QTY / LOT</span>
                <span className="text-[#F4F4F6] font-semibold">{qty} Qty</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setLots((l) => Math.max(1, l - 1))}
                  className="w-9 h-8 rounded bg-[#18181C] hover:bg-[#242429] border border-[#242429] flex items-center justify-center text-[#F4F4F6] cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <div className="flex-1 h-8 rounded bg-[#09090B] border border-[#242429] flex items-center justify-center text-[13px] font-bold text-[#F4F4F6]">
                  {lots}
                </div>
                <button
                  onClick={() => setLots((l) => Math.min(100, l + 1))}
                  className="w-9 h-8 rounded bg-[#18181C] hover:bg-[#242429] border border-[#242429] flex items-center justify-center text-[#F4F4F6] cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Risk Brackets */}
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-1">
                <span className="text-[10px] text-[#565660] block">SL (PTS)</span>
                <input
                  type="number"
                  min={1}
                  value={slPts}
                  onChange={(e) => setSlPts(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full h-8 px-2.5 rounded bg-[#09090B] border border-[#242429] focus:border-[#34343C] text-[12px] text-[#EF4444] font-semibold outline-none"
                />
              </label>
              <label className="space-y-1">
                <span className="text-[10px] text-[#565660] block">TARGET (PTS)</span>
                <input
                  type="number"
                  min={1}
                  value={targetPts}
                  onChange={(e) => setTargetPts(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full h-8 px-2.5 rounded bg-[#09090B] border border-[#242429] focus:border-[#34343C] text-[12px] text-[#22C55E] font-semibold outline-none"
                />
              </label>
            </div>
          </div>

          {/* Pre-Trade Margin Summary & Execution CTA */}
          <div className="space-y-2.5 pt-2 border-t border-[#242429]">
            <div className="space-y-1.5 text-[11px]">
              <div className="flex justify-between">
                <span className="text-[#8E8E98]">EST. MARGIN REQUIRED</span>
                <span className="text-[#F4F4F6] font-semibold">
                  ₹{estMarginRequired.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8E8E98]">MAX DRAWDOWN (-2% GAP)</span>
                <span className="text-[#EF4444] font-semibold">
                  -₹{maxDrawdownGapInr.toLocaleString('en-IN')} ({maxDrawdownPct.toFixed(2)}%)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#565660]">EST. STATUTORY TAX</span>
                <span className="text-[#8E8E98]">₹{estSttAndGst.toFixed(2)}</span>
              </div>
            </div>

            {orderBanner && (
              <div className="p-2 rounded bg-[#18181C] border border-[#34343C] text-[10px] text-[#F4F4F6]">
                {orderBanner}
              </div>
            )}

            <button
              onClick={handleSubmitOrder}
              className={`w-full py-2.5 rounded text-[12px] font-sans font-semibold tracking-wide text-[#F4F4F6] cursor-pointer transition-colors ${
                side === 'BUY' ? 'bg-[#16A34A] hover:bg-[#15803D]' : 'bg-[#DC2626] hover:bg-[#B91C1C]'
              }`}
            >
              PLACE {side} ORDER · {qty} QTY
            </button>
          </div>
        </aside>
      </main>
    </div>
  );
}
export default AntigravityQuantTerminal;
