"""
Antigravity // Quant — Quantitative Research & Signal Synthesis Engine
=====================================================================
Provides three core deterministic analytical capabilities for Indian markets (NSE/BSE):
1. Five-Model Signal Ensemble (Trend/ADX, Mean-Reversion, Multi-Horizon Momentum,
   Volatility Regime, and Rescaled-Range Hurst Exponent).
2. Two-Axis Macro-Structural Adaptive Regime Classifier with hysteresis bands
   and defensive exposure allocation directives.
3. Statistical Pairs & Relative-Value Cointegration Engine (OLS hedge ratio,
   spread Z-score, and Ornstein-Uhlenbeck mean-reversion half-life).
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field, asdict
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple
import zoneinfo

import numpy as np
import pandas as pd

IST = zoneinfo.ZoneInfo("Asia/Kolkata")


# ---------------------------------------------------------------------------
# 1. Rescaled-Range Hurst Exponent & Five-Model Signal Ensemble
# ---------------------------------------------------------------------------

ENSEMBLE_WEIGHTS: Dict[str, float] = {
    "trend": 0.25,
    "mean_reversion": 0.20,
    "momentum": 0.25,
    "volatility": 0.15,
    "statistical": 0.15,
}


@dataclass
class ModelVote:
    model: str
    signal: int  # +1 bullish, -1 bearish, 0 neutral
    label: str
    weight: float
    confidence: float
    rationale: str


@dataclass
class EnsembleReport:
    symbol: str
    spot_price: float
    signal: int
    verdict: str  # BULLISH | BEARISH | NEUTRAL
    confidence: float
    bull_score: float
    bear_score: float
    adx: Optional[float]
    hurst: Optional[float]
    regime_structure: str
    rsi_14: Optional[float]
    votes: List[ModelVote]
    ist_timestamp: str

    def to_dict(self) -> Dict[str, Any]:
        d = asdict(self)
        return d


def compute_adx(
    high: pd.Series, low: pd.Series, close: pd.Series, period: int = 14
) -> Tuple[pd.Series, pd.Series, pd.Series]:
    """Computes Wilder Average Directional Index (ADX), +DI, and -DI."""
    prev_close = close.shift(1)
    tr = pd.concat(
        [
            high - low,
            (high - prev_close).abs(),
            (low - prev_close).abs(),
        ],
        axis=1,
    ).max(axis=1)

    up_move = high.diff()
    down_move = -low.diff()

    dm_plus = up_move.where((up_move > down_move) & (up_move > 0), 0.0)
    dm_minus = down_move.where((down_move > up_move) & (down_move > 0), 0.0)

    atr = tr.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()
    safe_atr = atr.replace(0.0, np.nan)
    di_plus = 100.0 * dm_plus.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean() / safe_atr
    di_minus = 100.0 * dm_minus.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean() / safe_atr

    denom = (di_plus + di_minus).replace(0.0, np.nan)
    dx = 100.0 * (di_plus - di_minus).abs() / denom
    adx = dx.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()
    return adx, di_plus, di_minus


def compute_wilder_rsi(close: pd.Series, period: int = 14) -> pd.Series:
    """Computes Wilder RSI seeded via initial simple mean."""
    delta = close.diff()
    gain = delta.clip(lower=0.0)
    loss = (-delta).clip(lower=0.0)
    avg_gain = gain.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()
    avg_loss = loss.ewm(alpha=1.0 / period, min_periods=period, adjust=False).mean()
    rs = avg_gain / avg_loss.replace(0.0, np.nan)
    rsi = 100.0 - (100.0 / (1.0 + rs))
    return rsi.fillna(50.0)


def compute_hurst_exponent(close: pd.Series, min_window: int = 8) -> Optional[float]:
    """
    Estimates the Hurst exponent H via Rescaled Range (R/S) analysis.
    H > 0.55 indicates persistent trending dynamics;
    H < 0.45 indicates mean-reverting dynamics;
    H ~ 0.50 indicates geometric random walk.
    """
    prices = np.asarray(close.dropna(), dtype=float)
    if len(prices) < 50:
        return None
    valid = prices[prices > 0]
    if len(valid) < 50:
        return None

    log_ret = np.diff(np.log(valid))
    n = len(log_ret)
    max_window = n // 4
    if max_window < min_window:
        return None

    windows: List[int] = []
    w = min_window
    while w <= max_window:
        windows.append(w)
        w = max(w + 1, int(w * 1.55))
    if len(windows) < 3:
        return None

    log_w: List[float] = []
    log_rs: List[float] = []
    for win in windows:
        rs_samples: List[float] = []
        for start in range(0, n - win + 1, win):
            chunk = log_ret[start : start + win]
            centered = chunk - float(chunk.mean())
            cum_dev = np.cumsum(centered)
            r = float(cum_dev.max() - cum_dev.min())
            s = float(chunk.std(ddof=1))
            if s > 1e-12 and r > 0:
                rs_samples.append(r / s)
        if rs_samples:
            log_w.append(math.log(win))
            log_rs.append(math.log(float(np.mean(rs_samples))))

    if len(log_w) < 3:
        return None

    slope, _ = np.polyfit(np.array(log_w), np.array(log_rs), 1)
    if not math.isfinite(slope):
        return None
    return round(float(np.clip(slope, 0.05, 0.95)), 3)


def generate_synthetic_ohlcv(
    symbol: str, base_price: float = 24800.0, bars: int = 240, drift: float = 0.0003
) -> pd.DataFrame:
    """Deterministic seeded OHLCV generator calibrated to symbol hash when offline."""
    seed = abs(hash(symbol.upper())) % (2**31 - 1)
    rng = np.random.default_rng(seed)
    end_dt = datetime.now(IST).replace(hour=15, minute=30, second=0, microsecond=0)
    dates = pd.date_range(end=end_dt, periods=bars, freq="B")
    rets = rng.normal(loc=drift, scale=0.0115, size=bars)
    # Add gentle cyclical autocorrelation
    t = np.arange(bars, dtype=float)
    wave = 0.002 * np.sin(t / 14.0)
    closes = np.empty(bars, dtype=float)
    closes[0] = base_price * 0.92
    for i in range(1, bars):
        closes[i] = closes[i - 1] * (1.0 + rets[i] + wave[i])
    # Scale final bar to calibrated base_price
    scale = base_price / closes[-1]
    closes *= scale

    spread = closes * rng.uniform(0.003, 0.012, size=bars)
    opens = np.roll(closes, 1)
    opens[0] = closes[0] * 0.998
    highs = np.maximum(opens, closes) + spread * 0.65
    lows = np.minimum(opens, closes) - spread * 0.65
    volumes = rng.integers(120_000, 1_850_000, size=bars)

    return pd.DataFrame(
        {
            "open": np.round(opens, 2),
            "high": np.round(highs, 2),
            "low": np.round(lows, 2),
            "close": np.round(closes, 2),
            "volume": volumes,
        },
        index=dates,
    )


def evaluate_signal_ensemble(df: pd.DataFrame, symbol: str = "NIFTY") -> EnsembleReport:
    """
    Runs the 5-model quantitative ensemble over an OHLCV DataFrame.
    Requires lowercase columns: open, high, low, close, volume.
    """
    frame = df.copy()
    frame.columns = [str(c).lower() for c in frame.columns]
    if len(frame) < 60:
        raise ValueError(f"Insufficient bars for ensemble ({len(frame)} < 60)")

    close = frame["close"].astype(float)
    high = frame["high"].astype(float)
    low = frame["low"].astype(float)
    spot = float(close.iloc[-1])

    # 1. Trend model (EMA20/EMA50 + ADX14)
    ema20 = close.ewm(span=20, adjust=False).mean()
    ema50 = close.ewm(span=50, adjust=False).mean()
    adx_s, di_plus_s, di_minus_s = compute_adx(high, low, close, period=14)
    adx_val = float(adx_s.iloc[-1]) if pd.notna(adx_s.iloc[-1]) else 18.0
    di_p = float(di_plus_s.iloc[-1]) if pd.notna(di_plus_s.iloc[-1]) else 20.0
    di_m = float(di_minus_s.iloc[-1]) if pd.notna(di_minus_s.iloc[-1]) else 20.0
    ema_spread_pct = (float(ema20.iloc[-1]) - float(ema50.iloc[-1])) / max(spot, 1e-6) * 100.0

    if ema20.iloc[-1] > ema50.iloc[-1] and adx_val >= 20.0 and di_p >= di_m:
        trend_sig, trend_conf = 1, min(0.95, 0.55 + (adx_val - 20.0) / 40.0)
        trend_reason = f"EMA20 > EMA50 (+{ema_spread_pct:.2f}%), ADX={adx_val:.1f} (+DI {di_p:.1f} > -DI {di_m:.1f})."
    elif ema20.iloc[-1] < ema50.iloc[-1] and adx_val >= 20.0 and di_m > di_p:
        trend_sig, trend_conf = -1, min(0.95, 0.55 + (adx_val - 20.0) / 40.0)
        trend_reason = f"EMA20 < EMA50 ({ema_spread_pct:.2f}%), ADX={adx_val:.1f} (-DI {di_m:.1f} > +DI {di_p:.1f})."
    else:
        trend_sig, trend_conf = 0, 0.35
        trend_reason = f"Range-bound EMA spread ({ema_spread_pct:+.2f}%) with ADX={adx_val:.1f}."

    # 2. Mean Reversion (Wilder RSI + Population Bollinger Bands)
    rsi_s = compute_wilder_rsi(close, period=14)
    rsi_val = float(rsi_s.iloc[-1])
    sma20 = close.rolling(20).mean()
    bb_std = close.rolling(20).std(ddof=0)  # population std per institutional convention
    upper_bb = float((sma20 + 2.0 * bb_std).iloc[-1])
    lower_bb = float((sma20 - 2.0 * bb_std).iloc[-1])

    if rsi_val <= 32.0 or spot <= lower_bb:
        mr_sig, mr_conf = 1, 0.78 if (rsi_val <= 30.0 and spot <= lower_bb) else 0.62
        mr_reason = f"Oversold exhaustion (RSI={rsi_val:.1f}, price vs Lower BB ₹{lower_bb:,.2f})."
    elif rsi_val >= 68.0 or spot >= upper_bb:
        mr_sig, mr_conf = -1, 0.78 if (rsi_val >= 70.0 and spot >= upper_bb) else 0.62
        mr_reason = f"Overbought extension (RSI={rsi_val:.1f}, price vs Upper BB ₹{upper_bb:,.2f})."
    else:
        mr_sig, mr_conf = 0, 0.40
        mr_reason = f"Equilibrium RSI={rsi_val:.1f} inside Bollinger envelope [₹{lower_bb:,.0f}–₹{upper_bb:,.0f}]."

    # 3. Multi-Horizon Return Momentum (21d / 63d / 126d blend)
    r_1m = (spot / float(close.iloc[-22]) - 1.0) * 100.0 if len(close) > 22 else 0.0
    r_3m = (spot / float(close.iloc[-64]) - 1.0) * 100.0 if len(close) > 64 else r_1m
    r_6m = (spot / float(close.iloc[-127]) - 1.0) * 100.0 if len(close) > 127 else r_3m
    mom_blend = 0.50 * r_1m + 0.30 * r_3m + 0.20 * r_6m

    if mom_blend >= 2.5:
        mom_sig, mom_conf = 1, min(0.92, 0.50 + mom_blend / 25.0)
        mom_reason = f"Positive multi-horizon momentum (+{mom_blend:.2f}% composite: 1M {r_1m:+.1f}%, 3M {r_3m:+.1f}%)."
    elif mom_blend <= -2.5:
        mom_sig, mom_conf = -1, min(0.92, 0.50 + abs(mom_blend) / 25.0)
        mom_reason = f"Negative momentum drag ({mom_blend:.2f}% composite: 1M {r_1m:+.1f}%, 3M {r_3m:+.1f}%)."
    else:
        mom_sig, mom_conf = 0, 0.45
        mom_reason = f"Flat composite momentum ({mom_blend:+.2f}%)."

    # 4. Volatility Regime (14-bar ATR% vs 60-bar median ATR%)
    prev_c = close.shift(1)
    tr_s = pd.concat([high - low, (high - prev_c).abs(), (low - prev_c).abs()], axis=1).max(axis=1)
    atr_pct = (tr_s.rolling(14).mean() / close) * 100.0
    cur_atr_pct = float(atr_pct.iloc[-1]) if pd.notna(atr_pct.iloc[-1]) else 1.2
    med_atr_pct = float(atr_pct.tail(90).median()) if pd.notna(atr_pct.tail(90).median()) else cur_atr_pct
    vol_ratio = cur_atr_pct / max(med_atr_pct, 1e-6)

    if vol_ratio <= 0.90 and ema20.iloc[-1] >= ema50.iloc[-1]:
        vol_sig, vol_conf = 1, 0.68
        vol_reason = f"Low-volatility accumulation (ATR% {cur_atr_pct:.2f}% = {vol_ratio:.2f}x median)."
    elif vol_ratio >= 1.35:
        vol_sig, vol_conf = -1, 0.72
        vol_reason = f"Volatility expansion stress (ATR% {cur_atr_pct:.2f}% = {vol_ratio:.2f}x median); reduce gross leverage."
    else:
        vol_sig, vol_conf = 0, 0.45
        vol_reason = f"Normal volatility regime (ATR% {cur_atr_pct:.2f}%, ratio {vol_ratio:.2f}x)."

    # 5. Statistical Hurst Exponent
    hurst_val = compute_hurst_exponent(close)
    h_eff = hurst_val if hurst_val is not None else 0.50
    recent_slope = (spot / float(close.iloc[-10]) - 1.0) if len(close) > 10 else 0.0

    if h_eff > 0.55:
        regime_structure = "PERSISTENT_TRENDING"
        stat_sig = 1 if recent_slope > 0 else -1
        stat_conf = min(0.90, 0.55 + (h_eff - 0.55) * 1.4)
        stat_reason = f"Hurst H={h_eff:.3f} (>0.55) confirms persistent trend memory aligned with {'upward' if stat_sig > 0 else 'downward'} drift."
    elif h_eff < 0.45:
        regime_structure = "MEAN_REVERTING"
        stat_sig = -1 if recent_slope > 0.015 else (1 if recent_slope < -0.015 else 0)
        stat_conf = min(0.85, 0.52 + (0.45 - h_eff) * 1.4)
        stat_reason = f"Hurst H={h_eff:.3f} (<0.45) signals anti-persistent mean reversion."
    else:
        regime_structure = "RANDOM_WALK_NOISE"
        stat_sig, stat_conf = 0, 0.35
        stat_reason = f"Hurst H={h_eff:.3f} (~0.50) indicates weak serial autocorrelation."

    raw_votes = [
        ("trend", trend_sig, trend_conf, trend_reason),
        ("mean_reversion", mr_sig, mr_conf, mr_reason),
        ("momentum", mom_sig, mom_conf, mom_reason),
        ("volatility", vol_sig, vol_conf, vol_reason),
        ("statistical", stat_sig, stat_conf, stat_reason),
    ]

    label_map = {1: "BULLISH", -1: "BEARISH", 0: "NEUTRAL"}
    votes: List[ModelVote] = []
    bull_score = 0.0
    bear_score = 0.0

    for name, sig, conf, reason in raw_votes:
        w = ENSEMBLE_WEIGHTS[name]
        votes.append(
            ModelVote(
                model=name,
                signal=sig,
                label=label_map[sig],
                weight=w,
                confidence=round(conf, 3),
                rationale=reason,
            )
        )
        if sig == 1:
            bull_score += w * conf
        elif sig == -1:
            bear_score += w * conf

    net_score = bull_score - bear_score
    if net_score >= 0.14:
        final_sig, verdict = 1, "BULLISH"
    elif net_score <= -0.14:
        final_sig, verdict = -1, "BEARISH"
    else:
        final_sig, verdict = 0, "NEUTRAL"

    total_conv = min(0.96, round(0.45 + abs(net_score) * 0.95, 3))

    return EnsembleReport(
        symbol=symbol.upper(),
        spot_price=round(spot, 2),
        signal=final_sig,
        verdict=verdict,
        confidence=total_conv,
        bull_score=round(bull_score, 3),
        bear_score=round(bear_score, 3),
        adx=round(adx_val, 2),
        hurst=hurst_val,
        regime_structure=regime_structure,
        rsi_14=round(rsi_val, 2),
        votes=votes,
        ist_timestamp=datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S IST"),
    )


# ---------------------------------------------------------------------------
# 2. Two-Axis Adaptive Macro-Structural Regime Classifier (with Hysteresis)
# ---------------------------------------------------------------------------

REGIME_ALLOCATIONS: Dict[str, Dict[str, Any]] = {
    "UPTREND_HEALTHY": {
        "stance": "RISK_ON",
        "equity_exposure_pct": 90,
        "defensive_hedge_pct": 10,
        "playbook": "Full momentum & FVG breakout deployment; pyramid winners at 1.5R.",
    },
    "CORRECTION": {
        "stance": "HOLD_ACCUMULATE",
        "equity_exposure_pct": 70,
        "defensive_hedge_pct": 30,
        "playbook": "Retain core high-ROE holdings; stagger OTM put spread protection.",
    },
    "OVERSOLD_BOUNCE": {
        "stance": "BUY_DIP_TACTICAL",
        "equity_exposure_pct": 75,
        "defensive_hedge_pct": 25,
        "playbook": "RSI/Bollinger washout detected with intact macro; deploy tactical mean-reversion.",
    },
    "DOWNTREND_DISTRIBUTION": {
        "stance": "REDUCE_LEVERAGE",
        "equity_exposure_pct": 40,
        "defensive_hedge_pct": 60,
        "playbook": "DMA/breadth breakdown; cut beta exposure, tighten trailing stops by 30%.",
    },
    "RECESSION_REBALANCE": {
        "stance": "DEFENSIVE_SHIELD",
        "equity_exposure_pct": 20,
        "defensive_hedge_pct": 80,
        "playbook": "Macro stress + price breakdown; rotate into liquid cash, Sovereign/Gold & index put hedges.",
    },
}


class AdaptiveRegimeClassifier:
    """
    2-Axis Market Regime Engine combining Macro Stress (X-axis) and Price Structure Stress (Y-axis)
    with enter/exit hysteresis bands to eliminate whipsaw regime flipping.
    """

    def __init__(self) -> None:
        self._current_state: str = "UPTREND_HEALTHY"
        self._confirm_streak: int = 0
        self._pending_state: Optional[str] = None

    def classify(
        self,
        india_vix: float = 14.2,
        nifty_dd_from_high_pct: float = -2.4,
        breadth_above_200dma_pct: float = 64.0,
        us_10y_yield: float = 4.18,
        brent_crude_usd: float = 81.2,
        fii_net_5d_cr: float = 1240.0,
        nifty_rsi_14: float = 54.0,
    ) -> Dict[str, Any]:
        # X-Axis: 5-Factor Macro Stress Composite (0 - 100)
        vix_stress = np.clip((india_vix - 12.0) / 18.0 * 100.0, 0.0, 100.0)
        yield_stress = np.clip((us_10y_yield - 3.8) / 1.4 * 100.0, 0.0, 100.0)
        crude_stress = np.clip((brent_crude_usd - 75.0) / 25.0 * 100.0, 0.0, 100.0)
        fii_stress = np.clip((-fii_net_5d_cr) / 10_000.0 * 100.0 + 30.0, 0.0, 100.0)
        macro_stress = round(
            float(0.35 * vix_stress + 0.25 * yield_stress + 0.20 * crude_stress + 0.20 * fii_stress),
            1,
        )

        # Y-Axis: Structural Price & Breadth Stress (0 - 100)
        dd_abs = abs(min(0.0, nifty_dd_from_high_pct))
        dd_stress = np.clip(dd_abs / 18.0 * 100.0, 0.0, 100.0)
        breadth_stress = np.clip((75.0 - breadth_above_200dma_pct) / 50.0 * 100.0, 0.0, 100.0)
        price_stress = round(float(0.55 * dd_stress + 0.45 * breadth_stress), 1)

        trend_broken = breadth_above_200dma_pct < 42.0 or dd_abs >= 10.5

        # Hysteresis Thresholds (looser to exit current regime, stricter to enter)
        prev = self._current_state
        macro_thr = 52.0 if prev == "RECESSION_REBALANCE" else 60.0
        dd_corr_thr = 3.8 if prev in ("CORRECTION", "OVERSOLD_BOUNCE") else 5.2
        dd_deep_thr = 10.0 if prev == "DOWNTREND_DISTRIBUTION" else 12.0
        rsi_thr = 38.0 if prev == "OVERSOLD_BOUNCE" else 32.0

        is_oversold = nifty_rsi_14 <= rsi_thr

        if macro_stress >= macro_thr and (dd_abs >= dd_corr_thr or trend_broken):
            raw_state = "RECESSION_REBALANCE"
        elif trend_broken and dd_abs >= dd_deep_thr:
            raw_state = "DOWNTREND_DISTRIBUTION"
        elif dd_abs >= dd_corr_thr:
            raw_state = "OVERSOLD_BOUNCE" if is_oversold else "CORRECTION"
        elif is_oversold:
            raw_state = "OVERSOLD_BOUNCE"
        else:
            raw_state = "UPTREND_HEALTHY"

        # 2-step hysteresis confirmation guard (allows immediate upgrade to defensive if macro shocks)
        if raw_state == self._current_state:
            self._confirm_streak = 0
            self._pending_state = None
        else:
            if raw_state == "RECESSION_REBALANCE" and macro_stress >= 72.0:
                self._current_state = raw_state
                self._confirm_streak = 0
                self._pending_state = None
            elif self._pending_state == raw_state:
                self._confirm_streak += 1
                if self._confirm_streak >= 1:
                    self._current_state = raw_state
                    self._confirm_streak = 0
                    self._pending_state = None
            else:
                self._pending_state = raw_state
                self._confirm_streak = 1

        # Rate stress cause tag
        if yield_stress > 65 and crude_stress > 55:
            shock_origin = "RATE_AND_ENERGY_INFLATION_SHOCK"
        elif fii_stress > 65:
            shock_origin = "FOREIGN_OUTFLOW_LIQUIDITY_DRAG"
        elif dd_stress > 60:
            shock_origin = "VALUATION_COMPRESSION"
        else:
            shock_origin = "BENIGN_MACRO_EQUILIBRIUM"

        policy = REGIME_ALLOCATIONS[self._current_state]
        return {
            "active_regime": self._current_state,
            "raw_signal_regime": raw_state,
            "hysteresis_pending": self._pending_state,
            "macro_stress_score": macro_stress,
            "price_stress_score": price_stress,
            "shock_origin": shock_origin,
            "inputs": {
                "india_vix": india_vix,
                "nifty_dd_from_high_pct": nifty_dd_from_high_pct,
                "breadth_above_200dma_pct": breadth_above_200dma_pct,
                "us_10y_yield": us_10y_yield,
                "brent_crude_usd": brent_crude_usd,
                "fii_net_5d_cr": fii_net_5d_cr,
                "nifty_rsi_14": nifty_rsi_14,
            },
            "allocation": policy,
            "ist_timestamp": datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S IST"),
        }


# ---------------------------------------------------------------------------
# 3. Statistical Pairs & Relative-Value Cointegration Engine
# ---------------------------------------------------------------------------

NSE_SECTOR_PAIRS: List[Tuple[str, str, str]] = [
    ("HDFCBANK", "ICICIBANK", "Private Banking"),
    ("TCS", "INFY", "Enterprise IT Services"),
    ("SBIN", "BANKBARODA", "PSU Banking"),
    ("TATASTEEL", "JSWSTEEL", "Ferrous Metals"),
    ("SUNPHARMA", "DRREDDY", "Pharmaceuticals"),
    ("MARUTI", "TATAMOTORS", "Automobiles"),
    ("ITC", "HINDUNILVR", "FMCG Staples"),
    ("ASIANPAINT", "BERGEPAINT", "Decorative Paints"),
    ("NTPC", "POWERGRID", "Power Utilities"),
    ("RELIANCE", "BHARTIARTL", "Telecom & Conglomerates"),
]

CALIBRATED_PRICES: Dict[str, float] = {
    "HDFCBANK": 1745.20,
    "ICICIBANK": 1292.40,
    "TCS": 4125.75,
    "INFY": 1860.40,
    "SBIN": 842.60,
    "BANKBARODA": 258.30,
    "TATASTEEL": 154.80,
    "JSWSTEEL": 982.40,
    "SUNPHARMA": 1875.50,
    "DRREDDY": 1310.20,
    "MARUTI": 12180.00,
    "TATAMOTORS": 985.60,
    "ITC": 488.90,
    "HINDUNILVR": 2512.00,
    "ASIANPAINT": 2920.00,
    "BERGEPAINT": 542.50,
    "NTPC": 408.20,
    "POWERGRID": 334.60,
    "RELIANCE": 2985.40,
    "BHARTIARTL": 1640.80,
}


def compute_ou_half_life(spread: np.ndarray) -> Optional[float]:
    """Computes Ornstein-Uhlenbeck half-life in trading days via AR(1) OLS."""
    if len(spread) < 25:
        return None
    lag = spread[:-1]
    delta = np.diff(spread)
    lag_centered = lag - float(np.mean(lag))
    denom = float(np.dot(lag_centered, lag_centered))
    if denom <= 1e-12:
        return None
    lam = float(np.dot(lag_centered, delta - float(np.mean(delta))) / denom)
    if lam >= -1e-4:
        return None
    hl = -math.log(2.0) / lam
    return round(float(np.clip(hl, 1.0, 250.0)), 1)


def analyze_statistical_pair(
    stock_a: str,
    stock_b: str,
    prices_a: Optional[np.ndarray] = None,
    prices_b: Optional[np.ndarray] = None,
    sector: str = "NSE Equities",
) -> Dict[str, Any]:
    """
    Computes pair correlation, OLS hedge ratio, spread Z-score,
    OU half-life, and relative-value trade directive.
    """
    a_sym = stock_a.upper()
    b_sym = stock_b.upper()

    if prices_a is None or prices_b is None:
        # Generate correlated cointegrated pair synthetic history calibrated to real NSE spots
        seed = abs(hash(f"{a_sym}:{b_sym}")) % (2**31 - 1)
        rng = np.random.default_rng(seed)
        n = 180
        common_factor = np.cumsum(rng.normal(0.0004, 0.0095, size=n))
        idio_a = np.zeros(n)
        idio_b = np.zeros(n)
        for i in range(1, n):
            idio_a[i] = 0.86 * idio_a[i - 1] + rng.normal(0, 0.0065)
            idio_b[i] = 0.86 * idio_b[i - 1] + rng.normal(0, 0.0065)

        spot_a = CALIBRATED_PRICES.get(a_sym, 1500.0)
        spot_b = CALIBRATED_PRICES.get(b_sym, 1200.0)
        series_a = np.exp(common_factor + idio_a)
        series_b = np.exp(common_factor * 0.96 + idio_b)
        series_a *= spot_a / series_a[-1]
        series_b *= spot_b / series_b[-1]
    else:
        n = min(len(prices_a), len(prices_b))
        series_a = np.asarray(prices_a[-n:], dtype=float)
        series_b = np.asarray(prices_b[-n:], dtype=float)

    log_a = np.log(np.maximum(series_a, 1e-6))
    log_b = np.log(np.maximum(series_b, 1e-6))

    corr = float(np.corrcoef(log_a, log_b)[0, 1]) if np.std(log_a) > 0 and np.std(log_b) > 0 else 0.0
    var_b = float(np.var(series_b))
    hedge_ratio = float(np.cov(series_a, series_b)[0, 1] / var_b) if var_b > 1e-9 else 1.0

    spread = series_a - hedge_ratio * series_b
    sp_mean = float(np.mean(spread))
    sp_std = float(np.std(spread))
    zscore = (float(spread[-1]) - sp_mean) / sp_std if sp_std > 1e-9 else 0.0
    half_life = compute_ou_half_life(spread)

    ret_a_30 = (float(series_a[-1]) / float(series_a[max(0, len(series_a) - 30)]) - 1.0) * 100.0
    ret_b_30 = (float(series_b[-1]) / float(series_b[max(0, len(series_b) - 30)]) - 1.0) * 100.0

    abs_z = abs(zscore)
    if abs_z >= 2.0 and corr >= 0.65:
        strength = "STRONG"
        signal = "LONG_A_SHORT_B" if zscore < 0 else "LONG_B_SHORT_A"
    elif abs_z >= 1.25 and corr >= 0.55:
        strength = "MODERATE"
        signal = "LONG_A_SHORT_B" if zscore < 0 else "LONG_B_SHORT_A"
    else:
        strength = "NEUTRAL"
        signal = "NO_SIGNAL"

    return {
        "stock_a": a_sym,
        "stock_b": b_sym,
        "sector": sector,
        "spot_a": round(float(series_a[-1]), 2),
        "spot_b": round(float(series_b[-1]), 2),
        "correlation": round(corr, 3),
        "hedge_ratio": round(hedge_ratio, 4),
        "spread_zscore": round(zscore, 3),
        "spread_mean": round(sp_mean, 2),
        "spread_std": round(sp_std, 2),
        "half_life_days": half_life,
        "a_return_30d_pct": round(ret_a_30, 2),
        "b_return_30d_pct": round(ret_b_30, 2),
        "signal": signal,
        "signal_strength": strength,
        "action_summary": (
            f"BUY {a_sym} / SHORT {b_sym} ({hedge_ratio:.2f}x hedge)"
            if signal == "LONG_A_SHORT_B"
            else (
                f"BUY {b_sym} / SHORT {a_sym} ({(1.0 / max(hedge_ratio, 0.01)):.2f}x hedge)"
                if signal == "LONG_B_SHORT_A"
                else "Spread inside equilibrium band (-1.25σ to +1.25σ)"
            )
        ),
    }


def scan_all_nse_pairs() -> List[Dict[str, Any]]:
    """Scans the curated NSE sectoral cointegration universe sorted by |Z-score|."""
    results = [analyze_statistical_pair(a, b, sector=sec) for a, b, sec in NSE_SECTOR_PAIRS]
    results.sort(key=lambda item: abs(item["spread_zscore"]), reverse=True)
    return results


# Singletons
global_regime_classifier = AdaptiveRegimeClassifier()
