interface DayPoint {
  day: string; // YYYY-MM-DD
  visitors: number;
  views: number;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function shortDay(day: string): string {
  const [, m, d] = day.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

/** A rounded-up top for the vertical axis, so the gridlines land on tidy numbers. */
function niceMax(value: number): number {
  if (value <= 4) return 4;
  const step = value <= 10 ? 2 : value <= 20 ? 5 : value <= 50 ? 10 : value <= 100 ? 20 : 50;
  return Math.ceil(value / step) * step;
}

/** Unique visitors per day as bars, with total views as a lighter line over
 * them. Both are counts, so they share one axis. */
export default function DailyVisitorsChart({ data }: { data: DayPoint[] }) {
  if (data.length === 0) return null;

  const width = 600;
  const height = 220;
  const padLeft = 34;
  const padRight = 12;
  const padTop = 16;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const top = niceMax(Math.max(...data.map((d) => Math.max(d.visitors, d.views))));
  const slot = plotW / data.length;
  const barW = Math.max(3, slot * 0.6);
  const xCenter = (i: number) => padLeft + slot * i + slot / 2;
  const yFor = (v: number) => padTop + (1 - v / top) * plotH;

  const linePath = data
    .map((d, i) => `${i === 0 ? "M" : "L"} ${xCenter(i).toFixed(1)} ${yFor(d.views).toFixed(1)}`)
    .join(" ");

  const gridValues = [0, top / 2, top];
  // About six day labels along the bottom, always including the latest day.
  const labelStep = Math.max(1, Math.ceil(data.length / 6));
  const showLabel = (i: number) => (data.length - 1 - i) % labelStep === 0;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full"
      role="img"
      aria-label="Unique visitors and total views per day"
    >
      {gridValues.map((g) => (
        <g key={g}>
          <line
            x1={padLeft}
            y1={yFor(g)}
            x2={width - padRight}
            y2={yFor(g)}
            stroke="var(--line)"
            strokeWidth={1}
          />
          <text
            x={padLeft - 6}
            y={yFor(g) + 4}
            textAnchor="end"
            fill="var(--ink-faint)"
            className="text-[22px] sm:text-[10px]"
          >
            {g}
          </text>
        </g>
      ))}

      {data.map((d, i) => (
        <g key={d.day}>
          <rect
            x={xCenter(i) - barW / 2}
            y={yFor(d.visitors)}
            width={barW}
            height={Math.max(0, yFor(0) - yFor(d.visitors))}
            rx={2}
            fill="var(--brand)"
          >
            <title>{`${shortDay(d.day)}: ${d.visitors} unique visitor${d.visitors === 1 ? "" : "s"}, ${d.views} view${d.views === 1 ? "" : "s"}`}</title>
          </rect>
          {showLabel(i) && (
            <text
              x={xCenter(i)}
              y={height - 10}
              textAnchor="middle"
              fill="var(--ink-faint)"
              className="text-[22px] sm:text-[10px]"
            >
              {shortDay(d.day)}
            </text>
          )}
        </g>
      ))}

      <path
        d={linePath}
        fill="none"
        stroke="var(--gold)"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {data.map((d, i) => (
        <circle key={d.day} cx={xCenter(i)} cy={yFor(d.views)} r={2.5} fill="var(--gold)" />
      ))}
    </svg>
  );
}
