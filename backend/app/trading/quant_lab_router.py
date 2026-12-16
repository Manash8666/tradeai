"""
Antigravity // Quant — Unified Quantitative Research Lab API Router
====================================================================
Exposes REST endpoints for:
- POST /api/quant/ensemble           (5-model weighted signal + ADX + Hurst)
- GET  /api/quant/regime             (2-axis Adaptive Macro-Structural Regime)
- POST /api/quant/regime             (Custom scenario stress-testing)
- GET  /api/quant/pairs              (NSE Sectoral Cointegration Pairs Scanner)
- POST /api/quant/pairs/analyze      (Analyze specific NSE pair spread & half-life)
- POST /api/quant/dcf                (India 2-Stage DCF Intrinsic Valuation & 5x5 Sensitivity)
- POST /api/quant/risk-xray          (Portfolio Risk X-Ray: HHI, VaR, CVaR, Vol Contributions)
- POST /api/quant/validate-backtest  (Vectorized NSE Backtest + Monte Carlo + Bootstrap CI)
- POST /api/quant/committee/debate   (Multi-Persona Investment Committee + 3 Risk Trade Plans)
- GET  /api/quant/strategies         (Curated NSE Technical/Quant/Options Strategy Library)
- GET  /api/quant/theses             (Persistent Investment Thesis & Outcome Recall Ledger)
- POST /api/quant/theses             (Record new Thesis with 1M/3M/6M Review Checkpoints)
"""

from __future__ import annotations

from typing import Any, Dict, List, Optional
from fastapi import APIRouter, HTTPException, Query
from pydantic import BaseModel, Field

from backend.app.trading.quant_research_lab import (
    CALIBRATED_PRICES,
    analyze_statistical_pair,
    evaluate_signal_ensemble,
    generate_synthetic_ohlcv,
    global_regime_classifier,
    scan_all_nse_pairs,
)
from backend.app.trading.valuation_and_strategies import (
    get_strategy_by_id,
    list_strategies,
    run_dcf_valuation,
)
from backend.app.trading.risk_xray_validator import (
    compute_portfolio_risk_xray,
    run_validated_nse_backtest,
)
from core.analyst_council.committee_engine import (
    INVESTOR_PERSONAS,
    list_theses,
    run_committee_debate,
    save_thesis,
)

router = APIRouter(prefix="/api/quant", tags=["Quant Research Lab"])


# --- Request Schemas ---

class EnsembleRequest(BaseModel):
    symbol: str = Field(default="NIFTY")
    bars: int = Field(default=240, ge=60, le=500)


class RegimeStressRequest(BaseModel):
    india_vix: float = 14.2
    nifty_dd_from_high_pct: float = -2.4
    breadth_above_200dma_pct: float = 64.0
    us_10y_yield: float = 4.18
    brent_crude_usd: float = 81.2
    fii_net_5d_cr: float = 1240.0
    nifty_rsi_14: float = 54.0


class PairAnalyzeRequest(BaseModel):
    stock_a: str = "HDFCBANK"
    stock_b: str = "ICICIBANK"


class DCFRequest(BaseModel):
    symbol: str = "RELIANCE"
    growth_rate_pct: Optional[float] = None
    wacc_pct: Optional[float] = None
    terminal_growth_pct: float = 4.5


class RiskXRayRequest(BaseModel):
    weights: Dict[str, float] = Field(
        default_factory=lambda: {
            "RELIANCE": 0.25,
            "HDFCBANK": 0.25,
            "TCS": 0.20,
            "ICICIBANK": 0.15,
            "SUNPHARMA": 0.15,
        }
    )


class ValidatedBacktestRequest(BaseModel):
    symbol: str = "NIFTY"
    strategy: str = "AMQS_MOMENTUM"
    initial_capital: float = Field(default=1_000_000.0, gt=0)
    n_simulations: int = Field(default=500, ge=50, le=2000)


class CommitteeDebateRequest(BaseModel):
    symbol: str = "RELIANCE"
    persona_id: str = "quant_predator"
    capital_inr: float = Field(default=1_000_000.0, gt=0)


class SaveThesisRequest(BaseModel):
    symbol: str
    direction: str = "BUY"
    rationale: str
    invalidation: str
    persona: str = "Quantitative Microstructure Predator"
    entry_price: Optional[float] = None


# --- Endpoints ---

@router.post("/ensemble")
def run_signal_ensemble(payload: EnsembleRequest) -> Dict[str, Any]:
    sym = payload.symbol.upper()
    base = CALIBRATED_PRICES.get(sym, 24801.35 if "NIFTY" in sym else 1850.0)
    df = generate_synthetic_ohlcv(sym, base_price=base, bars=payload.bars)
    return evaluate_signal_ensemble(df, symbol=sym).to_dict()


@router.get("/regime")
def get_market_regime() -> Dict[str, Any]:
    return global_regime_classifier.classify()


@router.post("/regime")
def stress_test_regime(payload: RegimeStressRequest) -> Dict[str, Any]:
    return global_regime_classifier.classify(
        india_vix=payload.india_vix,
        nifty_dd_from_high_pct=payload.nifty_dd_from_high_pct,
        breadth_above_200dma_pct=payload.breadth_above_200dma_pct,
        us_10y_yield=payload.us_10y_yield,
        brent_crude_usd=payload.brent_crude_usd,
        fii_net_5d_cr=payload.fii_net_5d_cr,
        nifty_rsi_14=payload.nifty_rsi_14,
    )


@router.get("/pairs")
def get_nse_pairs_scan() -> Dict[str, Any]:
    pairs = scan_all_nse_pairs()
    return {"pairs": pairs, "count": len(pairs)}


@router.post("/pairs/analyze")
def analyze_custom_pair(payload: PairAnalyzeRequest) -> Dict[str, Any]:
    return analyze_statistical_pair(payload.stock_a, payload.stock_b)


@router.post("/dcf")
def calculate_dcf(payload: DCFRequest) -> Dict[str, Any]:
    return run_dcf_valuation(
        symbol=payload.symbol,
        growth_rate_pct=payload.growth_rate_pct,
        wacc_pct=payload.wacc_pct,
        terminal_growth_pct=payload.terminal_growth_pct,
    )


@router.post("/risk-xray")
def calculate_risk_xray(payload: RiskXRayRequest) -> Dict[str, Any]:
    try:
        return compute_portfolio_risk_xray(weights=payload.weights)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router.post("/validate-backtest")
def execute_validated_backtest(payload: ValidatedBacktestRequest) -> Dict[str, Any]:
    return run_validated_nse_backtest(
        symbol=payload.symbol,
        strategy=payload.strategy,
        initial_capital=payload.initial_capital,
        n_simulations=payload.n_simulations,
    )


@router.get("/committee/personas")
def list_committee_personas() -> List[Dict[str, Any]]:
    return [
        {
            "id": p.id,
            "title": p.title,
            "style": p.style,
            "weights": p.weights,
            "checklist": p.checklist,
            "thesis_lens": p.thesis_lens,
        }
        for p in INVESTOR_PERSONAS.values()
    ]


@router.post("/committee/debate")
def trigger_committee_debate(payload: CommitteeDebateRequest) -> Dict[str, Any]:
    return run_committee_debate(
        symbol=payload.symbol,
        persona_id=payload.persona_id,
        capital_inr=payload.capital_inr,
    )


@router.get("/strategies")
def get_strategy_catalog(category: Optional[str] = Query(default=None)) -> Dict[str, Any]:
    items = list_strategies()
    if category:
        cat_u = category.upper()
        items = [s for s in items if s["category"] == cat_u]
    return {"strategies": items, "count": len(items)}


@router.get("/strategies/{strategy_id}")
def get_single_strategy(strategy_id: str) -> Dict[str, Any]:
    strat = get_strategy_by_id(strategy_id)
    if not strat:
        raise HTTPException(status_code=404, detail=f"Strategy '{strategy_id}' not found.")
    return strat


@router.get("/theses")
def get_thesis_ledger() -> Dict[str, Any]:
    return list_theses()


@router.post("/theses")
def create_thesis_entry(payload: SaveThesisRequest) -> Dict[str, Any]:
    return save_thesis(
        symbol=payload.symbol,
        direction=payload.direction,
        rationale=payload.rationale,
        invalidation=payload.invalidation,
        persona=payload.persona,
        entry_price=payload.entry_price,
    )
