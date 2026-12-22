"use client";

import { useEffect, useRef, useState } from "react";
import type { IChartApi, Time, UTCTimestamp } from "lightweight-charts";

import { formatWibDate, formatWibDateTime } from "@/lib/format";
import type { IndicatorPoint, PriceBar } from "@/lib/types";

type Interval = "1d" | "5m";

const wibDateFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function toChartTime(ts: string, interval: Interval): string | UTCTimestamp {
  if (interval === "1d") return wibDateFormat.format(new Date(ts));
  return Math.floor(new Date(ts).getTime() / 1000) as UTCTimestamp;
}

function formatChartTime(time: Time, interval: Interval): string {
  if (typeof time === "number") return formatWibDateTime(time * 1000);
  if (typeof time === "string") return formatWibDate(`${time}T00:00:00+07:00`);
  const month = String(time.month).padStart(2, "0");
  const day = String(time.day).padStart(2, "0");
  return formatWibDate(`${time.year}-${month}-${day}T00:00:00+07:00`);
}

function readTokens() {
  const styles = getComputedStyle(document.documentElement);
  const token = (name: string) => styles.getPropertyValue(name).trim();
  return {
    up: token("--up"),
    down: token("--down"),
    accent: token("--accent"),
    fg: token("--fg"),
    muted: token("--muted"),
    line: token("--line"),
    bg: token("--bg"),
  };
}

export function StockChart({
  ticker,
  interval,
  bars,
  indicators,
}: {
  ticker: string;
  interval: Interval;
  bars: PriceBar[];
  indicators: IndicatorPoint[];
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [themeTick, setThemeTick] = useState(0);

  useEffect(() => {
    const observer = new MutationObserver(() => setThemeTick((tick) => tick + 1));
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!containerRef.current || bars.length === 0) return;
    let disposed = false;
    let chart: IChartApi | null = null;

    async function build() {
      const container = containerRef.current;
      if (!container) return;
      const lc = await import("lightweight-charts");
      if (disposed) return;

      const colors = readTokens();
      chart = lc.createChart(container, {
        autoSize: true,
        layout: {
          background: { color: colors.bg },
          textColor: colors.muted,
          fontFamily: "'IBM Plex Mono', monospace",
          fontSize: 12,
        },
        grid: {
          vertLines: { color: `${colors.line}55` },
          horzLines: { color: `${colors.line}55` },
        },
        rightPriceScale: { borderColor: colors.line },
        timeScale: {
          borderColor: colors.line,
          timeVisible: interval === "5m",
          secondsVisible: false,
          tickMarkFormatter: (time: Time) => formatChartTime(time, interval),
        },
        crosshair: {
          vertLine: { color: colors.muted, labelBackgroundColor: colors.line },
          horzLine: { color: colors.muted, labelBackgroundColor: colors.line },
        },
        localization: {
          timeFormatter: (time: Time) => formatChartTime(time, interval),
        },
      });

      const timeScale = chart.timeScale();

      const candleSeries = chart.addSeries(lc.CandlestickSeries, {
        upColor: colors.up,
        downColor: colors.down,
        borderVisible: false,
        wickUpColor: colors.up,
        wickDownColor: colors.down,
        priceFormat: { type: "price", precision: 0, minMove: 1 },
      });
      candleSeries.setData(
        bars.map((bar) => ({
          time: toChartTime(bar.ts, interval),
          open: bar.open,
          high: bar.high,
          low: bar.low,
          close: bar.close,
        })),
      );

      const volumeSeries = chart.addSeries(lc.HistogramSeries, {
        priceFormat: { type: "volume" },
        priceScaleId: "volume",
        priceLineVisible: false,
        lastValueVisible: false,
      });
      chart.priceScale("volume").applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
      volumeSeries.setData(
        bars.map((bar) => ({
          time: toChartTime(bar.ts, interval),
          value: bar.volume,
          color: `${bar.close >= bar.open ? colors.up : colors.down}99`,
        })),
      );

      const lineData = (getter: (point: IndicatorPoint) => number | null) => {
        const out: { time: string | UTCTimestamp; value: number }[] = [];
        for (const point of indicators) {
          const value = getter(point);
          if (value === null || !Number.isFinite(value)) continue;
          out.push({ time: toChartTime(point.ts, interval), value });
        }
        return out;
      };

      const ema9Series = chart.addSeries(lc.LineSeries, {
        color: colors.fg,
        lineWidth: 2,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      ema9Series.setData(lineData((point) => point.ema9));

      const ema20Series = chart.addSeries(lc.LineSeries, {
        color: colors.muted,
        lineWidth: 1,
        lineStyle: lc.LineStyle.Dashed,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      ema20Series.setData(lineData((point) => point.ema20));

      const bbUpperSeries = chart.addSeries(lc.LineSeries, {
        color: `${colors.muted}88`,
        lineWidth: 1,
        lineStyle: lc.LineStyle.Dotted,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      bbUpperSeries.setData(lineData((point) => point.bb_upper));

      const bbLowerSeries = chart.addSeries(lc.LineSeries, {
        color: `${colors.muted}88`,
        lineWidth: 1,
        lineStyle: lc.LineStyle.Dotted,
        priceLineVisible: false,
        lastValueVisible: false,
        crosshairMarkerVisible: false,
      });
      bbLowerSeries.setData(lineData((point) => point.bb_lower));

      if (interval === "5m") {
        const vwapSeries = chart.addSeries(lc.LineSeries, {
          color: colors.accent,
          lineWidth: 2,
          priceLineVisible: false,
          lastValueVisible: false,
          crosshairMarkerVisible: false,
        });
        vwapSeries.setData(lineData((point) => point.vwap));
      }

      const latest = indicators[indicators.length - 1];
      if (latest) {
        latest.supports.forEach((price, index) => {
          candleSeries.createPriceLine({
            price,
            color: colors.muted,
            lineWidth: 1,
            lineStyle: lc.LineStyle.Dotted,
            axisLabelVisible: true,
            title: `S${index + 1}`,
          });
        });
        latest.resistances.forEach((price, index) => {
          candleSeries.createPriceLine({
            price,
            color: colors.accent,
            lineWidth: 1,
            lineStyle: lc.LineStyle.Dashed,
            axisLabelVisible: true,
            title: `R${index + 1}`,
          });
        });
      }

      timeScale.fitContent();
    }

    build().catch(() => {
      // Jika chart gagal dibuat, panel tetap menampilkan pesan kosong di bawah.
    });

    return () => {
      disposed = true;
      if (chart) {
        chart.remove();
        chart = null;
      }
    };
  }, [bars, indicators, interval, themeTick]);

  return (
    <section className="rounded-lg border border-line bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-fg">
            Grafik {ticker} ({interval === "5m" ? "5 menit" : "harian"})
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Candlestick, volume, EMA9, EMA20, Bollinger Bands
            {interval === "5m" ? ", VWAP" : ""}. Garis S/R dari swing high/low 20 bar terakhir.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-0.5 w-3 bg-fg" /> EMA9
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-0.5 w-3 bg-muted" /> EMA20
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className="inline-block h-0.5 w-3 bg-muted/50" /> BB
          </span>
          {interval === "5m" ? (
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden="true" className="inline-block h-0.5 w-3 bg-accent" /> VWAP
            </span>
          ) : null}
        </div>
      </div>
      {bars.length === 0 ? (
        <div className="px-4 py-10 text-center text-sm text-muted">
          Belum ada data harga untuk interval ini.
        </div>
      ) : (
        <div className="px-2 py-2">
          <div ref={containerRef} className="h-[360px] w-full sm:h-[420px]" />
        </div>
      )}
    </section>
  );
}
