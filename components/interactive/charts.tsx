"use client";

import { useId, useState, type ReactNode } from "react";

/*
 * Small chart kit for the simulators. Series are told apart
 * by shade, line style and direct labels (never colour alone); every chart
 * has a hover read-out and a table view.
 */

/** Arcade-screen palette: all light enough for black text and to read on the dark screen. */
const PALETTE = ["#3DF5A0", "#FFD23F", "#FF4FB0", "#5FB6FF", "#C08BFF", "#FF8A5C"];
const ink = (i: number) => PALETTE[i % PALETTE.length] as string;
const TEXT_ON = "#000000";
const GRID = "#3A2E80";
const RULE = "#E9E3FF";

/* ---------------- Inputs ---------------- */

export function SliderField({
  label,
  value,
  min,
  max,
  step,
  onChange,
  prefix = "",
  suffix = "",
  note,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  prefix?: string;
  suffix?: string;
  note?: ReactNode;
}) {
  const id = useId();
  const set = (raw: string) => {
    const v = Number(raw);
    if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
  };
  return (
    <div className="sim-field">
      <label htmlFor={`${id}-n`}>{label}</label>
      <div className="sim-field-inputs">
        <input
          type="range"
          aria-label={`${label} slider`}
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => set(e.target.value)}
        />
        <span className="sim-number">
          {prefix}
          <input id={`${id}-n`} type="number" min={min} max={max} step={step} value={value} onChange={(e) => set(e.target.value)} />
          {suffix}
        </span>
      </div>
      {note && <p className="sim-note">{note}</p>}
    </div>
  );
}

/* ---------------- Table view ---------------- */

export function TableView({ caption, head, rows }: { caption: string; head: string[]; rows: Array<Array<string | number>> }) {
  return (
    <details className="sim-table">
      <summary>Show as a table</summary>
      <div className="table-wrap">
        <table>
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              {head.map((h) => (
                <th key={h} scope="col">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {r.map((c, j) => (j === 0 ? <th key={j} scope="row">{c}</th> : <td key={j}>{c}</td>))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/* ---------------- 100% stacked bars ---------------- */

export interface StackPart {
  label: string;
  value: number;
  /** Hatched fill, e.g. for money that is locked/restricted. */
  hatched?: boolean;
}

export function StackedBars({
  title,
  rows,
  format,
}: {
  title: string;
  rows: Array<{ name: string; parts: StackPart[] }>;
  format: (v: number) => string;
}) {
  const labels = rows[0]?.parts.map((p) => p.label) ?? [];
  const [hover, setHover] = useState<string | null>(null);
  return (
    <figure className="sim-chart">
      <figcaption>{title}</figcaption>
      <ul className="sim-legend" aria-hidden="true">
        {labels.map((l, i) => (
          <li key={l}>
            <span className="sim-swatch" style={{ background: ink(i) }} /> {l}
          </li>
        ))}
      </ul>
      <div className="sim-stacks">
        {rows.map((row) => {
          const total = row.parts.reduce((s, p) => s + Math.max(0, p.value), 0) || 1;
          return (
            <div key={row.name} className="sim-stack-row">
              <span className="sim-stack-name">{row.name}</span>
              <div className="sim-stack" role="img" aria-label={`${row.name}: ${row.parts.map((p) => `${p.label} ${format(p.value)}`).join(", ")}`}>
                {row.parts.map((p, i) => {
                  const share = Math.max(0, p.value) / total;
                  if (share <= 0) return null;
                  const key = `${row.name}/${p.label}`;
                  return (
                    <span
                      key={p.label}
                      className={`sim-seg${p.hatched ? " is-hatched" : ""}${hover === key ? " is-hover" : ""}`}
                      style={{ flexGrow: share, backgroundColor: ink(i), color: TEXT_ON }}
                      title={`${p.label}: ${format(p.value)}`}
                      onMouseEnter={() => setHover(key)}
                      onMouseLeave={() => setHover(null)}
                    >
                      {share >= 0.12 ? format(p.value) : ""}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <p className="sim-readout" aria-live="polite">
        {hover ? (() => {
          const [name, label] = hover.split("/");
          const part = rows.find((r) => r.name === name)?.parts.find((p) => p.label === label);
          return part ? `${name}: ${label} ${format(part.value)}` : "";
        })() : " "}
      </p>
      <TableView
        caption={title}
        head={["", ...labels]}
        rows={rows.map((r) => [r.name, ...r.parts.map((p) => format(p.value))])}
      />
    </figure>
  );
}

/* ---------------- Line chart ---------------- */

export interface LineSeries {
  label: string;
  values: Array<{ x: number; y: number }>;
  dashed?: boolean;
}

export interface Marker {
  x: number;
  label: string;
}

const W = 640;
const PAD = { top: 22, right: 96, bottom: 34, left: 64 };

function niceTicks(min: number, max: number, count = 4): number[] {
  const span = max - min || 1;
  const raw = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) ?? raw;
  const start = Math.floor(min / step) * step;
  const ticks: number[] = [];
  // Keep going until a tick covers the maximum, so lines are never clipped at the top.
  for (let v = start; ticks.length < 2 || (ticks[ticks.length - 1] as number) < max; v += step) {
    ticks.push(Number(v.toPrecision(12)));
  }
  return ticks;
}

export function LineChart({
  title,
  series,
  xLabel,
  formatX,
  formatY,
  markers = [],
  height = 220,
}: {
  title: string;
  series: LineSeries[];
  xLabel: string;
  formatX: (x: number) => string;
  formatY: (y: number) => string;
  markers?: Marker[];
  height?: number;
}) {
  const [hoverX, setHoverX] = useState<number | null>(null);
  const xs = series[0]?.values.map((v) => v.x) ?? [];
  const all = series.flatMap((s) => s.values.map((v) => v.y)).filter(Number.isFinite);
  const yTicks = niceTicks(Math.min(0, ...all), Math.max(1, ...all));
  const yMin = yTicks[0] as number;
  const yMax = yTicks[yTicks.length - 1] as number;
  const xMin = xs[0] ?? 0;
  const xMax = xs[xs.length - 1] ?? 1;
  const iw = W - PAD.left - PAD.right;
  const ih = height - PAD.top - PAD.bottom;
  const sx = (x: number) => PAD.left + ((x - xMin) / (xMax - xMin || 1)) * iw;
  const sy = (y: number) => PAD.top + (1 - (Math.min(Math.max(y, yMin), yMax) - yMin) / (yMax - yMin || 1)) * ih;
  const xTicks = niceTicks(xMin, xMax, 6).filter((x) => x >= xMin && x <= xMax);

  const onMove = (e: React.MouseEvent<SVGRectElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const x = xMin + ((e.clientX - box.left) / box.width) * (xMax - xMin);
    const nearest = xs.reduce((best, v) => (Math.abs(v - x) < Math.abs(best - x) ? v : best), xs[0] ?? 0);
    setHoverX(nearest);
  };

  const readout =
    hoverX === null
      ? " "
      : `${formatX(hoverX)}: ${series
          .map((s) => `${s.label} ${formatY(s.values.find((v) => v.x === hoverX)?.y ?? NaN)}`)
          .join(", ")}`;

  return (
    <figure className="sim-chart">
      <figcaption>{title}</figcaption>
      {series.length > 1 && (
        <ul className="sim-legend" aria-hidden="true">
          {series.map((s, i) => (
            <li key={s.label}>
              <svg width="24" height="10" aria-hidden="true">
                <line x1="0" y1="5" x2="24" y2="5" stroke={ink(i)} strokeWidth="2" strokeDasharray={s.dashed ? "5 4" : undefined} />
              </svg>{" "}
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <svg viewBox={`0 0 ${W} ${height}`} className="sim-svg" role="img" aria-label={`${title}. ${readout}`}>
        {yTicks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={W - PAD.right} y1={sy(t)} y2={sy(t)} stroke={t === 0 ? RULE : GRID} strokeWidth="1" />
            <text x={PAD.left - 8} y={sy(t) + 4} textAnchor="end" className="sim-axis">
              {formatY(t)}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text key={t} x={sx(t)} y={height - PAD.bottom + 16} textAnchor="middle" className="sim-axis">
            {formatX(t)}
          </text>
        ))}
        <text x={PAD.left + iw / 2} y={height - 4} textAnchor="middle" className="sim-axis">
          {xLabel}
        </text>

        {markers.map((m) => (
          <g key={m.label}>
            <line x1={sx(m.x)} x2={sx(m.x)} y1={PAD.top - 6} y2={PAD.top + ih} stroke={RULE} strokeWidth="1" />
            <text x={sx(m.x) + 4} y={PAD.top - 8} className="sim-axis sim-marker-label">
              {m.label}
            </text>
          </g>
        ))}

        {series.map((s, i) => {
          const d = s.values.map((v, j) => `${j ? "L" : "M"}${sx(v.x).toFixed(1)},${sy(v.y).toFixed(1)}`).join("");
          const last = s.values[s.values.length - 1];
          return (
            <g key={s.label}>
              <path d={d} fill="none" stroke={ink(i)} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? "6 5" : undefined} />
              {last && (
                <text x={sx(last.x) + 6} y={sy(last.y) + 4} className="sim-axis sim-end-label">
                  {s.label}
                </text>
              )}
            </g>
          );
        })}

        {hoverX !== null && (
          <g pointerEvents="none">
            <line x1={sx(hoverX)} x2={sx(hoverX)} y1={PAD.top} y2={PAD.top + ih} stroke={RULE} strokeWidth="1" />
            {series.map((s, i) => {
              const v = s.values.find((p) => p.x === hoverX);
              return v ? <circle key={s.label} cx={sx(v.x)} cy={sy(v.y)} r="4.5" fill={ink(i)} stroke="#06041A" strokeWidth="2" /> : null;
            })}
          </g>
        )}
        <rect
          x={PAD.left}
          y={PAD.top}
          width={iw}
          height={ih}
          fill="transparent"
          onMouseMove={onMove}
          onMouseLeave={() => setHoverX(null)}
        />
      </svg>
      <p className="sim-readout" aria-hidden="true">
        {readout}
      </p>
      <TableView
        caption={title}
        head={[xLabel, ...series.map((s) => s.label)]}
        rows={xs.map((x) => [formatX(x), ...series.map((s) => formatY(s.values.find((v) => v.x === x)?.y ?? NaN))])}
      />
    </figure>
  );
}
