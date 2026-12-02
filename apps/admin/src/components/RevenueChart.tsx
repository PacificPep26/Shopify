import { useMemo, useState } from "react";
import { Button, Table, type TableColumn } from "@shoptify/ui";
import { formatVnd } from "../lib/format";
import type { AnalyticsDayPoint } from "../types";

export interface RevenueChartProps {
  days: number;
  byDay: AnalyticsDayPoint[];
  compact?: boolean;
}

const vnDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Ho_Chi_Minh",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function formatShortDate(isoDate: string): string {
  const parts = isoDate.split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

function buildTimeline(
  days: number,
  byDay: AnalyticsDayPoint[]
): AnalyticsDayPoint[] {
  const map = new Map<string, AnalyticsDayPoint>();
  for (const point of byDay) {
    if (point?.date) {
      map.set(point.date, point);
    }
  }

  const now = Date.now();
  const result: AnalyticsDayPoint[] = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const dateKey = vnDateFormatter.format(new Date(now - i * 86_400_000));
    const existing = map.get(dateKey);
    result.push(
      existing ?? {
        date: dateKey,
        orders: 0,
        revenue: 0,
      }
    );
  }
  return result;
}

export function RevenueChart({
  days,
  byDay,
  compact = false,
}: RevenueChartProps) {
  const [showTable, setShowTable] = useState(false);

  const timeline = useMemo(() => buildTimeline(days, byDay), [days, byDay]);
  const maxRevenue = useMemo(
    () => timeline.reduce((max, item) => Math.max(max, item.revenue || 0), 0),
    [timeline]
  );

  const nonZeroDays = useMemo(
    () => [...byDay].sort((a, b) => b.date.localeCompare(a.date)),
    [byDay]
  );

  const tableColumns: TableColumn<AnalyticsDayPoint>[] = [
    {
      key: "date",
      header: "Ngày",
      render: (row) => (
        <span className="font-medium text-[var(--color-text)]">
          {formatShortDate(row.date)} ({row.date})
        </span>
      ),
    },
    {
      key: "orders",
      header: "Số đơn",
      align: "right",
      render: (row) => row.orders,
    },
    {
      key: "revenue",
      header: "Doanh thu",
      align: "right",
      render: (row) => (
        <span className="whitespace-nowrap font-semibold text-[var(--color-text)]">
          {formatVnd(row.revenue)}
        </span>
      ),
    },
  ];

  if (byDay.length === 0) {
    return (
      <div className="rounded-[var(--radius-md)] border border-dashed border-[var(--color-border)] bg-[var(--color-bg)] p-[var(--space-6)] text-center text-[length:var(--font-base)] text-[var(--color-muted)]">
        Chưa có doanh thu phát sinh trong {days} ngày qua.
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
          Cao nhất: <strong className="text-[var(--color-text)]">{formatVnd(maxRevenue)}</strong>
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
              aria-label={`Biểu đồ cột doanh thu theo ngày trong ${days} ngày qua`}
              className={
                compact
                  ? "block h-36 w-full"
                  : "block h-48 w-full sm:h-56"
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
                const rev = Math.max(0, point.revenue || 0);
                const rawHeight =
                  maxRevenue > 0 ? (rev / maxRevenue) * chartHeight : 0;
                const barHeight =
                  rev > 0 ? Math.max(3, rawHeight) : 0;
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
                    <title>
                      {`${formatShortDate(point.date)}: ${formatVnd(rev)} (${point.orders} đơn)`}
                    </title>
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
            <caption>Doanh thu theo ngày ({days} ngày qua)</caption>
            <thead>
              <tr>
                <th scope="col">Ngày</th>
                <th scope="col">Số đơn</th>
                <th scope="col">Doanh thu</th>
              </tr>
            </thead>
            <tbody>
              {nonZeroDays.map((row) => (
                <tr key={row.date}>
                  <td>{row.date}</td>
                  <td>{row.orders}</td>
                  <td>{formatVnd(row.revenue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
