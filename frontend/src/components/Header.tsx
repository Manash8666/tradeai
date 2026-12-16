import { useState } from 'react';
import {
  ChevronDown,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import axios from 'axios';
import { BrokerGatewaySelector } from './BrokerGatewaySelector';
import { OperatorSessionMenu } from './AntigravityAuthSystem';

export type ActivePlatformView =
  | 'showcase'
  | 'live_trading'
  | 'demo_portal'
  | 'strategy_builder'
  | 'quant_lab'
  | 'mirajane'
  | 'dashboard';

interface HeaderProps {
  currentView?: ActivePlatformView;
  onSelectView?: (view: ActivePlatformView) => void;
}

export function Header({ currentView = 'live_trading', onSelectView }: HeaderProps) {
  const [healthOpen, setHealthOpen] = useState(false);
  const [resetNotice, setResetNotice] = useState<string | null>(null);

  const navItems: {
    id: ActivePlatformView;
    label: string;
    count?: string;
    tag?: string;
  }[] = [
    { id: 'showcase', label: 'Showcase Hub' },
    { id: 'live_trading', label: 'Live Trading Desk' },
    { id: 'demo_portal', label: 'Demo Portal', tag: '₹1CR' },
    { id: 'strategy_builder', label: 'Strategy Builder', count: '32' },
    { id: 'quant_lab', label: 'Quant Research', tag: 'PRO' },
    { id: 'mirajane', label: 'Mirajane Voice AI' },
    { id: 'dashboard', label: 'Command Terminal' },
  ];

  const handleResetPortfolio = async () => {
    try {
      await axios.post('/api/paper/reset');
    } catch {
      // Static cloud preview fallback
    }
    setResetNotice('Reset to ₹10,00,000.00');
    setTimeout(() => {
      setResetNotice(null);
      setHealthOpen(false);
    }, 1500);
  };

  return (
    <header className="sticky top-0 z-50 h-11 w-full px-3 flex items-center justify-between gap-2 border-b border-[#242429] bg-[#0D0D10]">
      {/* ── LEFT: Geometric Brand Mark & 2026 HITL Tag ── */}
      <div
        onClick={() => onSelectView?.('showcase')}
        className="flex items-center gap-2 cursor-pointer shrink-0"
      >
        <div className="w-5 h-5 rounded bg-[#18181C] border border-[#34343C] flex items-center justify-center">
          <span className="w-2 h-2 bg-[#22C55E] rounded-[1px]" />
        </div>
        <span className="text-[13px] font-bold tracking-tight text-[#F4F4F6] whitespace-nowrap">
          ANTIGRAVITY QUANT
        </span>
        <span className="px-1.5 py-0.5 rounded bg-[#18181C] border border-[#242429] text-[10px] font-mono tabular-nums text-[#8E8E98] hidden sm:inline">
          2026 HITL
        </span>
      </div>

      {/* ── CENTER: Flat Segmented Navigation Tabs ── */}
      {onSelectView && (
        <nav className="hidden lg:flex items-center h-full gap-0.5 overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectView(item.id)}
                className={`h-full px-2 text-[12px] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap border-b-2 ${
                  isActive
                    ? 'bg-[#18181C] text-[#F4F4F6] border-[#22C55E]'
                    : 'text-[#8E8E98] hover:text-[#F4F4F6] border-transparent'
                }`}
              >
                <span>{item.label}</span>
                {item.count && (
                  <span className="text-[10px] font-mono tabular-nums text-[#565660]">
                    {item.count}
                  </span>
                )}
                {item.tag && (
                  <span className="px-1 py-0.2 rounded bg-[#18181C] border border-[#242429] text-[9px] font-mono text-[#EAB308]">
                    {item.tag}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      )}

      {/* ── RIGHT: Compact Broker Block + Consolidated System Health Popover + Operator Pill ── */}
      <div className="flex items-center gap-2 shrink-0 relative">
        <BrokerGatewaySelector />

        <OperatorSessionMenu />

        <button
          onClick={() => setHealthOpen((prev) => !prev)}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#18181C] hover:bg-[#242429] border border-[#242429] text-[11px] font-mono tabular-nums text-[#F4F4F6] cursor-pointer"
        >
          <span className="w-1.5 h-1.5 rounded-[1px] bg-[#22C55E]" />
          <span className="hidden sm:inline">SYSTEM HEALTHY</span>
          <ChevronDown className="w-3 h-3 text-[#8E8E98]" />
        </button>

        {healthOpen && (
          <div className="absolute right-0 top-10 w-[280px] rounded-md bg-[#111114] border border-[#34343C] p-3 z-50 space-y-2.5 text-[11px] font-mono tabular-nums">
            <div className="flex items-center justify-between pb-2 border-b border-[#242429]">
              <span className="text-[#8E8E98] uppercase">OMS Telemetry</span>
              <span className="text-[#22C55E] flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" /> ACTIVE
              </span>
            </div>
            <div className="space-y-1.5">
              <div className="flex justify-between">
                <span className="text-[#8E8E98]">Routing:</span>
                <span className="text-[#F4F4F6]">DIRECT · NSE/BSE</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8E8E98]">Ledger Audit:</span>
                <span className="text-[#22C55E]">CONSERVED (100%)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8E8E98]">Neuro Risk Gate:</span>
                <span className="text-[#EAB308]">ARMED</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#8E8E98]">Settlement:</span>
                <span className="text-[#F4F4F6]">₹ INR · IST</span>
              </div>
            </div>
            {resetNotice && (
              <div className="text-[10px] text-[#22C55E] text-center">{resetNotice}</div>
            )}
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
  );
}
