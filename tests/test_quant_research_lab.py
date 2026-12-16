"""
Comprehensive unit & API tests for Antigravity // Quant Research Lab:
- 5-Model Signal Ensemble & R/S Hurst Exponent
- 2-Axis Adaptive Macro-Structural Regime Classifier with Hysteresis
- NSE Sectoral Pairs Cointegration & OU Half-Life
- India 2-Stage DCF Valuation & WACC Sensitivity Grid
- Portfolio Risk X-Ray (HHI, VaR, CVaR, Component Volatility)
- Vectorized NSE Backtester + Monte Carlo Permutation + Bootstrap CI
- Multi-Persona Investment Committee & Persistent Thesis Ledger
- FastAPI /api/quant/* endpoints
"""

import json
import math
from fastapi.testclient import TestClient

from backend.app.main import app
from backend.app.trading.quant_research_lab import (
    AdaptiveRegimeClassifier,
    analyze_statistical_pair,
    compute_hurst_exponent,
    evaluate_signal_ensemble,
    generate_synthetic_ohlcv,
    scan_all_nse_pairs,
)
from backend.app.trading.valuation_and_strategies import (
    compute_india_wacc,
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
)


def test_signal_ensemble_and_hurst():
    df = generate_synthetic_ohlcv("RELIANCE", base_price=2985.40, bars=240)
    report = evaluate_signal_ensemble(df, symbol="RELIANCE")
    assert report.symbol == "RELIANCE"
    assert report.verdict in ("BULLISH", "BEARISH", "NEUTRAL")
    assert len(report.votes) == 5
    assert report.hurst is not None
    assert 0.05 <= report.hurst <= 0.95
    assert 0.0 <= report.confidence <= 1.0


def test_adaptive_regime_classifier_and_hysteresis():
    clf = AdaptiveRegimeClassifier()
    calm = clf.classify(india_vix=13.0, nifty_dd_from_high_pct=-1.5, breadth_above_200dma_pct=70.0)
    assert calm["active_regime"] == "UPTREND_HEALTHY"
    assert calm["allocation"]["equity_exposure_pct"] == 90

    shock = clf.classify(
        india_vix=28.0,
        nifty_dd_from_high_pct=-11.5,
        breadth_above_200dma_pct=30.0,
        us_10y_yield=4.95,
        brent_crude_usd=96.0,
        fii_net_5d_cr=-8500.0,
    )
    assert shock["active_regime"] == "RECESSION_REBALANCE"
    assert shock["allocation"]["equity_exposure_pct"] == 20
    assert shock["allocation"]["defensive_hedge_pct"] == 80


def test_statistical_pairs_cointegration():
    pair = analyze_statistical_pair("HDFCBANK", "ICICIBANK", sector="Private Banking")
    assert pair["stock_a"] == "HDFCBANK"
    assert pair["stock_b"] == "ICICIBANK"
    assert -1.0 <= pair["correlation"] <= 1.0
    assert pair["hedge_ratio"] > 0
    assert pair["signal"] in ("LONG_A_SHORT_B", "LONG_B_SHORT_A", "NO_SIGNAL")

    all_pairs = scan_all_nse_pairs()
    assert len(all_pairs) >= 8


def test_india_dcf_valuation_and_sensitivity():
    wacc = compute_india_wacc(beta=1.0, debt_equity=0.0)
    assert abs(wacc - 13.5) < 0.01  # 7.0% Rf + 1.0 * 6.5% ERP

    dcf = run_dcf_valuation("TCS")
    assert dcf["symbol"] == "TCS"
    assert dcf["intrinsic_value"] > 0
    assert len(dcf["fcf_projections"]) == 5
    assert len(dcf["sensitivity_grid"]) == 5
    assert len(dcf["sensitivity_grid"][0]["cells"]) == 5


def test_strategy_catalog_and_pinescript():
    strats = list_strategies()
    assert len(strats) >= 6
    amqs = get_strategy_by_id("amqs_adaptive_momentum")
    assert amqs is not None
    assert "//@version=5" in amqs["pinescript"]


def test_portfolio_risk_xray_json_safe():
    xray = compute_portfolio_risk_xray(
        weights={"RELIANCE": 0.30, "HDFCBANK": 0.25, "TCS": 0.25, "ICICIBANK": 0.20}
    )
    # Must serialize strictly with allow_nan=False
    dumped = json.dumps(xray, allow_nan=False)
    assert len(dumped) > 100
    summary = xray["portfolio_summary"]
    assert summary["num_holdings"] == 4
    assert 0.0 < summary["hhi_concentration"] <= 1.0
    assert math.isfinite(summary["annualized_volatility_pct"])
    assert xray["tail_risk"]["daily_cvar_95_pct"] <= xray["tail_risk"]["daily_var_95_pct"]


def test_validated_nse_backtest_monte_carlo():
    res = run_validated_nse_backtest(symbol="NIFTY", strategy="AMQS_MOMENTUM", n_simulations=100)
    assert res["symbol"] == "NIFTY"
    assert res["metrics"]["total_trades"] >= 0
    assert res["statutory_costs"]["total"] >= 0
    assert len(res["equity_curve"]) > 10
    assert len(res["walk_forward_folds"]) >= 3


def test_committee_debate_and_theses():
    assert len(INVESTOR_PERSONAS) == 6
    debate = run_committee_debate("RELIANCE", persona_id="oracle_value")
    assert debate["verdict"] in ("BUY", "SELL", "HOLD")
    assert len(debate["debate_rounds"]) == 4
    assert len(debate["trade_plans"]) == 3
    assert [p["profile"] for p in debate["trade_plans"]] == ["AGGRESSIVE", "NEUTRAL", "CONSERVATIVE"]

    ledger = list_theses()
    assert ledger["summary"]["total_theses"] >= 1


def test_quant_api_endpoints():
    client = TestClient(app)

    r_ens = client.post("/api/quant/ensemble", json={"symbol": "TCS"})
    assert r_ens.status_code == 200
    assert r_ens.json()["symbol"] == "TCS"

    r_reg = client.get("/api/quant/regime")
    assert r_reg.status_code == 200
    assert "active_regime" in r_reg.json()

    r_pairs = client.get("/api/quant/pairs")
    assert r_pairs.status_code == 200
    assert r_pairs.json()["count"] >= 8

    r_dcf = client.post("/api/quant/dcf", json={"symbol": "INFY"})
    assert r_dcf.status_code == 200
    assert r_dcf.json()["intrinsic_value"] > 0

    r_xray = client.post("/api/quant/risk-xray", json={"weights": {"RELIANCE": 0.5, "TCS": 0.5}})
    assert r_xray.status_code == 200
    assert r_xray.json()["portfolio_summary"]["num_holdings"] == 2

    r_bt = client.post("/api/quant/validate-backtest", json={"symbol": "NIFTY", "n_simulations": 60})
    assert r_bt.status_code == 200
    assert "metrics" in r_bt.json()

    r_deb = client.post("/api/quant/committee/debate", json={"symbol": "HDFCBANK", "persona_id": "india_structural"})
    assert r_deb.status_code == 200
    assert len(r_deb.json()["trade_plans"]) == 3

    r_strats = client.get("/api/quant/strategies")
    assert r_strats.status_code == 200
    assert r_strats.json()["count"] >= 6
