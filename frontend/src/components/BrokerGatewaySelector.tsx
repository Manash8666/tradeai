import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ChevronDown, Check, Zap, AlertCircle } from 'lucide-react';
import axios from 'axios';

export interface BrokerStatus {
  broker_id: string;
  name: string;
  connected: boolean;
  latency_ms: number;
  features: string[];
  rate_limit_per_sec: number;
  static_ip_compliant: boolean;
  is_active?: boolean;
  client_id?: string;
  account_name?: string;
}

const DEFAULT_BROKERS: BrokerStatus[] = [
  {
    broker_id: 'FYERS',
    name: 'FYERS Trading API v3',
    connected: true,
    is_active: true,
    latency_ms: 18.5,
    features: ['REST API v3', 'L2 WebSockets'],
    rate_limit_per_sec: 10,
    static_ip_compliant: true,
    client_id: 'FAL33350',
    account_name: 'MANASH RANJAN DASH',
  },
  {
    broker_id: 'PAPER',
    name: 'Antigravity Institutional Simulator',
    connected: true,
    is_active: false,
    latency_ms: 0.15,
    features: ['Zero Risk', 'Full SEBI Ledger'],
    rate_limit_per_sec: 1000,
    static_ip_compliant: true,
  },
];

export function BrokerGatewaySelector() {
  const [brokers, setBrokers] = useState<BrokerStatus[]>(DEFAULT_BROKERS);
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [selectedBroker, setSelectedBroker] = useState<BrokerStatus | null>(DEFAULT_BROKERS[0]);

  const fetchBrokers = async () => {
    try {
      const res = await axios.get<BrokerStatus[]>('/api/hft/brokers');
      if (Array.isArray(res.data) && res.data.length > 0) {
        setBrokers(res.data);
        const active = res.data.find((b) => b.is_active);
        if (active) setSelectedBroker(active);
      } else {
        setBrokers(DEFAULT_BROKERS);
      }
    } catch {
      setBrokers(DEFAULT_BROKERS);
      setSelectedBroker(DEFAULT_BROKERS[0]);
    }
  };

  useEffect(() => {
    fetchBrokers();
    const interval = setInterval(fetchBrokers, 8000);
    return () => clearInterval(interval);
  }, []);

  const switchBroker = async (brokerId: string) => {
    setLoading(true);
    try {
      await axios.post(`/api/hft/brokers/select?broker_id=${brokerId}`);
      await fetchBrokers();
    } catch (err) {
      console.error('Failed to switch broker', err);
    } finally {
      setLoading(false);
      setIsOpen(false);
    }
  };

  const active = selectedBroker || brokers.find((b) => b.is_active) || brokers[0];

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#111114] hover:bg-[#18181C] border border-[#242429] cursor-pointer text-[11px] font-mono tabular-nums"
      >
        <span className="font-semibold text-[#EAB308]">
          {active ? active.name.split(' ')[0] : 'ROUTING'}
        </span>
        {active && active.client_id && (
          <>
            <span className="text-[#565660] hidden sm:inline">·</span>
            <span className="text-[#F4F4F6] hidden sm:inline">{active.client_id}</span>
          </>
        )}
        {active && (
          <>
            <span className="text-[#565660]">·</span>
            <span className={active.latency_ms < 25 ? 'text-[#22C55E]' : 'text-[#EAB308]'}>
              {active.latency_ms.toFixed(1)}ms
            </span>
          </>
        )}
        <ChevronDown
          className={`w-3 h-3 text-[#8E8E98] transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 2 }}
            transition={{ duration: 0.12 }}
            className="absolute right-0 mt-1.5 w-72 rounded-md bg-[#111114] border border-[#34343C] p-2 z-50"
          >
            <div className="px-2 py-1.5 border-b border-[#242429] flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase tracking-wider text-[#8E8E98] font-semibold">
                Order Execution Gateway
              </span>
              <span className="text-[9px] font-mono text-[#22C55E] flex items-center gap-1">
                <Zap className="w-2.5 h-2.5" />
                Live OMS
              </span>
            </div>

            <div className="py-1 space-y-1">
              {Array.isArray(brokers) && brokers.map((broker) => {
                const isSelected = broker.broker_id === active?.broker_id;
                return (
                  <button
                    key={broker.broker_id}
                    disabled={loading}
                    onClick={() => switchBroker(broker.broker_id)}
                    className={`w-full text-left px-2.5 py-2 rounded flex items-center justify-between cursor-pointer ${
                      isSelected
                        ? 'bg-[#18181C] border border-[#34343C]'
                        : 'hover:bg-[#18181C]/60 border border-transparent'
                    }`}
                  >
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-[#F4F4F6]">
                          {broker.name}
                        </span>
                        {broker.broker_id === 'FYERS' && broker.connected && (
                          <span className="text-[8px] font-mono px-1 py-0.2 rounded bg-[#16A34A]/15 text-[#22C55E] border border-[#16A34A]/30">
                            LIVE
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5 text-[10px] font-mono tabular-nums text-[#8E8E98]">
                        {broker.client_id ? (
                          <span className="text-[#EAB308] font-semibold">{broker.client_id} ({broker.account_name?.split(' ')[0]})</span>
                        ) : (
                          <span>Latency: {broker.latency_ms.toFixed(1)}ms</span>
                        )}
                        <span>·</span>
                        <span>Cap: {broker.rate_limit_per_sec}/s</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                      ) : (
                        <span className={`w-1.5 h-1.5 rounded-[1px] ${broker.connected ? 'bg-[#22C55E]/60' : 'bg-[#565660]'}`} />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="mt-1 pt-1.5 border-t border-[#242429] px-2 py-1 flex items-center gap-1.5 text-[9px] font-mono text-[#565660]">
              <AlertCircle className="w-3 h-3 text-[#8E8E98] shrink-0" />
              <span>Route switching applies immediately to next order.</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
