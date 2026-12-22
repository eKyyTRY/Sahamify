export type FeeConfig = {
  buy_commission: number;
  sell_commission: number;
  levy: number;
  sales_tax: number;
};

export const DEFAULT_FEES: FeeConfig = {
  buy_commission: 0.0015,
  sell_commission: 0.0025,
  levy: 0.00043,
  sales_tax: 0.001,
};

export type RiskInput = {
  capital: number;
  entry: number;
  stop_loss: number;
  take_profit?: number | null;
  risk_per_trade_pct?: number;
  fees?: Partial<FeeConfig>;
};

export type RiskResult = {
  capital: number;
  entry: number;
  stop_loss: number;
  take_profit: number | null;
  risk_per_trade_pct: number;
  risk_amount: number;
  risk_per_share: number;
  lots: number;
  shares: number;
  lot_capped_by_capital: boolean;
  position_value: number;
  position_pct_of_capital: number;
  fees: FeeConfig;
  buy_fee: number;
  buy_total: number;
  breakeven_price: number;
  breakeven_pct: number;
  stop: {
    sell_value: number;
    sell_fee: number;
    net_pnl: number;
    net_return_pct: number;
    loss_pct_of_capital: number;
  };
  target: {
    sell_value: number;
    sell_fee: number;
    net_pnl: number;
    net_return_pct: number;
  } | null;
  rr_gross: number | null;
  rr_net: number | null;
  warnings: string[];
};

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateRisk(input: RiskInput): RiskResult {
  const { capital, entry, stop_loss } = input;
  if (!Number.isFinite(capital) || capital <= 0) throw new Error("Modal harus lebih besar dari 0.");
  if (!Number.isFinite(entry) || entry <= 0) throw new Error("Harga entry harus lebih besar dari 0.");
  if (!Number.isFinite(stop_loss) || stop_loss <= 0) throw new Error("Harga stop loss harus lebih besar dari 0.");
  if (stop_loss >= entry) throw new Error("Untuk posisi beli (long), stop loss harus di bawah harga entry.");

  const take_profit = input.take_profit ?? null;
  if (take_profit !== null && (!Number.isFinite(take_profit) || take_profit <= entry)) {
    throw new Error("Take profit harus di atas harga entry.");
  }

  const fees: FeeConfig = { ...DEFAULT_FEES, ...(input.fees ?? {}) };
  const riskPct = input.risk_per_trade_pct ?? 1;
  if (!Number.isFinite(riskPct) || riskPct <= 0) throw new Error("Risiko per trade harus lebih besar dari 0%.");
  const warnings: string[] = [];
  if (riskPct > 2) warnings.push("Risiko per trade di atas 2% modal dianggap terlalu agresif.");

  const riskAmount = (capital * riskPct) / 100;
  const riskPerShare = entry - stop_loss;
  const sharesByRisk = Math.floor(riskAmount / riskPerShare);
  const lotsByRisk = Math.floor(sharesByRisk / 100);
  const lotsByCapital = Math.floor(capital / (entry * 100));
  const lots = Math.max(0, Math.min(lotsByRisk, lotsByCapital));
  const lotCappedByCapital = lots < lotsByRisk;
  if (lotCappedByCapital) {
    warnings.push("Ukuran posisi dibatasi modal; lot dikurangi dari perhitungan risiko.");
  }
  if (lots === 0) {
    warnings.push("Modal tidak cukup untuk membeli 1 lot (100 lembar) pada harga entry ini.");
  }
  const shares = lots * 100;
  const positionValue = shares * entry;
  const buyFee = positionValue * (fees.buy_commission + fees.levy);
  const buyTotal = positionValue + buyFee;
  const sellFeeRate = fees.sell_commission + fees.levy + fees.sales_tax;
  const breakevenPrice = entry * (1 + fees.buy_commission + fees.levy) / (1 - sellFeeRate);

  const stopSellValue = shares * stop_loss;
  const stopSellFee = stopSellValue * sellFeeRate;
  const stopNetPnl = stopSellValue - stopSellFee - buyTotal;

  let target: RiskResult["target"] = null;
  let rrGross: number | null = null;
  let rrNet: number | null = null;
  if (take_profit !== null) {
    const targetSellValue = shares * take_profit;
    const targetSellFee = targetSellValue * sellFeeRate;
    const targetNetPnl = targetSellValue - targetSellFee - buyTotal;
    target = {
      sell_value: round2(targetSellValue),
      sell_fee: round2(targetSellFee),
      net_pnl: round2(targetNetPnl),
      net_return_pct: buyTotal > 0 ? round2((targetNetPnl / buyTotal) * 100) : 0,
    };
    rrGross = (take_profit - entry) / riskPerShare;
    rrNet = stopNetPnl < 0 ? targetNetPnl / Math.abs(stopNetPnl) : null;
    if (rrNet !== null && rrNet < 1.5) {
      warnings.push("Rasio risk/reward bersih di bawah 1,5.");
    }
  }

  return {
    capital: round2(capital),
    entry: round2(entry),
    stop_loss: round2(stop_loss),
    take_profit: take_profit === null ? null : round2(take_profit),
    risk_per_trade_pct: riskPct,
    risk_amount: round2(riskAmount),
    risk_per_share: round2(riskPerShare),
    lots,
    shares,
    lot_capped_by_capital: lotCappedByCapital,
    position_value: round2(positionValue),
    position_pct_of_capital: round2((positionValue / capital) * 100),
    fees,
    buy_fee: round2(buyFee),
    buy_total: round2(buyTotal),
    breakeven_price: round2(breakevenPrice),
    breakeven_pct: round2((breakevenPrice / entry - 1) * 100),
    stop: {
      sell_value: round2(stopSellValue),
      sell_fee: round2(stopSellFee),
      net_pnl: round2(stopNetPnl),
      net_return_pct: buyTotal > 0 ? round2((stopNetPnl / buyTotal) * 100) : 0,
      loss_pct_of_capital: round2((stopNetPnl / capital) * 100),
    },
    target,
    rr_gross: rrGross === null ? null : round2(rrGross),
    rr_net: rrNet === null ? null : round2(rrNet),
    warnings,
  };
}
