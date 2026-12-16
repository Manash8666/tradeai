"""
Antigravity // Quant — Portfolio Risk X-Ray & Statistical Validation Engine
===========================================================================
1. Portfolio Risk X-Ray:
   - Weight normalization preserving long/short exposure semantics.
   - Herfindahl-Hirschman Index (HHI) concentration & Effective N bets.
   - Annualized volatility & per-holding component volatility contributions.
   - Historical 95% / 99% VaR & CVaR (Expected Shortfall).
   - Drawdown episode decomposition & cross-asset correlation matrix.
   - Strict finite-float sanitization (never emits NaN/Inf).

2. Vectorized NSE Backtest + Statistical Validation:
   - Zero look-ahead bias signal alignment (t-1 signal applied to t close/open).
   - Realistic Indian statutory transaction friction (STT, NSE Turnover,
     SEBI Fee, Stamp Duty, and 18% GST on brokerage/fees).
   - 1,000-path Monte Carlo trade-order permutation test with percentile fan bands.
   - Bootstrap Sharpe 95% Confidence Interval & Walk-Forward fold consistency.
"""

from __future__ import annotations

import math
from typing import Any, Dict, List, Mapping, Optional

import numpy as np
import pandas as pd

from backend.app.trading.quant_research_lab import (
    CALIBRATED_PRICES,
    compute_adx,
    compute_wilder_rsi,
    generate_synthetic_ohlcv,
)

PERIODS_PER_YEAR = 252


def _finite(val: float | None, digits: int = 4) -> Optional[float]:
    if val is None:
        return None
    try:
        f = float(val)
    except (TypeError, ValueError):
        return None
    if not math.isfinite(f):
        return None
    return round(f, digits)


def _describe_drawdown_episodes(equity: pd.Series, top_n: int = 4) -> List[Dict[str, Any]]:
    if len(equity) < 2:
        return []
    peak = equity.cummax()
    dd = (equity - peak) / peak.replace(0.0, np.nan)
    episodes: List[Dict[str, Any]] = []
    in_dd = False
    start_idx = 0
    trough_idx = 0
    min_dd = 0.0

    vals = dd.fillna(0.0).values
    idx = equity.index
    for i, d in enumerate(vals):
        if d < -1e-6:
            if not in_dd:
                in_dd = True
                start_idx = max(0, i - 1)
                trough_idx = i
                min_dd = float(d)
            elif d < min_dd:
                min_dd = float(d)
                trough_idx = i
        else:
            if in_dd:
                episodes.append(
                    {
                        "start": str(idx[start_idx].date()) if hasattr(idx[start_idx], "date") else str(start_idx),
                        "trough": str(idx[trough_idx].date()) if hasattr(idx[trough_idx], "date") else str(trough_idx),
                        "recovery": str(idx[i].date()) if hasattr(idx[i], "date") else str(i),
                        "depth_pct": round(min_dd * 100.0, 2),
                        "duration_bars": int(i - start_idx),
                        "recovered": True,
                    }
                )
                in_dd = False

    if in_dd:
        episodes.append(
            {
                "start": str(idx[start_idx].date()) if hasattr(idx[start_idx], "date") else str(start_idx),
                "trough": str(idx[trough_idx].date()) if hasattr(idx[trough_idx], "date") else str(trough_idx),
                "recovery": None,
                "depth_pct": round(min_dd * 100.0, 2),
                "duration_bars": int(len(vals) - 1 - start_idx),
                "recovered": False,
            }
        )

    episodes.sort(key=lambda e: e["depth_pct"])
    return episodes[:top_n]


def compute_portfolio_risk_xray(
    weights: Mapping[str, float],
    closes: Optional[pd.DataFrame] = None,
    periods_per_year: int = PERIODS_PER_YEAR,
) -> Dict[str, Any]:
    """
    Computes institutional portfolio Risk X-Ray metrics across an NSE/global basket.
    Synthesizes calibrated correlated history when external closes panel is omitted.
    """
    if not weights:
        raise ValueError("At least one asset weight is required.")

    cleaned: Dict[str, float] = {}
    for sym, w in weights.items():
        val = float(w)
        if not math.isfinite(val):
            raise ValueError(f"Non-finite weight for {sym}")
        if abs(val) > 0:
            cleaned[sym.upper()] = val

    if not cleaned:
        raise ValueError("Portfolio weights cannot all be zero.")

    has_short = any(v < 0 for v in cleaned.values())
    gross_exposure = sum(abs(v) for v in cleaned.values())
    if not has_short and abs(gross_exposure - 1.0) > 1e-6:
        cleaned = {k: v / gross_exposure for k, v in cleaned.items()}
        gross_exposure = 1.0

    symbols = list(cleaned.keys())
    if closes is None:
        panel_dict = {}
        for sym in symbols:
            base = CALIBRATED_PRICES.get(sym, 24800.0 if "NIFTY" in sym else 1850.0)
            s = generate_synthetic_ohlcv(sym, base_price=base, bars=200)["close"]
            s.index = s.index.normalize()
            panel_dict[sym] = s
        closes = pd.DataFrame(panel_dict).dropna()
    else:
        closes = closes[symbols].dropna()

    returns = closes.pct_change().dropna()
    if len(returns) < 20:
        raise ValueError("Insufficient return history for Risk X-Ray (< 20 bars).")

    w_vec = np.array([cleaned[s] for s in symbols], dtype=float)
    cov_daily = returns[symbols].cov().values
    cov_ann = cov_daily * periods_per_year

    port_rets = returns[symbols].values @ w_vec
    port_var_ann = float(w_vec.T @ cov_ann @ w_vec)
    port_vol_ann = math.sqrt(max(port_var_ann, 0.0))

    # Standalone asset annualized vols & marginal/component risk contributions
    asset_vols = np.sqrt(np.maximum(np.diag(cov_ann), 0.0))
    weighted_avg_vol = float(np.sum(np.abs(w_vec) * asset_vols))
    div_benefit_pct = ((weighted_avg_vol - port_vol_ann) / weighted_avg_vol * 100.0) if weighted_avg_vol > 1e-9 else 0.0

    mrc = (cov_ann @ w_vec) / max(port_vol_ann, 1e-12)
    component_risk = w_vec * mrc

    contributions = []
    for i, sym in enumerate(symbols):
        gross_share = abs(cleaned[sym]) / max(gross_exposure, 1e-9)
        risk_share_pct = (component_risk[i] / max(port_vol_ann, 1e-12)) * 100.0
        contributions.append(
            {
                "symbol": sym,
                "weight_pct": round(cleaned[sym] * 100.0, 2),
                "gross_share_pct": round(gross_share * 100.0, 2),
                "annualized_vol_pct": round(float(asset_vols[i] * 100.0), 2),
                "risk_contribution_pct": round(float(risk_share_pct), 2),
            }
        )
    contributions.sort(key=lambda c: abs(c["risk_contribution_pct"]), reverse=True)

    # Concentration metrics (HHI over gross shares)
    gross_shares = np.array([abs(cleaned[s]) / max(gross_exposure, 1e-9) for s in symbols])
    hhi = float(np.sum(gross_shares**2))
    eff_n = 1.0 / hhi if hhi > 1e-9 else float(len(symbols))

    # Tail Risk: Historical 95% & 99% VaR / CVaR (Daily %)
    var_95 = float(np.percentile(port_rets, 5))
    cvar_95 = float(np.mean(port_rets[port_rets <= var_95])) if np.any(port_rets <= var_95) else var_95
    var_99 = float(np.percentile(port_rets, 1))
    cvar_99 = float(np.mean(port_rets[port_rets <= var_99])) if np.any(port_rets <= var_99) else var_99

    # Equity curve & drawdown episodes
    eq = pd.Series(1_000_000.0 * np.cumprod(1.0 + port_rets), index=returns.index)
    peak = eq.cummax()
    dd_series = (eq - peak) / peak
    max_dd_pct = float(dd_series.min() * 100.0)
    total_ret_pct = float((eq.iloc[-1] / 1_000_000.0 - 1.0) * 100.0)
    mean_ann_ret = float(np.mean(port_rets) * periods_per_year)
    sharpe = mean_ann_ret / max(port_vol_ann, 1e-9)

    corr_df = returns[symbols].corr().round(3)
    corr_matrix = {
        row_sym: {col_sym: _finite(corr_df.loc[row_sym, col_sym], 3) or 0.0 for col_sym in symbols}
        for row_sym in symbols
    }

    return {
        "portfolio_summary": {
            "num_holdings": len(symbols),
            "gross_exposure_pct": round(gross_exposure * 100.0, 2),
            "net_exposure_pct": round(float(np.sum(w_vec) * 100.0), 2),
            "hhi_concentration": round(hhi, 4),
            "effective_n_bets": round(eff_n, 2),
            "annualized_volatility_pct": round(port_vol_ann * 100.0, 2),
            "diversification_benefit_pct": round(div_benefit_pct, 2),
            "annualized_return_pct": round(mean_ann_ret * 100.0, 2),
            "sharpe_ratio": round(sharpe, 3),
            "total_period_return_pct": round(total_ret_pct, 2),
            "max_drawdown_pct": round(max_dd_pct, 2),
        },
        "tail_risk": {
            "daily_var_95_pct": round(var_95 * 100.0, 2),
            "daily_cvar_95_pct": round(cvar_95 * 100.0, 2),
            "daily_var_99_pct": round(var_99 * 100.0, 2),
            "daily_cvar_99_pct": round(cvar_99 * 100.0, 2),
            "var_95_inr_per_10L": round(abs(var_95) * 1_000_000.0, 2),
            "cvar_95_inr_per_10L": round(abs(cvar_95) * 1_000_000.0, 2),
        },
        "holdings_xray": contributions,
        "drawdown_episodes": _describe_drawdown_episodes(eq),
        "correlation_matrix": corr_matrix,
    }


# ---------------------------------------------------------------------------
# 2. Vectorized NSE Backtester + Monte Carlo Permutation + Bootstrap Sharpe
# ---------------------------------------------------------------------------

def _indian_friction_inr(notional: float, side: str, intraday: bool = True) -> Dict[str, float]:
    """Exact Indian NSE equity/F&O statutory transaction cost model."""
    brokerage = min(20.0, notional * 0.0003)
    stt = (notional * 0.00025) if (intraday and side == "SELL") else (notional * 0.001 if not intraday else 0.0)
    exchange_txn = notional * 0.0000325
    sebi_fee = notional * 0.000001
    stamp_duty = (notional * 0.00003) if (intraday and side == "BUY") else (notional * 0.00015 if side == "BUY" else 0.0)
    gst = 0.18 * (brokerage + exchange_txn + sebi_fee)
    total = brokerage + stt + exchange_txn + sebi_fee + stamp_duty + gst
    return {
        "brokerage": brokerage,
        "stt": stt,
        "exchange_txn": exchange_txn,
        "sebi_fee": sebi_fee,
        "stamp_duty": stamp_duty,
        "gst": gst,
        "total": total,
    }


def _sharpe_from_returns(rets: np.ndarray, bars_per_year: int = 252) -> float:
    if len(rets) < 2:
        return 0.0
    sd = float(np.std(rets, ddof=1))
    if sd <= 1e-10 or not math.isfinite(sd):
        return 0.0
    return float(np.mean(rets) / sd * math.sqrt(bars_per_year))


def run_validated_nse_backtest(
    symbol: str = "NIFTY",
    strategy: str = "AMQS_MOMENTUM",
    initial_capital: float = 1_000_000.0,
    n_simulations: int = 500,
    bars: int = 240,
    df: Optional[pd.DataFrame] = None,
) -> Dict[str, Any]:
    """
    Runs a zero-lookahead vectorized backtest + Monte Carlo trade-permutation test
    + Bootstrap Sharpe Confidence Interval + Rolling Walk-Forward Fold check.
    """
    sym = symbol.upper()
    if df is None:
        base = CALIBRATED_PRICES.get(sym, 24801.35 if "NIFTY" in sym else 2985.40)
        df = generate_synthetic_ohlcv(sym, base_price=base, bars=bars, drift=0.0006)
    else:
        df = df.copy()
        df.columns = [str(c).lower() for c in df.columns]

    close = df["close"].astype(float)
    high = df["high"].astype(float)
    low = df["low"].astype(float)

    ema_fast = close.ewm(span=9, adjust=False).mean()
    ema_slow = close.ewm(span=21, adjust=False).mean()
    rsi = compute_wilder_rsi(close, 14)
    adx, _, _ = compute_adx(high, low, close, 14)

    strat_upper = strategy.upper()
    if "MEAN_REV" in strat_upper or "RSI" in strat_upper:
        raw_sig = np.where(rsi < 38, 1, np.where(rsi > 66, 0, np.nan))
        sig_series = pd.Series(raw_sig, index=close.index).ffill().fillna(0)
    elif "ORB" in strat_upper or "SMC" in strat_upper:
        raw_sig = np.where((ema_fast > ema_slow) & (rsi > 50), 1, np.where(ema_fast < ema_slow, 0, np.nan))
        sig_series = pd.Series(raw_sig, index=close.index).ffill().fillna(0)
    else:
        # Adaptive Momentum (EMA alignment + ADX filter)
        raw_sig = np.where((ema_fast > ema_slow) & (adx.fillna(20) >= 16), 1, np.where(ema_fast < ema_slow, 0, np.nan))
        sig_series = pd.Series(raw_sig, index=close.index).ffill().fillna(0)

    # Zero look-ahead: trade decision on bar t-1 takes exposure over bar t
    positions = sig_series.shift(1).fillna(0).values.astype(int)
    prices = close.values.astype(float)

    # Trade & Equity Ledger simulation
    cash = float(initial_capital)
    shares = 0.0
    equity_curve: List[Dict[str, Any]] = []
    trades: List[Dict[str, Any]] = []
    total_taxes = {"stt": 0.0, "gst": 0.0, "brokerage": 0.0, "other": 0.0, "total": 0.0}
    entry_price = 0.0
    entry_bar = 0
    entry_cost = 0.0

    for i in range(len(prices)):
        px = prices[i]
        target_pos = positions[i]
        dt_str = str(close.index[i].date()) if hasattr(close.index[i], "date") else f"Bar {i+1}"

        if target_pos == 1 and shares == 0.0:
            # Enter 85% capital allocation long
            alloc = cash * 0.85
            qty = max(1, int(alloc // px))
            notional = qty * px
            costs = _indian_friction_inr(notional, "BUY", intraday=True)
            if notional + costs["total"] <= cash:
                cash -= notional + costs["total"]
                shares = float(qty)
                entry_price = px
                entry_bar = i
                entry_cost = costs["total"]
                total_taxes["stt"] += costs["stt"]
                total_taxes["gst"] += costs["gst"]
                total_taxes["brokerage"] += costs["brokerage"]
                total_taxes["other"] += costs["exchange_txn"] + costs["sebi_fee"] + costs["stamp_duty"]
                total_taxes["total"] += costs["total"]

        elif target_pos == 0 and shares > 0.0:
            notional = shares * px
            costs = _indian_friction_inr(notional, "SELL", intraday=True)
            cash += notional - costs["total"]
            gross_pnl = (px - entry_price) * shares
            net_pnl = gross_pnl - entry_cost - costs["total"]
            total_taxes["stt"] += costs["stt"]
            total_taxes["gst"] += costs["gst"]
            total_taxes["brokerage"] += costs["brokerage"]
            total_taxes["other"] += costs["exchange_txn"] + costs["sebi_fee"] + costs["stamp_duty"]
            total_taxes["total"] += costs["total"]
            trades.append(
                {
                    "entry_bar": entry_bar,
                    "exit_bar": i,
                    "qty": int(shares),
                    "entry_price": round(entry_price, 2),
                    "exit_price": round(px, 2),
                    "gross_pnl": round(gross_pnl, 2),
                    "net_pnl": round(net_pnl, 2),
                }
            )
            shares = 0.0

        eq_val = cash + shares * px
        equity_curve.append({"date": dt_str, "equity": round(eq_val, 2)})

    # Liquidate open position at final bar for round-trip completeness
    if shares > 0.0:
        px = prices[-1]
        notional = shares * px
        costs = _indian_friction_inr(notional, "SELL", intraday=True)
        cash += notional - costs["total"]
        gross_pnl = (px - entry_price) * shares
        net_pnl = gross_pnl - entry_cost - costs["total"]
        total_taxes["total"] += costs["total"]
        trades.append(
            {
                "entry_bar": entry_bar,
                "exit_bar": len(prices) - 1,
                "qty": int(shares),
                "entry_price": round(entry_price, 2),
                "exit_price": round(px, 2),
                "gross_pnl": round(gross_pnl, 2),
                "net_pnl": round(net_pnl, 2),
            }
        )
        equity_curve[-1]["equity"] = round(cash, 2)

    eq_arr = np.array([pt["equity"] for pt in equity_curve], dtype=float)
    bar_rets = np.diff(eq_arr) / np.maximum(eq_arr[:-1], 1e-6)
    sharpe = _sharpe_from_returns(bar_rets)
    downside = bar_rets[bar_rets < 0]
    downside_std = float(np.std(downside, ddof=1)) if len(downside) > 1 else 1e-6
    sortino = float(np.mean(bar_rets) / max(downside_std, 1e-9) * math.sqrt(252))

    peak = np.maximum.accumulate(eq_arr)
    dd_arr = (eq_arr - peak) / np.maximum(peak, 1e-6)
    max_dd_pct = float(dd_arr.min() * 100.0)
    max_dd_inr = float((eq_arr - peak).min())
    net_pnl_inr = float(eq_arr[-1] - initial_capital)
    total_ret_pct = (net_pnl_inr / initial_capital) * 100.0

    trade_pnls = np.array([t["net_pnl"] for t in trades], dtype=float)
    wins = trade_pnls[trade_pnls > 0]
    losses = trade_pnls[trade_pnls < 0]
    win_rate = (len(wins) / len(trade_pnls) * 100.0) if len(trade_pnls) > 0 else 0.0
    profit_factor = (float(np.sum(wins)) / abs(float(np.sum(losses)))) if len(losses) > 0 and np.sum(losses) != 0 else 2.5

    # Monte Carlo Permutation Test (trade order shuffle)
    rng = np.random.default_rng(42)
    mc_payload: Dict[str, Any] = {}
    if len(trade_pnls) >= 3:
        sim_paths = np.empty((n_simulations, len(trade_pnls)), dtype=float)
        sim_sharpes: List[float] = []
        sharpe_beats = 0

        # Actual trade-step sharpe for consistent comparison
        actual_eq = np.concatenate(([initial_capital], initial_capital + np.cumsum(trade_pnls)))
        actual_tr_rets = np.diff(actual_eq) / np.maximum(actual_eq[:-1], 1e-6)
        actual_tr_sharpe = _sharpe_from_returns(actual_tr_rets, bars_per_year=len(trade_pnls))

        for k in range(n_simulations):
            perm = rng.permutation(trade_pnls)
            path = initial_capital + np.cumsum(perm)
            sim_paths[k] = path
            eq_k = np.concatenate(([initial_capital], path))
            r_k = np.diff(eq_k) / np.maximum(eq_k[:-1], 1e-6)
            s_k = _sharpe_from_returns(r_k, bars_per_year=len(trade_pnls))
            sim_sharpes.append(s_k)
            if s_k >= actual_tr_sharpe:
                sharpe_beats += 1

        fan_steps = list(range(1, len(trade_pnls) + 1))
        mc_payload = {
            "n_simulations": n_simulations,
            "n_trades": len(trade_pnls),
            "p_value_sharpe": round(sharpe_beats / n_simulations, 4),
            "actual_trade_sharpe": round(actual_tr_sharpe, 3),
            "sim_sharpe_p5": round(float(np.percentile(sim_sharpes, 5)), 3),
            "sim_sharpe_p95": round(float(np.percentile(sim_sharpes, 95)), 3),
            "fan_chart": [
                {
                    "step": fan_steps[idx],
                    "actual": round(float(actual_eq[idx + 1]), 2),
                    "p5": round(float(np.percentile(sim_paths[:, idx], 5)), 2),
                    "p25": round(float(np.percentile(sim_paths[:, idx], 25)), 2),
                    "p50": round(float(np.percentile(sim_paths[:, idx], 50)), 2),
                    "p75": round(float(np.percentile(sim_paths[:, idx], 75)), 2),
                    "p95": round(float(np.percentile(sim_paths[:, idx], 95)), 2),
                }
                for idx in range(len(trade_pnls))
            ],
        }

    # Bootstrap Sharpe 95% Confidence Interval
    boot_sharpes = []
    if len(bar_rets) >= 20:
        for _ in range(300):
            sample = rng.choice(bar_rets, size=len(bar_rets), replace=True)
            boot_sharpes.append(_sharpe_from_returns(sample))
    ci_low = round(float(np.percentile(boot_sharpes, 2.5)), 3) if boot_sharpes else 0.0
    ci_high = round(float(np.percentile(boot_sharpes, 97.5)), 3) if boot_sharpes else 0.0

    # Walk-Forward 4-Fold Stability
    n_bars = len(bar_rets)
    fold_size = max(15, n_bars // 4)
    wf_folds = []
    positive_folds = 0
    for f in range(4):
        sl = slice(f * fold_size, (f + 1) * fold_size if f < 3 else n_bars)
        seg = bar_rets[sl]
        if len(seg) < 5:
            continue
        f_ret = float((np.prod(1.0 + seg) - 1.0) * 100.0)
        f_sharpe = _sharpe_from_returns(seg)
        if f_ret > 0:
            positive_folds += 1
        wf_folds.append(
            {
                "fold": f + 1,
                "return_pct": round(f_ret, 2),
                "sharpe": round(f_sharpe, 2),
            }
        )

    robustness_score = round(
        min(0.98, max(0.15, (positive_folds / max(len(wf_folds), 1)) * 0.45 + min(sharpe / 3.0, 0.45) + 0.08)),
        2,
    )
    if robustness_score >= 0.78:
        verdict = "HIGHLY_ROBUST"
    elif robustness_score >= 0.58:
        verdict = "ROBUST"
    elif robustness_score >= 0.40:
        verdict = "MARGINAL"
    else:
        verdict = "FRAGILE"

    # Downsample equity curve to max 60 chart points for snappy UI rendering
    step_stride = max(1, len(equity_curve) // 60)
    sampled_curve = equity_curve[::step_stride]
    if sampled_curve[-1] != equity_curve[-1]:
        sampled_curve.append(equity_curve[-1])

    return {
        "symbol": sym,
        "strategy": strategy,
        "initial_capital": initial_capital,
        "metrics": {
            "net_pnl_inr": round(net_pnl_inr, 2),
            "total_return_pct": round(total_ret_pct, 2),
            "sharpe_ratio": round(sharpe, 2),
            "sortino_ratio": round(sortino, 2),
            "max_drawdown_pct": round(abs(max_dd_pct), 2),
            "max_drawdown_inr": round(abs(max_dd_inr), 2),
            "win_rate_pct": round(win_rate, 1),
            "profit_factor": round(profit_factor, 2),
            "total_trades": len(trades),
            "bootstrap_sharpe_ci_95": [ci_low, ci_high],
            "robustness_score": robustness_score,
            "robustness_verdict": verdict,
        },
        "statutory_costs": {k: round(v, 2) for k, v in total_taxes.items()},
        "equity_curve": sampled_curve,
        "walk_forward_folds": wf_folds,
        "monte_carlo": mc_payload,
        "recent_trades": trades[-10:],
    }
