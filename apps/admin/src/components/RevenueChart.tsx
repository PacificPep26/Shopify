import { useCallback } from "react";
import type { TableColumn } from "@shoptify/ui";
import { formatVnd } from "../lib/format";
import type { AnalyticsDayPoint } from "../types";
import { DailyBarChart, formatShortDate } from "./DailyBarChart";

export interface RevenueChartProps {
  days: number;
  byDay: AnalyticsDayPoint[];
  compact?: boolean;
}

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

const srColumns = [
  { header: "Ngày", render: (row: AnalyticsDayPoint) => row.date },
  { header: "Số đơn", render: (row: AnalyticsDayPoint) => row.orders },
  { header: "Doanh thu", render: (row: AnalyticsDayPoint) => formatVnd(row.revenue) },
];

export function RevenueChart({
  days,
  byDay,
  compact = false,
}: RevenueChartProps) {
  const createZeroPoint = useCallback(
    (date: string): AnalyticsDayPoint => ({
      date,
      orders: 0,
      revenue: 0,
    }),
    []
  );

  return (
    <DailyBarChart
      days={days}
      points={byDay}
      compact={compact}
      getValue={(point) => point.revenue || 0}
      formatMaxValue={formatVnd}
      formatTooltip={(point) =>
        `${formatShortDate(point.date)}: ${formatVnd(Math.max(0, point.revenue || 0))} (${point.orders} đơn)`
      }
      createZeroPoint={createZeroPoint}
      emptyMessage={`Chưa có doanh thu phát sinh trong ${days} ngày qua.`}
      ariaLabel={`Biểu đồ cột doanh thu theo ngày trong ${days} ngày qua`}
      tableCaption={`Doanh thu theo ngày (${days} ngày qua)`}
      tableColumns={tableColumns}
      srColumns={srColumns}
    />
  );
}
