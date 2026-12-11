import { useMemo, useState, type ReactNode } from "react";
import { Button, Table, type TableColumn } from "@shoptify/ui";

export interface DailyBarChartProps<T extends { date: string }> {
  days: number;
  points: T[];
  compact?: boolean;
  getValue: (point: T) => number;
  formatMaxValue: (maxValue: number) => string;
  formatTooltip: (point: T) => string;
  createZeroPoint: (date: string) => T;
  emptyMessage: string;
  ariaLabel: string;
  tableCaption: string;
  tableColumns: TableColumn<T>[];
  srColumns: Array<{
    header: string;
    render: (row: T) => ReactNode;
  }>;
}

const vnDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

function buildTimeline<T extends { date: string }>(
  days: number,
  points: T[],
  createZeroPoint: (date: string) => T
): T[] {
  const map = new Map<string, T>();
  for (const point of points) {
    if (point?.date) {
      map.set(point.date, point);
    }
  }

  const now = Date.now();
  const result: T[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const dateKey = vnDateFormatter.format(new Date(now - i * 86_400_000));
    result.push(map.get(dateKey) ?? createZeroPoint(dateKey));
  }
  return result;
}

/** Biểu đồ cột theo ngày có nút chuyển sang dạng bảng. */
export function DailyBarChart<T extends { date: string }>({
  days,
  points,
  compact = false,
  getValue,
  formatMaxValue,
  formatTooltip,
  createZeroPoint,
  emptyMessage,
  ariaLabel,
  tableCaption,
  tableColumns,
  srColumns,
}: DailyBarChartProps<T>) {
  const [showTable, setShowTable] = useState(false);

  const timeline = useMemo(
    () => buildTimeline(days, points, createZeroPoint),
    [days, points, createZeroPoint]
  );

  const maxValue = useMemo(
    () =>
      timeline.reduce(
        (max, item) => Math.max(max, getValue(item) || 0),
        0
      ),
    [timeline, getValue]
  );

  const nonZeroDays = useMemo(
    () => [...points].sort((a, b) => b.date.localeCompare(a.date)),
    [points]
  );

  if (points.length === 0) {
    return (
      <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-6)] text-center text-[length:var(--font-base)] text-[var(--color-muted)]">
        {emptyMessage}
      </div>
    );
  }

  const svgWidth = 600;
  const svgHeight = compact ? 140 : 180;
  const padTop = 10;
  const padBottom = 6;
  const chartHeight = svgHeight - padTop - padBottom;
  const slotWidth = svgWidth / Math.max(1, timeline.length);
  const barWidth = Math.max(2, Math.min(28, slotWidth * 0.72));

  const firstDate = timeline[0]?.date ?? "";
  const midDate = timeline[Math.floor(timeline.length / 2)]?.date ?? "";
  const lastDate = timeline[timeline.length - 1]?.date ?? "";

  return (
    <div className="flex flex-col gap-[var(--space-3)]">
      <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
        <span className="text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
          Cao nhất:{" "}
          <strong className="text-[var(--color-text)]">
            {formatMaxValue(maxValue)}
          </strong>
        </span>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowTable((prev) => !prev)}
        >
          {showTable ? "Xem biểu đồ" : "Xem dạng bảng"}
        </Button>
      </div>

      {showTable ? (
        <Table
          columns={tableColumns}
          data={nonZeroDays}
          rowKey="date"
          className="p-0"
        />
      ) : (
        <div className="flex flex-col gap-[var(--space-2)]">
          <div className="w-full overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-2)]">
            <svg
              viewBox={`0 0 ${svgWidth} ${svgHeight}`}
              role="img"
              aria-label={ariaLabel}
              className={
                compact ? "block h-36 w-full" : "block h-48 w-full sm:h-56"
              }
              preserveAspectRatio="none"
            >
              {[0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padTop + chartHeight * (1 - ratio);
                return (
                  <line
                    key={ratio}
                    x1={0}
                    y1={y}
                    x2={svgWidth}
                    y2={y}
                    stroke="var(--color-border)"
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                );
              })}
              <line
                x1={0}
                y1={padTop + chartHeight}
                x2={svgWidth}
                y2={padTop + chartHeight}
                stroke="var(--color-border)"
                strokeWidth={1}
              />

              {timeline.map((point, index) => {
                const val = Math.max(0, getValue(point) || 0);
                const rawHeight =
                  maxValue > 0 ? (val / maxValue) * chartHeight : 0;
                const barHeight = val > 0 ? Math.max(3, rawHeight) : 0;
                const x = index * slotWidth + (slotWidth - barWidth) / 2;
                const y = padTop + chartHeight - barHeight;
                return (
                  <rect
                    key={point.date}
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={Math.min(3, barWidth / 2)}
                    fill="var(--color-primary)"
                  >
                    <title>{formatTooltip(point)}</title>
                  </rect>
                );
              })}
            </svg>
          </div>

          <div className="flex items-center justify-between gap-[var(--space-2)] text-[length:calc(var(--font-base)*0.857)] text-[var(--color-muted)]">
            <span>{formatShortDate(firstDate)}</span>
            {days > 7 && <span>{formatShortDate(midDate)}</span>}
            <span>{formatShortDate(lastDate)}</span>
          </div>

          <table className="sr-only">
            <caption>{tableCaption}</caption>
            <thead>
              <tr>
                {srColumns.map((col) => (
                  <th key={col.header} scope="col">
                    {col.header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {nonZeroDays.map((row) => (
                <tr key={row.date}>
                  {srColumns.map((col) => (
                    <td key={col.header}>{col.render(row)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
