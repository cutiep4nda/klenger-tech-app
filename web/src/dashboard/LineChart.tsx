import {
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { formatDayMonth, formatRupiahShort } from "../lib/format";

const HEIGHT = 260;
const PAD = { top: 16, right: 16, bottom: 34, left: 68 };
const TIP_HALF = 112; // setengah lebar tooltip (14rem), untuk menjaga tooltip tetap di dalam kotak

/** Langkah sumbu yang "bulat": 1, 2, 5 × 10^n. */
function niceStep(raw: number): number {
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * pow;
}

function ticks(values: number[]) {
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const step = niceStep(Math.max(hi - lo, 1000) / 4);
  const min = Math.floor(lo / step) * step;
  const max = Math.ceil(hi / step) * step || step;
  const list: number[] = [];
  for (let v = min; v <= max + step / 2; v += step) list.push(v);
  return { min, max, list };
}

export interface ChartPoint {
  /** `YYYY-MM-DD`, label sumbu X. */
  date: string;
  /** Rupiah, sumbu Y. */
  value: number;
}

interface Props {
  /** Ganti referensi array hanya bila datanya berubah: rincian yang terbuka ditutup saat array berganti. */
  points: ChartPoint[];
  ariaLabel: string;
  /** Isi kotak rincian titik ke-i; `pinned` = dibuka dengan ketuk/klik/keyboard. */
  renderTip: (i: number, pinned: boolean) => ReactNode;
  /** Teks rincian titik ke-i untuk pembaca layar. */
  describe: (i: number) => string;
  /** Kelas tambahan untuk titik ke-i (mis. "lc-dot-neg"). */
  dotClass?: (i: number) => string;
}

/**
 * Grafik garis Rupiah per tanggal, SVG buatan sendiri tanpa pustaka/CDN.
 * Arahkan kursor ke titik untuk melihat rincian; di layar sentuh ketuk titik (rincian menetap).
 * Keyboard: panah kiri/kanan, Home/End, Escape; rincian juga dibacakan pembaca layar.
 */
export function LineChart({ points, ariaLabel, renderTip, describe, dotClass }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [active, setActive] = useState<number | null>(null);
  const [pinned, setPinned] = useState(false);

  // Lebar nyata kotak: grafik digambar dalam piksel asli agar teks dan titik tidak ikut melar.
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) =>
      setWidth(Math.floor(entry.contentRect.width)),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Data baru: rincian lama tidak berlaku lagi.
  useLayoutEffect(() => {
    setActive(null);
    setPinned(false);
  }, [points]);

  const n = points.length;
  const plotW = Math.max(width - PAD.left - PAD.right, 1);
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const { min, max, list: yTicks } = ticks(points.map((p) => p.value));
  const x = (i: number) =>
    PAD.left + (n === 1 ? plotW / 2 : (i * plotW) / (n - 1));
  const y = (v: number) => PAD.top + ((max - v) / (max - min)) * plotH;
  const labelEvery = Math.max(
    1,
    Math.ceil(n / Math.max(2, Math.floor(plotW / 64))),
  );
  const showDots = plotW / Math.max(n, 1) >= 10;

  const line = points
    .map(
      (p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`,
    )
    .join("");
  const area = n
    ? `${line}L${x(n - 1).toFixed(1)},${y(0)}L${x(0).toFixed(1)},${y(0)}Z`
    : "";

  function nearest(e: PointerEvent<SVGRectElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = e.clientX - rect.left;
    if (n === 1) return 0;
    return Math.min(
      n - 1,
      Math.max(0, Math.round((px / rect.width) * (n - 1))),
    );
  }

  function onKey(e: KeyboardEvent) {
    if (!n) return;
    const cur = active ?? -1;
    let next: number | null = null;
    if (e.key === "ArrowRight") next = Math.min(n - 1, cur + 1);
    else if (e.key === "ArrowLeft")
      next = Math.max(0, cur < 0 ? n - 1 : cur - 1);
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = n - 1;
    else if (e.key === "Escape") {
      setActive(null);
      setPinned(false);
      return;
    }
    if (next === null) return;
    e.preventDefault();
    setActive(next);
    setPinned(true);
  }

  const a = active !== null ? points[active] : null;
  const tipLeft =
    active !== null
      ? Math.min(
          Math.max(x(active), TIP_HALF),
          Math.max(width - TIP_HALF, TIP_HALF),
        )
      : 0;
  const tipBelow = a ? y(a.value) < 120 : false;

  return (
    <>
      <div
        ref={wrapRef}
        className="line-chart"
        tabIndex={0}
        role="group"
        aria-label={ariaLabel}
        onKeyDown={onKey}
      >
        {width > 0 && (
          <svg width={width} height={HEIGHT} aria-hidden="true">
            {yTicks.map((v) => (
              <g key={v}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y(v)}
                  y2={y(v)}
                  className={v === 0 ? "lc-zero" : "lc-grid"}
                />
                <text
                  x={PAD.left - 8}
                  y={y(v)}
                  className="lc-axis"
                  textAnchor="end"
                  dominantBaseline="middle"
                >
                  {formatRupiahShort(v)}
                </text>
              </g>
            ))}
            {points.map((p, i) =>
              i % labelEvery === 0 ||
              (i === n - 1 && (n - 1) % labelEvery > labelEvery / 2) ? (
                <text
                  key={p.date}
                  x={x(i)}
                  y={HEIGHT - 10}
                  className="lc-axis"
                  textAnchor={
                    n > 1 && i === 0
                      ? "start"
                      : n > 1 && i === n - 1
                        ? "end"
                        : "middle"
                  }
                >
                  {formatDayMonth(p.date)}
                </text>
              ) : null,
            )}
            <path d={area} className="lc-area" />
            <path d={line} className="lc-line" />
            {a && (
              <line
                x1={x(active!)}
                x2={x(active!)}
                y1={PAD.top}
                y2={PAD.top + plotH}
                className="lc-cursor"
              />
            )}
            {points.map((p, i) =>
              showDots || i === active ? (
                <circle
                  key={p.date}
                  cx={x(i)}
                  cy={y(p.value)}
                  r={i === active ? 6 : 4}
                  className={`lc-dot ${dotClass?.(i) ?? ""}`.trim()}
                />
              ) : null,
            )}
            {/* Area tangkap: titik terdekat dari posisi kursor/ketukan. */}
            <rect
              x={PAD.left - 8}
              y={0}
              width={plotW + 16}
              height={HEIGHT}
              className="lc-hit"
              onPointerMove={(e) => {
                if (e.pointerType === "mouse" && !pinned) setActive(nearest(e));
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === "mouse" && !pinned) setActive(null);
              }}
              onClick={(e) => {
                const i = nearest(e as unknown as PointerEvent<SVGRectElement>);
                if (pinned && i === active) {
                  setPinned(false);
                  setActive(null);
                } else {
                  setActive(i);
                  setPinned(true);
                }
              }}
            />
          </svg>
        )}
        {a && (
          <div
            className={`lc-tip${pinned ? " lc-tip-pinned" : ""}${tipBelow ? " lc-tip-below" : ""}`}
            style={{ left: tipLeft, top: y(a.value) }}
          >
            {renderTip(active!, pinned)}
          </div>
        )}
      </div>
      <p className="visually-hidden" aria-live="polite">
        {active !== null ? describe(active) : ""}
      </p>
    </>
  );
}
