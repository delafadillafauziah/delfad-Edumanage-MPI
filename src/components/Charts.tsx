import {useState} from 'react';
import {formatRupiah} from '../utils/formatters';

export interface BarSeriesItem {
  label: string;
  value: number;
  sublabel?: string;
}

interface HorizontalBarChartProps {
  title: string;
  subtitle: string;
  items: BarSeriesItem[];
  unit?: string;
  accentTone?: 'pink' | 'purple';
}

export function HorizontalBarChart({
  title,
  subtitle,
  items,
  unit = '',
  accentTone = 'pink',
}: HorizontalBarChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const maxValue = Math.max(...items.map((i) => i.value), 1);

  return (
    <div className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
      <div className="mb-4">
        <h3 className="font-display text-base font-semibold text-white">
          {title}
        </h3>
        <p className="text-xs text-[#FBCFE8]/75">{subtitle}</p>
      </div>

      {items.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-400">
          Belum ada data untuk ditampilkan.
        </p>
      ) : (
        <div className="space-y-3">
          {items.map((item, index) => {
            const pct = Math.round((item.value / maxValue) * 100);
            const isHovered = hoveredIdx === index;
            const barClass =
              accentTone === 'pink'
                ? isHovered
                  ? 'bg-gradient-to-r from-[#EC4899] to-[#A855F7]'
                  : 'bg-gradient-to-r from-[#BE185D] to-[#7E22CE]'
                : isHovered
                  ? 'bg-gradient-to-r from-[#A855F7] to-[#EC4899]'
                  : 'bg-gradient-to-r from-[#7E22CE] to-[#EC4899]';

            return (
              <div
                key={item.label}
                onMouseEnter={() => setHoveredIdx(index)}
                onMouseLeave={() => setHoveredIdx(null)}
                className="space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-200 truncate">
                    {item.label}
                  </span>
                  <span className="font-mono font-semibold text-[#FBCFE8] tabular-nums shrink-0">
                    {item.value}
                    {unit ? ` ${unit}` : ''}
                    {item.sublabel ? ` (${item.sublabel})` : ''}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${barClass}`}
                    style={{
                      width: `${Math.max(pct, item.value > 0 ? 6 : 0)}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export interface DonutSegment {
  label: string;
  value: number;
  color: string;
}

interface DonutChartCardProps {
  title: string;
  subtitle: string;
  segments: DonutSegment[];
  centerLabel: string;
}

export function DonutChartCard({
  title,
  subtitle,
  segments,
  centerLabel,
}: DonutChartCardProps) {
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const total = segments.reduce((acc, s) => acc + s.value, 0);

  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  const arcs = segments.reduce<
    Array<
      DonutSegment & {
        pct: number;
        dashLength: number;
        dashOffset: number;
      }
    >
  >((acc, seg) => {
    const prevOffset =
      acc.length > 0
        ? acc[acc.length - 1].dashOffset + acc[acc.length - 1].dashLength
        : 0;
    const pct = total > 0 ? seg.value / total : 0;
    const dashLength = pct * circumference;
    acc.push({
      ...seg,
      pct,
      dashLength,
      dashOffset: prevOffset,
    });
    return acc;
  }, []);

  const activeSegment = activeIndex !== null ? segments[activeIndex] : null;

  return (
    <div className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
      <div className="mb-4">
        <h3 className="font-display text-base font-semibold text-white">
          {title}
        </h3>
        <p className="text-xs text-[#FBCFE8]/75">{subtitle}</p>
      </div>

      <div className="flex flex-col items-center gap-5 sm:flex-row">
        <div className="relative flex h-36 w-36 shrink-0 items-center justify-center sm:h-40 sm:w-40">
          <svg
            viewBox="0 0 160 160"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label={title}
          >
            <circle
              cx="80"
              cy="80"
              r={radius}
              fill="transparent"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="18"
            />
            {arcs.map((arc, idx) => (
              <circle
                key={arc.label}
                cx="80"
                cy="80"
                r={radius}
                fill="transparent"
                stroke={arc.color}
                strokeWidth={activeIndex === idx ? 21 : 18}
                strokeDasharray={`${arc.dashLength} ${circumference}`}
                strokeDashoffset={-arc.dashOffset}
                className="cursor-pointer transition-all duration-150"
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
              />
            ))}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="font-display text-2xl font-bold text-white tabular-nums">
              {activeSegment ? activeSegment.value : total}
            </span>
            <span className="max-w-[88px] text-[11px] font-medium text-[#FBCFE8] truncate">
              {activeSegment ? activeSegment.label : centerLabel}
            </span>
          </div>
        </div>

        <div className="w-full min-w-0 flex-1 space-y-2">
          {segments.map((seg, idx) => {
            const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
            return (
              <div
                key={seg.label}
                onMouseEnter={() => setActiveIndex(idx)}
                onMouseLeave={() => setActiveIndex(null)}
                className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
                  activeIndex === idx ? 'bg-white/10' : 'hover:bg-white/5'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-3 w-3 shrink-0 rounded-sm"
                    style={{backgroundColor: seg.color}}
                    aria-hidden="true"
                  />
                  <span className="font-medium text-slate-200 truncate">
                    {seg.label}
                  </span>
                </div>
                <span className="font-mono font-semibold text-[#FBCFE8] tabular-nums shrink-0">
                  {seg.value} ({pct}%)
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

interface FinanceBarChartProps {
  title: string;
  subtitle: string;
  pemasukan: number;
  pengeluaran: number;
  categories: Array<{
    kategori: string;
    jenis: 'Pemasukan' | 'Pengeluaran';
    total: number;
  }>;
}

export function FinanceSummaryChart({
  title,
  subtitle,
  pemasukan,
  pengeluaran,
  categories,
}: FinanceBarChartProps) {
  const maxVal = Math.max(
    pemasukan,
    pengeluaran,
    ...categories.map((c) => c.total),
    1,
  );

  return (
    <div className="min-w-0 rounded-2xl border border-white/10 bg-[#12121A] p-4 sm:p-5">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="font-display text-base font-semibold text-white">
            {title}
          </h3>
          <p className="text-xs text-[#FBCFE8]/75">{subtitle}</p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#EC4899]" />
            <span className="text-slate-300">Pemasukan</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-[#9333EA]" />
            <span className="text-slate-300">Pengeluaran</span>
          </div>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-[#EC4899]/25 bg-gradient-to-br from-[#BE185D]/20 to-transparent p-3.5">
          <div className="text-xs font-medium text-[#FBCFE8]">
            Total Pemasukan
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums break-words">
            {formatRupiah(pemasukan)}
          </div>
        </div>
        <div className="rounded-xl border border-[#9333EA]/25 bg-gradient-to-br from-[#7E22CE]/20 to-transparent p-3.5">
          <div className="text-xs font-medium text-[#E9D5FF]">
            Total Pengeluaran
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums break-words">
            {formatRupiah(pengeluaran)}
          </div>
        </div>
      </div>

      <div className="space-y-3">
        {categories.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-400">
            Belum ada rincian transaksi keuangan.
          </p>
        ) : (
          categories.map((cat) => {
            const widthPct = Math.round((cat.total / maxVal) * 100);
            const isIncome = cat.jenis === 'Pemasukan';
            return (
              <div key={`${cat.jenis}-${cat.kategori}`} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-200 truncate">
                    {cat.kategori}
                  </span>
                  <span className="font-mono font-semibold text-[#FBCFE8] tabular-nums shrink-0">
                    {formatRupiah(cat.total)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      isIncome
                        ? 'bg-gradient-to-r from-[#BE185D] to-[#EC4899]'
                        : 'bg-gradient-to-r from-[#7E22CE] to-[#A855F7]'
                    }`}
                    style={{width: `${Math.max(widthPct, 5)}%`}}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
