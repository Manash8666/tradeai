import { useState, useRef } from 'react';
import {
  Check,
  ChevronDown,
  KeyRound,
  Lock,
  LogOut,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  UserCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { ROLES, type RoleId, useAuthStore } from '../store/authStore';

// ============================================================================
// 1. SIGN-IN AUTH GATE (CREDENTIALS + 6-DIGIT TOTP 2FA)
// ============================================================================

export function SignInGateView() {
  const { email: storedEmail, envMode: storedEnv, signIn } = useAuthStore();
  const [loginStep, setLoginStep] = useState<'CREDENTIALS' | 'TOTP'>('CREDENTIALS');
  const [email, setEmail] = useState(storedEmail);
  const [password, setPassword] = useState('••••••••••••');
  const [envMode, setEnvMode] = useState<'PAPER' | 'LIVE'>(storedEnv);
  const [otp, setOtp] = useState(['4', '8', '2', '9', '1', '0']);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d?$/.test(value)) return;
    const next = [...otp];
    next[index] = value;
    setOtp(next);
    if (value && index < 5) otpRefs.current[index + 1]?.focus();
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F6] flex flex-col justify-between p-6 font-sans antialiased">
      {/* Top Minimal Perimeter Header */}
      <div className="flex items-center justify-between text-xs font-mono text-[#8E8E98] border-b border-[#242429] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded bg-[#18181C] border border-[#242429] flex items-center justify-center text-[#22C55E]">
            <Zap className="w-3.5 h-3.5" />
          </div>
          <span className="font-sans font-bold tracking-wider text-[#F4F4F6]">
            ANTIGRAVITY <span className="text-[#22C55E]">QUANT</span>
          </span>
          <span className="px-1.5 py-0.5 rounded bg-[#18181C] border border-[#242429] text-[10px]">
            2026 HITL
          </span>
        </div>
        <div className="flex items-center gap-4 tabular-nums">
          <span>NSE · BSE · MCX</span>
          <span className="text-[#22C55E]">OMS GATEWAY: READY</span>
        </div>
      </div>

      {/* Centered 400px Obsidian Auth Card */}
      <div className="w-full max-w-[400px] mx-auto bg-[#111114] border border-[#242429] rounded-md p-6 space-y-5">
        <div className="space-y-1 border-b border-[#242429] pb-4">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-mono uppercase tracking-widest text-[#8E8E98]">
              {loginStep === 'CREDENTIALS' ? 'STEP 01 · DESK AUTHENTICATION' : 'STEP 02 · HARDWARE / TOTP 2FA'}
            </span>
            <Lock className="w-3.5 h-3.5 text-[#EAB308]" />
          </div>
          <h1 className="text-base font-semibold text-[#F4F4F6]">
            {loginStep === 'CREDENTIALS' ? 'Operator Sign In' : 'Verify Session Token'}
          </h1>
          <p className="text-xs text-[#8E8E98]">
            {loginStep === 'CREDENTIALS'
              ? 'Authenticate with your institutional desk credentials.'
              : `Enter the 6-digit authenticator code for ${email}`}
          </p>
        </div>

        {loginStep === 'CREDENTIALS' ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setLoginStep('TOTP');
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-[11px] font-mono text-[#8E8E98] mb-1.5">
                OPERATOR EMAIL / DESK ID
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-[#09090B] border border-[#242429] focus:border-[#34343C] rounded px-3 py-2 text-xs font-mono text-[#F4F4F6] focus:outline-none"
              />
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-mono mb-1.5">
                <span className="text-[#8E8E98]">PASSPHRASE</span>
                <button
                  type="button"
                  onClick={() => setLoginStep('TOTP')}
                  className="text-[#8E8E98] hover:text-[#F4F4F6] cursor-pointer"
                >
                  Hardware Key
                </button>
              </div>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-[#09090B] border border-[#242429] focus:border-[#34343C] rounded px-3 py-2 text-xs font-mono text-[#F4F4F6] focus:outline-none"
              />
            </div>

            {/* Execution Perimeter Mode */}
            <div>
              <label className="block text-[11px] font-mono text-[#8E8E98] mb-1.5">
                SESSION ROUTING MODE
              </label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#09090B] border border-[#242429] rounded text-[11px] font-mono">
                <button
                  type="button"
                  onClick={() => setEnvMode('PAPER')}
                  className={`py-1.5 rounded transition cursor-pointer ${
                    envMode === 'PAPER'
                      ? 'bg-[#18181C] text-[#22C55E] border border-[#242429] font-semibold'
                      : 'text-[#8E8E98] hover:text-[#F4F4F6]'
                  }`}
                >
                  PAPER SANDBOX
                </button>
                <button
                  type="button"
                  onClick={() => setEnvMode('LIVE')}
                  className={`py-1.5 rounded transition cursor-pointer ${
                    envMode === 'LIVE'
                      ? 'bg-[#18181C] text-[#EAB308] border border-[#242429] font-semibold'
                      : 'text-[#8E8E98] hover:text-[#F4F4F6]'
                  }`}
                >
                  LIVE DIRECT OMS
                </button>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold text-xs tracking-wide transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>CONTINUE TO 2FA</span>
              <KeyRound className="w-3.5 h-3.5" />
            </button>
          </form>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              await signIn(email, envMode);
              setLoginStep('CREDENTIALS');
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-6 gap-2">
              {otp.map((digit, i) => (
                <input
                  key={i}
                  ref={(el) => {
                    otpRefs.current[i] = el;
                  }}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleOtpChange(i, e.target.value)}
                  className="h-10 text-center bg-[#09090B] border border-[#242429] focus:border-[#22C55E] rounded text-sm font-mono font-bold text-[#F4F4F6] tabular-nums focus:outline-none"
                />
              ))}
            </div>

            <div className="flex items-center justify-between text-[11px] font-mono text-[#8E8E98] bg-[#09090B] border border-[#242429] rounded px-3 py-2">
              <span>TARGET ENV</span>
              <span className={envMode === 'PAPER' ? 'text-[#22C55E]' : 'text-[#EAB308]'}>
                {envMode === 'PAPER' ? 'PAPER DESK · ₹10,00,000' : 'FYERS · FAL33350'}
              </span>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLoginStep('CREDENTIALS')}
                className="px-3 py-2.5 rounded bg-[#18181C] border border-[#242429] text-xs text-[#8E8E98] hover:text-[#F4F4F6] cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                className="flex-1 py-2.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold text-xs tracking-wide transition flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>INITIALIZE WORKSPACE</span>
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Bottom Audit Footer */}
      <div className="flex items-center justify-between text-[11px] font-mono text-[#565660] border-t border-[#242429] pt-4">
        <span>TLS 1.3 · ED25519 SESSION SIGNING</span>
        <span>SEBI ALGO AUDIT LOGGING ENABLED</span>
      </div>
    </div>
  );
}

// ============================================================================
// 2. TERMINAL LOCK OVERLAY (BACKGROUND ENGINE STAYS LIVE)
// ============================================================================

export function TerminalLockOverlay() {
  const { operatorName, currentRole, unlockTerminal, setSignOutModalOpen, setAuthState } = useAuthStore();
  const [pin, setPin] = useState('482910');

  return (
    <div className="fixed inset-0 bg-[#09090B] text-[#F4F4F6] flex items-center justify-center p-4 font-sans z-[100]">
      <div className="w-full max-w-[360px] bg-[#111114] border border-[#242429] rounded-md p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#242429] pb-3">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-[#EAB308]" />
            <span className="text-xs font-mono font-semibold tracking-wider">TERMINAL LOCKED</span>
          </div>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#18181C] border border-[#242429] text-[#22C55E]">
            WS STREAM LIVE
          </span>
        </div>

        <div className="text-xs text-[#8E8E98] space-y-1">
          <p className="text-[#F4F4F6] font-medium">
            {operatorName} ({currentRole})
          </p>
          <p className="font-mono text-[11px] tabular-nums">
            2 active strategies · Neuro Risk Gate armed
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            unlockTerminal();
          }}
          className="space-y-3"
        >
          <input
            type="password"
            placeholder="Enter Desk PIN or 6-digit TOTP"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            autoFocus
            className="w-full bg-[#09090B] border border-[#242429] focus:border-[#34343C] rounded px-3 py-2 text-xs font-mono text-[#F4F4F6] tabular-nums focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setAuthState('SIGNED_OUT');
                setSignOutModalOpen(false);
              }}
              className="px-3 py-2 rounded bg-[#18181C] border border-[#242429] text-xs text-[#EF4444] hover:bg-[#242429]/50 cursor-pointer"
            >
              Sign Out
            </button>
            <button
              type="submit"
              className="flex-1 py-2 rounded bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold cursor-pointer"
            >
              Unlock Desk
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ============================================================================
// 3. TOP-BAR OPERATOR PILL & 320px SESSION DROPDOWN
// ============================================================================

export function OperatorSessionMenu() {
  const {
    operatorName,
    operatorInitials,
    email,
    deskId,
    currentRole,
    brokerRevoked,
    setCurrentRole,
    setRbacModalOpen,
    lockTerminal,
    setSignOutModalOpen,
  } = useAuthStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const activeRoleSpec = ROLES[currentRole];

  return (
    <div className="relative">
      <button
        onClick={() => setMenuOpen((prev) => !prev)}
        className="flex items-center gap-2 px-2 py-1 rounded bg-[#111114] hover:bg-[#18181C] border border-[#242429] text-xs transition cursor-pointer"
      >
        <span className="w-5 h-5 rounded bg-[#18181C] border border-[#34343C] flex items-center justify-center text-[10px] font-mono font-bold text-[#F4F4F6]">
          {operatorInitials}
        </span>
        <div className="text-left leading-none hidden md:block">
          <span className="font-medium text-[#F4F4F6] text-[11px] block">
            {operatorName.split(' ')[0][0]}. {operatorName.split(' ').slice(1).join(' ') || operatorName}
          </span>
          <span className="font-mono text-[9px] text-[#22C55E]">{activeRoleSpec.id}</span>
        </div>
        <ChevronDown className="w-3 h-3 text-[#8E8E98]" />
      </button>

      {menuOpen && (
        <div className="absolute right-0 top-10 w-80 bg-[#111114] border border-[#34343C] rounded-md z-50 divide-y divide-[#242429] text-xs">
          {/* Identity Block */}
          <div className="p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-[#F4F4F6]">{operatorName}</span>
              <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#18181C] border border-[#242429] text-[#22C55E]">
                2FA VERIFIED
              </span>
            </div>
            <p className="text-[11px] font-mono text-[#8E8E98]">{email}</p>
            <div className="pt-1 flex items-center justify-between text-[10px] font-mono text-[#565660] tabular-nums">
              <span>DESK: {deskId}</span>
              <span>SESSION TTL: 07h 42m</span>
            </div>
          </div>

          {/* Broker Handshake Row */}
          <div className="px-3 py-2 flex items-center justify-between text-[11px] font-mono bg-[#09090B]/50">
            <span className="text-[#8E8E98]">FYERS · FAL33350</span>
            <span className={brokerRevoked ? 'text-[#EF4444]' : 'text-[#22C55E]'}>
              {brokerRevoked ? 'TOKEN REVOKED' : 'TOKEN VALID'}
            </span>
          </div>

          {/* Quick Role Switcher */}
          <div className="p-3 space-y-2">
            <div className="flex items-center justify-between text-[10px] font-mono text-[#8E8E98]">
              <span>ACTIVE CLEARANCE ROLE</span>
              <span className="text-[#EAB308]">{activeRoleSpec.clearance}</span>
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(Object.keys(ROLES) as RoleId[]).map((rKey) => (
                <button
                  key={rKey}
                  onClick={() => setCurrentRole(rKey)}
                  className={`px-2 py-1.5 rounded text-left font-mono text-[10px] border transition cursor-pointer ${
                    currentRole === rKey
                      ? 'bg-[#18181C] border-[#22C55E] text-[#F4F4F6]'
                      : 'bg-[#09090B] border-[#242429] text-[#8E8E98] hover:text-[#F4F4F6]'
                  }`}
                >
                  {rKey.replace('_', ' ')}
                </button>
              ))}
            </div>
          </div>

          {/* Governance & Actions */}
          <div className="p-1.5 space-y-0.5">
            <button
              onClick={() => {
                setMenuOpen(false);
                setRbacModalOpen(true);
              }}
              className="w-full px-2.5 py-2 rounded hover:bg-[#18181C] flex items-center justify-between text-[#F4F4F6] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Users className="w-3.5 h-3.5 text-[#8E8E98]" />
                <span>Roles, Permissions &amp; Team Roster</span>
              </span>
              <span className="text-[10px] font-mono text-[#565660]">RBAC</span>
            </button>

            <button
              onClick={() => {
                setMenuOpen(false);
                lockTerminal();
              }}
              className="w-full px-2.5 py-2 rounded hover:bg-[#18181C] flex items-center justify-between text-[#F4F4F6] cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Lock className="w-3.5 h-3.5 text-[#EAB308]" />
                <span>Lock Terminal Screen</span>
              </span>
              <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#09090B] border border-[#242429] text-[#8E8E98]">
                ⌘L
              </kbd>
            </button>

            <button
              onClick={() => {
                setMenuOpen(false);
                setSignOutModalOpen(true);
              }}
              className="w-full px-2.5 py-2 rounded hover:bg-[#18181C] flex items-center gap-2 text-[#EF4444] cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign Out &amp; Revoke Session</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 4. RBAC ROLES, LIVE CAPABILITY MATRIX & TEAM ROSTER MODAL
// ============================================================================

export function RoleGovernanceModal() {
  const {
    rbacModalOpen,
    setRbacModalOpen,
    currentRole,
    setCurrentRole,
    roster,
    updateRosterRole,
  } = useAuthStore();

  if (!rbacModalOpen) return null;
  const activeRoleSpec = ROLES[currentRole];

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-3xl bg-[#111114] border border-[#34343C] rounded-md overflow-hidden">
        <div className="px-4 py-3 border-b border-[#242429] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-[#22C55E]" />
            <span className="text-xs font-mono font-semibold text-[#F4F4F6]">
              DESK OPERATORS &amp; ROLE GOVERNANCE (RBAC)
            </span>
          </div>
          <button onClick={() => setRbacModalOpen(false)} className="text-[#8E8E98] hover:text-[#F4F4F6] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-5 max-h-[80vh] overflow-y-auto">
          {/* Active Role Selector & Live Capability Matrix */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-mono text-[#8E8E98] uppercase">
                LIVE ROLE CAPABILITY MATRIX ({activeRoleSpec.id} · {activeRoleSpec.clearance})
              </span>
              <div className="flex gap-1">
                {(Object.keys(ROLES) as RoleId[]).map((r) => (
                  <button
                    key={r}
                    onClick={() => setCurrentRole(r)}
                    className={`px-2 py-1 rounded text-[10px] font-mono cursor-pointer border ${
                      currentRole === r
                        ? 'bg-[#18181C] border-[#22C55E] text-[#F4F4F6]'
                        : 'bg-[#09090B] border-[#242429] text-[#8E8E98]'
                    }`}
                  >
                    {r.replace('_', ' ')}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 border border-[#242429] rounded bg-[#09090B] divide-y sm:divide-y-0 sm:divide-x divide-[#242429] text-xs font-mono">
              {[
                { label: 'LIVE DIRECT OMS', allowed: activeRoleSpec.permissions.liveOms },
                { label: 'PAPER DESK', allowed: activeRoleSpec.permissions.paperDesk },
                { label: 'DEPLOY STRATEGY', allowed: activeRoleSpec.permissions.deployStrategy },
                { label: 'RISK OVERRIDE', allowed: activeRoleSpec.permissions.riskOverride },
                { label: 'BROKER API KEYS', allowed: activeRoleSpec.permissions.brokerKeys },
                { label: 'SEBI EOD AUDIT', allowed: activeRoleSpec.permissions.sebiAudit },
              ].map((cap) => (
                <div key={cap.label} className="p-2.5 space-y-1.5">
                  <div className="text-[9px] text-[#8E8E98]">{cap.label}</div>
                  <div
                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold ${
                      cap.allowed ? 'bg-[#16A34A]/15 text-[#22C55E]' : 'bg-[#DC2626]/15 text-[#EF4444]'
                    }`}
                  >
                    {cap.allowed ? <Check className="w-3 h-3" /> : <X className="w-3 h-3" />}
                    <span>{cap.allowed ? 'GRANTED' : 'LOCKED'}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Team Roster Table */}
          <div>
            <div className="text-[11px] font-mono text-[#8E8E98] uppercase mb-2">
              TEAM OPERATOR ROSTER
            </div>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#242429] text-[10px] font-mono text-[#8E8E98]">
                  <th className="pb-2">ID</th>
                  <th className="pb-2">OPERATOR</th>
                  <th className="pb-2">ASSIGNED ROLE</th>
                  <th className="pb-2 text-right">STATUS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#242429] font-mono tabular-nums">
                {roster.map((op) => (
                  <tr key={op.id}>
                    <td className="py-2.5 text-[#8E8E98]">{op.id}</td>
                    <td className="py-2.5 font-sans">
                      <div className="font-medium text-[#F4F4F6]">{op.name}</div>
                      <div className="text-[11px] font-mono text-[#565660]">{op.email}</div>
                    </td>
                    <td className="py-2.5">
                      <select
                        value={op.role}
                        onChange={(e) => updateRosterRole(op.id, e.target.value as RoleId)}
                        className="bg-[#09090B] border border-[#242429] rounded px-2 py-1 text-[11px] text-[#F4F4F6] focus:outline-none"
                      >
                        {(Object.keys(ROLES) as RoleId[]).map((r) => (
                          <option key={r} value={r}>
                            {r}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2.5 text-right">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] ${
                          op.status === 'ACTIVE'
                            ? 'bg-[#16A34A]/15 text-[#22C55E]'
                            : 'bg-[#18181C] text-[#8E8E98]'
                        }`}
                      >
                        {op.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="px-4 py-3 border-t border-[#242429] bg-[#0D0D10] flex justify-end">
          <button
            onClick={() => setRbacModalOpen(false)}
            className="px-4 py-1.5 rounded bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold cursor-pointer"
          >
            Save Access Policy
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 5. SAFE SIGN-OUT & BROKER TOKEN REVOCATION MODAL
// ============================================================================

export function SignOutConfirmModal() {
  const { signOutModalOpen, setSignOutModalOpen, signOut } = useAuthStore();
  const [revokeBroker, setRevokeBroker] = useState(true);

  if (!signOutModalOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/80 flex items-center justify-center p-4 z-50">
      <div className="w-full max-w-md bg-[#111114] border border-[#34343C] rounded-md p-5 space-y-4">
        <div className="flex items-center gap-2 text-[#EF4444]">
          <ShieldAlert className="w-4 h-4" />
          <h2 className="text-xs font-mono font-semibold uppercase tracking-wider">
            CONFIRM OPERATOR SIGN OUT
          </h2>
        </div>

        <p className="text-xs text-[#8E8E98] leading-relaxed">
          Signing out will terminate your local terminal JWT and disconnect live market WebSockets. Automated server-side bracket orders remain protected by the Neuro Risk Gate.
        </p>

        <label className="flex items-center gap-2.5 p-2.5 rounded bg-[#09090B] border border-[#242429] text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={revokeBroker}
            onChange={(e) => setRevokeBroker(e.target.checked)}
            className="accent-[#16A34A]"
          />
          <span className="text-[#F4F4F6]">
            Also revoke <span className="font-mono text-[#EAB308]">FYERS (FAL33350)</span> OAuth session token
          </span>
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={() => setSignOutModalOpen(false)}
            className="px-3 py-2 rounded bg-[#18181C] border border-[#242429] text-xs text-[#8E8E98] hover:text-[#F4F4F6] cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => signOut(revokeBroker)}
            className="px-4 py-2 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Sign Out Now</span>
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// STANDALONE PREVIEW SHELL (DEFAULT EXPORT)
// ============================================================================

export default function AntigravityAuthSystem() {
  const { authState, currentRole, setRbacModalOpen, lockTerminal, setSignOutModalOpen } = useAuthStore();
  const activeRoleSpec = ROLES[currentRole];

  if (authState === 'SIGNED_OUT') {
    return <SignInGateView />;
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-[#F4F4F6] font-sans antialiased">
      {authState === 'LOCKED' && <TerminalLockOverlay />}
      <header className="h-11 px-4 bg-[#0D0D10] border-b border-[#242429] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-6 h-6 rounded bg-[#18181C] border border-[#242429] flex items-center justify-center text-[#22C55E]">
            <Zap className="w-3.5 h-3.5" />
          </div>
          <span className="font-bold tracking-wider text-xs">
            ANTIGRAVITY <span className="text-[#22C55E]">QUANT</span>
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#18181C] border border-[#242429] text-[#8E8E98]">
            RBAC &amp; SESSION SHELL
          </span>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded bg-[#111114] border border-[#242429] text-[11px] font-mono tabular-nums">
            <span className="text-[#8E8E98]">FYERS</span>
            <span className="text-[#EAB308]">FAL33350</span>
            <span className="text-[#22C55E]">18.5ms</span>
          </div>
          <OperatorSessionMenu />
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-6">
        <div className="bg-[#111114] border border-[#242429] rounded-md p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#22C55E]" />
              <span className="text-xs font-mono uppercase tracking-wider text-[#8E8E98]">
                ACTIVE RBAC ENFORCEMENT PROFILE
              </span>
            </div>
            <p className="text-sm font-semibold text-[#F4F4F6]">
              Signed in as <span className="font-mono text-[#22C55E]">{activeRoleSpec.id}</span> ({activeRoleSpec.clearance})
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setRbacModalOpen(true)}
              className="px-3 py-1.5 rounded bg-[#18181C] hover:bg-[#242429] border border-[#242429] text-xs font-medium cursor-pointer"
            >
              Open RBAC Matrix
            </button>
            <button
              onClick={lockTerminal}
              className="px-3 py-1.5 rounded bg-[#18181C] hover:bg-[#242429] border border-[#242429] text-xs font-medium text-[#EAB308] cursor-pointer"
            >
              Test Lock Screen
            </button>
            <button
              onClick={() => setSignOutModalOpen(true)}
              className="px-3 py-1.5 rounded bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
            >
              Test Sign Out
            </button>
          </div>
        </div>
      </main>

      <RoleGovernanceModal />
      <SignOutConfirmModal />
    </div>
  );
}
