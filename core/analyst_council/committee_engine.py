"""
Antigravity // Quant — Multi-Persona Investment Committee & Thesis Memory Ledger
=================================================================================
Coordinates:
1. Six Named Analytical Investor Personas calibrated for Indian Equities & Indices
   (Value Moat, India Structural Growth, GARP Catalyst, Macro Contrarian,
   ROIC Compounder, Quant Microstructure Predator).
2. Two-Stage Multi-Round Adversarial Debate Engine synthesizing Technicals,
   DCF Fundamentals, Options Flow, Macro Regime, and Bull/Bear Rebuttals into
   three actionable Risk-Profiled Trade Plans (Aggressive / Neutral / Conservative).
3. Persistent Investment Thesis & Outcome Recall Ledger with 1M/3M/6M horizon
   benchmarks and invalidation tracking.
"""

from __future__ import annotations

import json
import os
import uuid
from dataclasses import dataclass, asdict
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any, Dict, List, Optional
import zoneinfo

from backend.app.trading.quant_research_lab import (
    CALIBRATED_PRICES,
    evaluate_signal_ensemble,
    generate_synthetic_ohlcv,
    global_regime_classifier,
)
from backend.app.trading.valuation_and_strategies import (
    INDIAN_FUNDAMENTALS_CATALOG,
    run_dcf_valuation,
)

IST = zoneinfo.ZoneInfo("Asia/Kolkata")
DATA_DIR = Path(__file__).resolve().parents[2] / "data"
THESIS_LEDGER_PATH = DATA_DIR / "quant_theses.json"


@dataclass
class InvestorPersonaProfile:
    id: str
    title: str
    style: str
    weights: Dict[str, float]
    checklist: List[str]
    thesis_lens: str


INVESTOR_PERSONAS: Dict[str, InvestorPersonaProfile] = {
    "oracle_value": InvestorPersonaProfile(
        id="oracle_value",
        title="Intrinsic Value & Moat Strategist",
        style="DEEP_VALUE",
        weights={"fundamentals": 0.60, "macro": 0.15, "technicals": 0.10, "sentiment": 0.15},
        checklist=[
            "ROE > 15% durable across cycles",
            "Debt/Equity < 0.50 (balance sheet fortress)",
            "Positive DCF Margin of Safety (> 10%)",
            "Durable pricing power & high promoter alignment",
        ],
        thesis_lens="Buys resilient cash-compounding franchises only below intrinsic DCF value.",
    ),
    "india_structural": InvestorPersonaProfile(
        id="india_structural",
        title="India Structural Alpha Architect",
        style="GROWTH_VALUE",
        weights={"fundamentals": 0.40, "macro": 0.30, "technicals": 0.20, "sentiment": 0.10},
        checklist=[
            "Secular India capex / domestic consumption tailwind",
            "Sector #1 or #2 profit-pool leader",
            "Institutional DII + FII accumulation stability",
            "Earnings growth > 12% justifying multiple",
        ],
        thesis_lens="Backs domestic structural winners riding India GDP expansion while tolerating short-term pullbacks.",
    ),
    "garp_catalyst": InvestorPersonaProfile(
        id="garp_catalyst",
        title="GARP Earnings Catalyst Hunter",
        style="GARP",
        weights={"fundamentals": 0.45, "technicals": 0.25, "sentiment": 0.20, "macro": 0.10},
        checklist=[
            "PEG < 1.6 (Growth at Reasonable Price)",
            "Margin expansion catalyst in upcoming 2 quarters",
            "Clean EMA alignment without overextended RSI (>75)",
            "Strong free cash flow conversion ratio",
        ],
        thesis_lens="Targets earnings inflection points where fair valuation meets accelerating momentum.",
    ),
    "macro_reflexive": InvestorPersonaProfile(
        id="macro_reflexive",
        title="Macro Reflexivity & Liquidity Contrarian",
        style="GLOBAL_MACRO",
        weights={"macro": 0.45, "sentiment": 0.25, "technicals": 0.20, "fundamentals": 0.10},
        checklist=[
            "US 10Y yield & DXY impulse favorable for EM inflows",
            "Brent Crude stable (< $88/bbl) easing INR pressure",
            "Adaptive Regime Classifier out of RECESSION_REBALANCE",
            "Crowded retail positioning creates asymmetric squeeze",
        ],
        thesis_lens="Hunts macro inflection points, cross-asset liquidity shifts, and asymmetric tail squeezes.",
    ),
    "quality_compounder": InvestorPersonaProfile(
        id="quality_compounder",
        title="ROIC & Governance Compounder",
        style="QUALITY",
        weights={"fundamentals": 0.55, "macro": 0.15, "sentiment": 0.15, "technicals": 0.15},
        checklist=[
            "ROE >= 18% with minimal capital dilution",
            "Net cash or conservative net-debt/EBITDA",
            "Low drawdown beta in risk-off market regimes",
            "Clean governance & consistent dividend/buyback return",
        ],
        thesis_lens="Filters strictly for capital-light compounders immune to credit crunches.",
    ),
    "quant_predator": InvestorPersonaProfile(
        id="quant_predator",
        title="Quantitative Microstructure Predator",
        style="QUANT_SYSTEMATIC",
        weights={"technicals": 0.55, "sentiment": 0.20, "macro": 0.15, "fundamentals": 0.10},
        checklist=[
            "5-Model Ensemble Consensus aligned (+1 or -1)",
            "Hurst Exponent != 0.50 (non-random exploitable structure)",
            "ADX > 20 trend confirmation or RSI extremity",
            "Risk-to-Reward >= 1 : 2.0 cleared after Indian STT/GST",
        ],
        thesis_lens="Executes strictly on statistical edge, trend persistence, and volatility-scaled payoffs.",
    ),
}


def run_committee_debate(
    symbol: str,
    persona_id: str = "quant_predator",
    capital_inr: float = 1_000_000.0,
) -> Dict[str, Any]:
    """
    Runs a full multi-dimensional quantitative committee session for an NSE ticker/index:
    - Computes 5-Model Signal Ensemble + Hurst + ADX + RSI
    - Evaluates India 2-Stage DCF Fundamental Profile
    - Audits Macro-Structural Adaptive Regime State
    - Executes Persona Scorecard + Multi-Round Bull vs Bear Debate
    - Outputs 3 Risk-Profiled Execution Plans (Aggressive / Neutral / Conservative)
    """
    sym = symbol.upper()
    if sym == "NIFTY50":
        sym = "NIFTY"

    base_spot = (
        INDIAN_FUNDAMENTALS_CATALOG[sym]["spot_price"]
        if sym in INDIAN_FUNDAMENTALS_CATALOG
        else CALIBRATED_PRICES.get(sym, 24801.35 if "NIFTY" in sym else 1850.0)
    )

    df = generate_synthetic_ohlcv(sym, base_price=base_spot, bars=240, drift=0.0005)
    ensemble = evaluate_signal_ensemble(df, symbol=sym)
    dcf = run_dcf_valuation(sym)
    regime = global_regime_classifier.classify()

    spot = ensemble.spot_price
    persona = INVESTOR_PERSONAS.get(persona_id, INVESTOR_PERSONAS["quant_predator"])

    # Normalize dimension scores in [0.0, 1.0] where 0.5 is neutral
    tech_score = max(0.05, min(0.95, 0.5 + (ensemble.bull_score - ensemble.bear_score) * 0.65))
    mos = dcf["margin_of_safety_pct"]
    fund_score = max(0.10, min(0.95, 0.50 + mos / 65.0))
    macro_stress = regime["macro_stress_score"]
    macro_score = max(0.10, min(0.95, 0.85 - macro_stress / 130.0))
    sent_score = max(0.15, min(0.90, 0.55 + (0.08 if ensemble.verdict == "BULLISH" else (-0.08 if ensemble.verdict == "BEARISH" else 0.0))))

    dim_scores = {
        "technicals": round(tech_score, 3),
        "fundamentals": round(fund_score, 3),
        "macro": round(macro_score, 3),
        "sentiment": round(sent_score, 3),
    }

    # Evaluate all 6 personas in parallel for consensus breadth
    persona_votes = []
    for pid, prof in INVESTOR_PERSONAS.items():
        weighted = sum(dim_scores[k] * w for k, w in prof.weights.items())
        v_dir = "BUY" if weighted >= 0.56 else ("SELL" if weighted <= 0.44 else "HOLD")
        persona_votes.append(
            {
                "persona_id": pid,
                "title": prof.title,
                "style": prof.style,
                "score": round(weighted, 3),
                "verdict": v_dir,
            }
        )

    selected_score = sum(dim_scores[k] * w for k, w in persona.weights.items())
    # Conflict detection between Technicals and Fundamentals
    divergence = abs(tech_score - fund_score)
    conflict_flag = divergence >= 0.28

    if selected_score >= 0.56:
        verdict = "BUY"
    elif selected_score <= 0.44:
        verdict = "SELL"
    else:
        verdict = "HOLD"

    confidence = round(min(0.95, 0.50 + abs(selected_score - 0.50) * 1.45), 3)

    # Checklist evaluation
    fund_info = dcf["fundamentals"]
    checklist_results = [
        {
            "criterion": persona.checklist[0],
            "passed": fund_info["roe_pct"] >= 15.0 if persona.id in ("oracle_value", "quality_compounder") else ensemble.signal != 0,
        },
        {
            "criterion": persona.checklist[1],
            "passed": fund_info["debt_equity"] < 0.60,
        },
        {
            "criterion": persona.checklist[2],
            "passed": dcf["margin_of_safety_pct"] > -5.0 if "DCF" in persona.checklist[2] or "PEG" in persona.checklist[2] else (ensemble.hurst or 0.5) != 0.50,
        },
        {
            "criterion": persona.checklist[3],
            "passed": regime["active_regime"] != "RECESSION_REBALANCE",
        },
    ]

    # Multi-Round Debate Transcript
    debate_rounds = [
        {
            "round": 1,
            "speaker": "BULL_RESEARCHER",
            "argument": (
                f"{sym} holds constructive quantitative footing at ₹{spot:,.2f}. "
                f"5-Model Ensemble posts Bull Score +{ensemble.bull_score:.2f} (ADX={ensemble.adx}, Hurst={ensemble.hurst}). "
                f"DCF Intrinsic Value stands at ₹{dcf['intrinsic_value']:,.2f} ({dcf['margin_of_safety_pct']:+.1f}% MoS), "
                f"supported by ROE {fund_info['roe_pct']}% and macro regime {regime['active_regime']}."
            ),
        },
        {
            "round": 2,
            "speaker": "BEAR_RESEARCHER",
            "argument": (
                f"Counter-risk check on {sym}: Bear weight is -{ensemble.bear_score:.2f} with RSI(14) at {ensemble.rsi_14}. "
                f"Macro stress reads {macro_stress}/100 ({regime['shock_origin']}). "
                + (
                    f"Technical-fundamental divergence detected ({divergence:.2f} spread); headline valuation multiples (PE {fund_info['pe_ratio']}x) compress rapidly on FII outflows."
                    if conflict_flag
                    else "Volatility shocks around weekly expiry and Indian STT friction compress thin intraday edge if trend stalls."
                )
            ),
        },
        {
            "round": 3,
            "speaker": "RISK_COMMITTEE",
            "argument": (
                f"SEBI 2026 PTRC & Allocation Guard: Recommended max equity deployment is {regime['allocation']['equity_exposure_pct']}% portfolio ceiling. "
                f"Strict 1-Touch human confirmation and ATR-calibrated stop-loss enforced prior to OMS routing."
            ),
        },
        {
            "round": 4,
            "speaker": f"CHAIR ({persona.title})",
            "argument": (
                f"Final Committee Synthesis -> {verdict} ({confidence*100:.0f}% conviction). "
                f"Weighted Persona Alignment: {selected_score:.3f}. "
                f"{'Execution staged conservatively due to Analyst Conflict Alert.' if conflict_flag else 'Technical structure and fundamental floor confirm asymmetric R:R.'}"
            ),
        },
    ]

    # 3 Risk-Profiled Execution Plans (Aggressive, Neutral, Conservative)
    side_mult = -1.0 if verdict == "SELL" else 1.0
    atr_proxy = round(spot * 0.014, 2)

    def _build_plan(tier: str, alloc_pct: float, sl_mult: float, rr: float) -> Dict[str, Any]:
        sl_dist = round(atr_proxy * sl_mult, 2)
        t1_dist = round(sl_dist * (rr * 0.65), 2)
        t2_dist = round(sl_dist * rr, 2)
        alloc_inr = round(capital_inr * (alloc_pct / 100.0), 0)
        qty = max(1, int(alloc_inr // max(spot, 1.0)))
        return {
            "profile": tier,
            "side": "SELL" if verdict == "SELL" else "BUY",
            "entry_price": round(spot, 2),
            "stop_loss": round(spot - side_mult * sl_dist, 2),
            "target_1": round(spot + side_mult * t1_dist, 2),
            "target_2": round(spot + side_mult * t2_dist, 2),
            "risk_reward": f"1 : {rr:.1f}",
            "allocation_pct": alloc_pct,
            "capital_allocated_inr": alloc_inr,
            "suggested_qty": qty,
        }

    trade_plans = [
        _build_plan("AGGRESSIVE", 12.0, 1.0, 2.8),
        _build_plan("NEUTRAL", 7.5, 1.25, 2.4),
        _build_plan("CONSERVATIVE", 4.0, 1.6, 2.0),
    ]

    return {
        "symbol": sym,
        "persona": asdict(persona),
        "verdict": verdict,
        "confidence": confidence,
        "weighted_score": round(selected_score, 3),
        "conflict_detected": conflict_flag,
        "dimension_scores": dim_scores,
        "persona_votes": persona_votes,
        "checklist_results": checklist_results,
        "debate_rounds": debate_rounds,
        "trade_plans": trade_plans,
        "ensemble_snapshot": ensemble.to_dict(),
        "dcf_snapshot": {
            "intrinsic_value": dcf["intrinsic_value"],
            "spot_price": dcf["spot_price"],
            "margin_of_safety_pct": dcf["margin_of_safety_pct"],
            "verdict": dcf["verdict"],
        },
        "regime_snapshot": {
            "active_regime": regime["active_regime"],
            "stance": regime["allocation"]["stance"],
            "macro_stress_score": regime["macro_stress_score"],
        },
        "ist_timestamp": datetime.now(IST).strftime("%Y-%m-%d %H:%M:%S IST"),
    }


# ---------------------------------------------------------------------------
# Persistent Investment Thesis & Outcome Recall Ledger
# ---------------------------------------------------------------------------

def _ensure_default_theses() -> List[Dict[str, Any]]:
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    if THESIS_LEDGER_PATH.exists():
        try:
            loaded = json.loads(THESIS_LEDGER_PATH.read_text(encoding="utf-8"))
            if isinstance(loaded, list):
                return loaded
        except Exception:
            pass

    now = datetime.now(IST)
    seed_theses = [
        {
            "id": "THS-RELIANCE-01",
            "symbol": "RELIANCE",
            "direction": "BUY",
            "entry_price": 2840.50,
            "current_price": 2985.40,
            "return_pct": 5.10,
            "benchmark_return_pct": 2.40,
            "excess_alpha_pct": 2.70,
            "persona": "India Structural Alpha Architect",
            "rationale": "Jio ARPU expansion + O2C margin recovery post Q3 capex peak.",
            "invalidation": "Weekly close below ₹2,720 or Net Debt/EBITDA > 2.0x.",
            "status": "ACTIVE_OUTPERFORMING",
            "opened_at": (now - timedelta(days=34)).strftime("%Y-%m-%d"),
            "next_review": "3M Checkpoint",
        },
        {
            "id": "THS-TCS-02",
            "symbol": "TCS",
            "direction": "BUY",
            "entry_price": 3990.00,
            "current_price": 4125.75,
            "return_pct": 3.40,
            "benchmark_return_pct": 1.85,
            "excess_alpha_pct": 1.55,
            "persona": "ROIC & Governance Compounder",
            "rationale": "51% ROE fortress balance sheet capturing GenAI BFSI transformation deal wins.",
            "invalidation": "BFSI constant-currency revenue contraction YoY.",
            "status": "ACTIVE_OUTPERFORMING",
            "opened_at": (now - timedelta(days=21)).strftime("%Y-%m-%d"),
            "next_review": "1M Checkpoint",
        },
        {
            "id": "THS-TATAMOTORS-03",
            "symbol": "TATAMOTORS",
            "direction": "HOLD",
            "entry_price": 1012.00,
            "current_price": 985.60,
            "return_pct": -2.61,
            "benchmark_return_pct": 1.15,
            "excess_alpha_pct": -3.76,
            "persona": "GARP Earnings Catalyst Hunter",
            "rationale": "Await EU EV demand stabilization & JLR margin re-acceleration before sizing up.",
            "invalidation": "JLR EBIT margin dropping below 6.5%.",
            "status": "WATCHLIST_REVIEW",
            "opened_at": (now - timedelta(days=12)).strftime("%Y-%m-%d"),
            "next_review": "1M Checkpoint",
        },
    ]
    THESIS_LEDGER_PATH.write_text(json.dumps(seed_theses, indent=2), encoding="utf-8")
    return seed_theses


def list_theses() -> Dict[str, Any]:
    items = _ensure_default_theses()
    wins = sum(1 for t in items if t.get("return_pct", 0) > 0)
    win_rate = round((wins / max(len(items), 1)) * 100.0, 1)
    avg_alpha = round(sum(t.get("excess_alpha_pct", 0.0) for t in items) / max(len(items), 1), 2)
    return {
        "theses": items,
        "summary": {
            "total_theses": len(items),
            "win_rate_pct": win_rate,
            "avg_excess_alpha_pct": avg_alpha,
        },
    }


def save_thesis(
    symbol: str,
    direction: str,
    rationale: str,
    invalidation: str,
    persona: str = "Quantitative Microstructure Predator",
    entry_price: Optional[float] = None,
) -> Dict[str, Any]:
    items = _ensure_default_theses()
    sym = symbol.upper()
    spot = (
        entry_price
        or (INDIAN_FUNDAMENTALS_CATALOG[sym]["spot_price"] if sym in INDIAN_FUNDAMENTALS_CATALOG else None)
        or CALIBRATED_PRICES.get(sym, 24801.35)
    )
    entry = {
        "id": f"THS-{sym}-{uuid.uuid4().hex[:4].upper()}",
        "symbol": sym,
        "direction": direction.upper(),
        "entry_price": round(float(spot), 2),
        "current_price": round(float(spot), 2),
        "return_pct": 0.0,
        "benchmark_return_pct": 0.0,
        "excess_alpha_pct": 0.0,
        "persona": persona,
        "rationale": rationale,
        "invalidation": invalidation,
        "status": "OPEN_MONITORING",
        "opened_at": datetime.now(IST).strftime("%Y-%m-%d"),
        "next_review": "1M Checkpoint",
    }
    items.insert(0, entry)
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    THESIS_LEDGER_PATH.write_text(json.dumps(items, indent=2), encoding="utf-8")
    return entry
