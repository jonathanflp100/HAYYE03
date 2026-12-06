import * as React from 'react';
import { flexRender, type RowData, type SortingState } from '@tanstack/react-table';
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from '@tanstack/react-table/legacy';
import {
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Inbox,
  Search,
} from 'lucide-react';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { SelectField } from '@/src/components/ui/select';
import { Skeleton } from '@/src/components/ui/skeleton';
import { cn, exportToCsv, type CsvColumn } from '@/src/lib/utils';

export type ColumnDef<TData extends RowData, TValue = unknown> = LegacyColumnDef<TData, TValue>;

interface DataTableProps<TData extends RowData> {
  data: TData[];
  columns: ColumnDef<TData, unknown>[];
  csvColumns?: CsvColumn<TData>[];
  csvFilename?: string;
  loading?: boolean;
  searchPlaceholder?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  enableGlobalFilter?: boolean;
  toolbarExtra?: React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  onRowClick?: (row: TData) => void;
  defaultPageSize?: number;
}

export function DataTable<TData extends RowData>({
  data,
  columns,
  csvColumns,
  csvFilename = 'hayye-exportacao',
  loading = false,
  searchPlaceholder = 'Buscar na tabela...',
  searchValue,
  onSearchChange,
  enableGlobalFilter = true,
  toolbarExtra,
  emptyTitle = 'Nenhum registro encontrado',
  emptyDescription = 'Ajuste os filtros aplicados ou aguarde novos lançamentos.',
  emptyAction,
  onRowClick,
  defaultPageSize = 10,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [internalFilter, setInternalFilter] = React.useState('');

  const controlledSearch = searchValue !== undefined && onSearchChange !== undefined;
  const globalFilter = controlledSearch ? searchValue : internalFilter;

  const table = useLegacyTable<TData>({
    data,
    columns,
    state: {
      sorting,
      globalFilter: controlledSearch ? '' : globalFilter,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: controlledSearch ? undefined : setInternalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageIndex: 0,
        pageSize: defaultPageSize,
      },
    },
  });

  const filteredRows = table.getFilteredRowModel().rows.map((r) => r.original);

  const handleExportCsv = () => {
    if (csvColumns && csvColumns.length > 0) {
      exportToCsv(csvFilename, filteredRows, csvColumns);
      return;
    }
    const autoColumns: CsvColumn<TData>[] = columns
      .filter((col) => 'accessorKey' in col && typeof col.accessorKey === 'string')
      .map((col) => {
        const key = (col as { accessorKey: string }).accessorKey;
        const header = typeof col.header === 'string' ? col.header : key;
        return {
          header,
          accessor: (row) => (row as Record<string, unknown>)[key] as string | number | boolean | null,
        };
      });
    if (autoColumns.length > 0) {
      exportToCsv(csvFilename, filteredRows, autoColumns);
    }
  };

  const pageIndex = table.getState().pagination.pageIndex;
  const pageSize = table.getState().pagination.pageSize;
  const totalFiltered = filteredRows.length;
  const startItem = totalFiltered === 0 ? 0 : pageIndex * pageSize + 1;
  const endItem = Math.min((pageIndex + 1) * pageSize, totalFiltered);

  return (
    <div className="rounded-xl border border-[#E6DFD1] bg-white">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 border-b border-[#EFEAE0] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          {enableGlobalFilter && (
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A8881]" />
              <Input
                value={globalFilter}
                onChange={(e) =>
                  controlledSearch
                    ? onSearchChange?.(e.target.value)
                    : setInternalFilter(e.target.value)
                }
                placeholder={searchPlaceholder}
                className="pl-9"
              />
            </div>
          )}
          {toolbarExtra}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={loading || filteredRows.length === 0}
          >
            <Download className="h-3.5 w-3.5" />
            Exportar CSV
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr
                key={headerGroup.id}
                className="border-b border-[#EFEAE0] bg-[#FAF7F0] text-xs font-medium text-[#5C6B63]"
              >
                {headerGroup.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  return (
                    <th key={header.id} className="whitespace-nowrap px-4 py-3 font-medium">
                      {header.isPlaceholder ? null : canSort ? (
                        <button
                          type="button"
                          onClick={header.column.getToggleSortingHandler()}
                          className="inline-flex items-center gap-1.5 text-left hover:text-[#163A2B] transition-colors"
                        >
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          <ArrowUpDown className="h-3 w-3 opacity-60" />
                        </button>
                      ) : (
                        flexRender(header.column.columnDef.header, header.getContext())
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-[#F1ECE2]">
            {loading ? (
              Array.from({ length: Math.min(pageSize, 6) }).map((_, rowIdx) => (
                <tr key={`skeleton-${rowIdx}`} className="h-12">
                  {columns.map((_, colIdx) => (
                    <td key={`skeleton-${rowIdx}-${colIdx}`} className="px-4 py-3">
                      <Skeleton className="h-4 w-full max-w-[160px]" />
                    </td>
                  ))}
                </tr>
              ))
            ) : table.getRowModel().rows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-6 py-12 text-center">
                  <div className="mx-auto flex max-w-sm flex-col items-center gap-2">
                    <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#F3EFE6] text-[#163A2B]">
                      <Inbox className="h-5 w-5" />
                    </div>
                    <p className="font-serif text-base font-semibold text-[#163A2B]">
                      {emptyTitle}
                    </p>
                    <p className="text-xs text-[#5C6B63] leading-relaxed">{emptyDescription}</p>
                    {emptyAction && <div className="mt-2">{emptyAction}</div>}
                  </div>
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => onRowClick?.(row.original)}
                  className={cn(
                    'transition-colors hover:bg-[#FBF8F2]/85',
                    onRowClick && 'cursor-pointer'
                  )}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-4 py-3 align-middle text-[#18241E]">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-col gap-3 border-t border-[#EFEAE0] px-4 py-3 text-xs text-[#5C6B63] sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 tabular-nums">
          <span>
            Mostrando <strong className="font-medium text-[#18241E]">{startItem}</strong> a{' '}
            <strong className="font-medium text-[#18241E]">{endItem}</strong> de{' '}
            <strong className="font-medium text-[#18241E]">{totalFiltered}</strong> registros
          </span>
          <div className="flex items-center gap-1.5">
            <span>Por página</span>
            <SelectField
              value={String(pageSize)}
              onChange={(e) => table.setPageSize(Number(e.target.value))}
              className="h-7 w-[72px] text-xs"
            >
              <option value="10">10</option>
              <option value="25">25</option>
              <option value="50">50</option>
              <option value="100">100</option>
            </SelectField>
          </div>
        </div>

        <div className="flex items-center gap-2 tabular-nums">
          <span>
            Página {table.getPageCount() === 0 ? 0 : pageIndex + 1} de {table.getPageCount()}
          </span>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              aria-label="Página anterior"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="h-7 w-7"
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              aria-label="Próxima página"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
