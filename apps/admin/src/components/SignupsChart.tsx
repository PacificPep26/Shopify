import { useCallback } from "react";
import type { TableColumn } from "@shoptify/ui";
import { formatNumber } from "../lib/format";
import type { PlatformSignupPoint } from "../types";
import { DailyBarChart, formatShortDate } from "./DailyBarChart";

export interface SignupsChartProps {
  days?: number;
  signupsByDay: PlatformSignupPoint[];
}

const tableColumns: TableColumn<PlatformSignupPoint>[] = [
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
    key: "organizations",
    header: "Tổ chức mới",
    align: "right",
    render: (row) => (
      <span className="whitespace-nowrap font-semibold text-[var(--color-text)]">
        {formatNumber(row.organizations)}
      </span>
    ),
  },
];

const srColumns = [
  { header: "Ngày", render: (row: PlatformSignupPoint) => row.date },
  {
    header: "Tổ chức mới",
    render: (row: PlatformSignupPoint) => row.organizations,
  },
];

/** Biểu đồ cột số tổ chức đăng ký mới theo ngày trong 30 ngày qua. */
export function SignupsChart({ days = 30, signupsByDay }: SignupsChartProps) {
  const createZeroPoint = useCallback(
    (date: string): PlatformSignupPoint => ({
      date,
      organizations: 0,
    }),
    []
  );

  return (
    <DailyBarChart
      days={days}
      points={signupsByDay}
      getValue={(point) => point.organizations || 0}
      formatMaxValue={(max) => `${formatNumber(max)} tổ chức`}
      formatTooltip={(point) =>
        `${formatShortDate(point.date)}: ${formatNumber(point.organizations)} tổ chức mới`
      }
      createZeroPoint={createZeroPoint}
      emptyMessage={`Chưa có tổ chức nào đăng ký mới trong ${days} ngày qua.`}
      ariaLabel={`Biểu đồ cột đăng ký mới theo ngày trong ${days} ngày qua`}
      tableCaption={`Đăng ký tổ chức mới theo ngày (${days} ngày qua)`}
      tableColumns={tableColumns}
      srColumns={srColumns}
    />
  );
}
