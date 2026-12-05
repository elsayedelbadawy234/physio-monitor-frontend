import { useI18n, trNode } from "../../i18n";
import type { ReactNode } from "react";
import { cn } from "../../utils/cn";

export interface Column<T> {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  /** Applied to both th and td. */
  className?: string;
  /** Row header cell (th scope="row") instead of td. */
  rowHeader?: boolean;
}

interface DataTableProps<T> {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  minWidth?: number;
  maxHeight?: number;
  rowClassName?: (row: T) => string | undefined;
  compact?: boolean;
}

/** Scrollable, accessible table with a sticky header. Horizontal scroll stays inside the card. */
export default function DataTable<T>({ caption, columns, rows, rowKey, minWidth = 480, maxHeight, rowClassName, compact }: DataTableProps<T>) {
  const { t } = useI18n();
  const pad = compact ? "px-3 py-2" : "px-4 py-2.5";
  return (
    <div className="overflow-auto rounded-card-sm border border-white/10" style={maxHeight ? { maxHeight } : undefined} tabIndex={0} role="region" aria-label={t(caption)}>
      <table className="w-full border-collapse text-start text-[13px]" style={{ minWidth }}>
        <caption className="sr-only">{t(caption)}</caption>
        <thead className="sticky top-0 z-10 bg-navy-850 text-[11px] uppercase tracking-wider text-muted">
          <tr>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={cn("whitespace-nowrap font-semibold", pad, c.className)}>
                {trNode(t, c.header)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)} className={cn("border-t border-white/5 hover:bg-white/[0.04]", rowClassName?.(row))}>
              {columns.map((c) =>
                c.rowHeader ? (
                  <th key={c.key} scope="row" className={cn("font-medium text-ink", pad, c.className)}>
                    {trNode(t, c.cell(row))}
                  </th>
                ) : (
                  <td key={c.key} className={cn(pad, c.className)}>
                    {trNode(t, c.cell(row))}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
