import { motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowDownRight,
  ArrowUp,
  ArrowUpDown,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type { Category, Movement } from '../../types';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { formatSignedMoney } from '../../lib/format';
import { downloadCsv, movementsToCsv } from '../../lib/csv';
import { toLocalDateISO } from '../../lib/dateRange';
import { Button } from '../ui/button';
import { EmptyState } from '../ui/EmptyState';
import { Skeleton } from '../ui/Skeleton';

type SortField = 'date' | 'amount' | 'description';
type SortOrder = 'asc' | 'desc';

interface MovementsTableProps {
  movements: Movement[];
  total: number;
  page: number;
  pageCount: number;
  sort: SortField;
  order: SortOrder;
  onSortChange: (sort: SortField, order: SortOrder) => void;
  onPageChange: (page: number) => void;
  onEdit: (movement: Movement) => void;
  onDelete: (movement: Movement) => void;
  onRecategorize: (id: number, category: string) => void;
  onCreate: () => void;
  categories: Category[];
  palette: Record<string, string>;
  accountNameById: Record<number, string>;
  isLoading: boolean;
  isFetching: boolean;
  isMobile?: boolean;
}

function SortHeader({
  label,
  field,
  sort,
  order,
  onSortChange,
}: {
  label: string;
  field: SortField;
  sort: SortField;
  order: SortOrder;
  onSortChange: (sort: SortField, order: SortOrder) => void;
}) {
  const active = sort === field;
  const nextOrder: SortOrder = active ? (order === 'asc' ? 'desc' : 'asc') : field === 'description' ? 'asc' : 'desc';

  return (
    <th
      scope="col"
      aria-sort={active ? (order === 'asc' ? 'ascending' : 'descending') : 'none'}
      className="px-4 py-3 text-left font-semibold text-gray-700 dark:text-gray-300"
    >
      <button
        type="button"
        onClick={() => onSortChange(field, nextOrder)}
        className="inline-flex items-center gap-1 whitespace-nowrap hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:hover:text-gray-100"
      >
        {label}
        {active ? (
          order === 'asc' ? <ArrowUp className="h-3.5 w-3.5" /> : <ArrowDown className="h-3.5 w-3.5" />
        ) : (
          <ArrowUpDown className="h-3.5 w-3.5 text-gray-400" />
        )}
      </button>
    </th>
  );
}

export function MovementsTable({
  movements,
  total,
  page,
  pageCount,
  sort,
  order,
  onSortChange,
  onPageChange,
  onEdit,
  onDelete,
  onRecategorize,
  onCreate,
  categories,
  palette,
  accountNameById,
  isLoading,
  isFetching,
  isMobile: isMobileProp,
}: MovementsTableProps) {
  const isDesktopQuery = useMediaQuery('(min-width: 768px)');
  const isMobile = isMobileProp ?? !isDesktopQuery;

  const handleExport = () => {
    if (movements.length === 0) return;
    downloadCsv(`movimientos-${toLocalDateISO(new Date())}.csv`, movementsToCsv(movements));
  };

  const renderEmpty = () => (
    <EmptyState
      icon={<FileText className="h-6 w-6" />}
      title="No hay movimientos"
      description="Sube un CSV bancario o crea un movimiento manual para empezar."
      action={
        <Button size="sm" onClick={onCreate}>
          <Plus className="mr-1 h-4 w-4" /> Nuevo movimiento
        </Button>
      }
    />
  );

  const renderSkeleton = () => (
    <div className="space-y-3 p-4" aria-busy="true">
      {Array.from({ length: 5 }).map((_, index) => (
        <Skeleton key={index} className="h-12 w-full" />
      ))}
    </div>
  );

  return (
    <section className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:p-6 dark:border-gray-800 dark:bg-gray-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <FileText className="h-5 w-5 text-gray-500 dark:text-gray-400" />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">
            Movimientos{' '}
            <span className="text-sm font-normal text-gray-500 dark:text-gray-400">
              ({movements.length} de {total})
            </span>
          </h2>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExport} disabled={movements.length === 0}>
            <Download className="mr-1 h-4 w-4" /> Exportar CSV
          </Button>
          <Button size="sm" onClick={onCreate}>
            <Plus className="mr-1 h-4 w-4" /> Nuevo
          </Button>
        </div>
      </div>

      {isLoading && movements.length === 0 ? (
        renderSkeleton()
      ) : movements.length === 0 ? (
        renderEmpty()
      ) : isMobile ? (
        <div className={isFetching ? 'opacity-60 transition-opacity' : ''} aria-busy={isFetching}>
          {movements.map((movement, index) => {
            const color = palette[movement.category || ''] || '#e0e7ff';
            const textColor = movement.category ? (palette[movement.category || ''] || '#4338ca') : '#9ca3af';
            return (
              <motion.div
                key={movement.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(index, 5) * 0.02 }}
                className="border-b border-gray-100 py-4 last:border-0 dark:border-gray-800"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500 dark:text-gray-400">{movement.date}</p>
                    <p className="truncate font-medium text-gray-900 dark:text-gray-100" title={movement.description}>
                      {movement.description}
                    </p>
                    {movement.extra ? (
                      <p className="mt-0.5 truncate text-xs text-gray-400 dark:text-gray-500" title={movement.extra}>
                        {movement.extra}
                      </p>
                    ) : null}
                    <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                      {accountNameById[movement.account_id] ?? 'Cuenta'}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p
                      className={`font-mono font-semibold ${
                        movement.amount >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {formatSignedMoney(movement.amount)}
                    </p>
                    <div className="mt-2 flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => onEdit(movement)}
                        aria-label={`Editar ${movement.description}`}
                        className="rounded-lg p-2 text-gray-500 hover:bg-indigo-50 hover:text-indigo-600 dark:text-gray-400 dark:hover:bg-indigo-950 dark:hover:text-indigo-300"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(movement)}
                        aria-label={`Eliminar ${movement.description}`}
                        className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600 dark:text-gray-400 dark:hover:bg-red-950 dark:hover:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
                    style={{ backgroundColor: color + '20', color: textColor }}
                  >
                    {movement.category ? (
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: textColor }} />
                    ) : null}
                    {movement.category || 'Sin categoría'}
                  </span>
                  <select
                    value={movement.category || ''}
                    onChange={(event) => onRecategorize(movement.id, event.target.value)}
                    aria-label={`Cambiar categoría de ${movement.description}`}
                    className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-xs text-gray-700 focus:ring-2 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-200"
                  >
                    <option value="">Sin categoría</option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.name}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className={`overflow-x-auto rounded-xl border border-gray-200 dark:border-gray-800 ${isFetching ? 'opacity-60' : ''}`} aria-busy={isFetching}>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 dark:border-gray-800 dark:bg-gray-950">
                <SortHeader label="Fecha" field="date" sort={sort} order={order} onSortChange={onSortChange} />
                <SortHeader label="Descripción" field="description" sort={sort} order={order} onSortChange={onSortChange} />
                <th scope="col" className="px-4 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                  Cuenta
                </th>
                <th scope="col" className="px-4 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                  Categoría
                </th>
                <th scope="col" className="px-4 py-3 text-left font-semibold text-gray-700 dark:text-gray-300">
                  Cambiar
                </th>
                <SortHeader label="Importe" field="amount" sort={sort} order={order} onSortChange={onSortChange} />
                <th scope="col" className="px-4 py-3 text-right font-semibold text-gray-700 dark:text-gray-300">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {movements.map((movement, index) => {
                const color = palette[movement.category || ''] || '#e0e7ff';
                const textColor = movement.category ? (palette[movement.category || ''] || '#4338ca') : '#9ca3af';
                return (
                  <motion.tr
                    key={movement.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: Math.min(index, 5) * 0.02 }}
                    className="border-b border-gray-100 transition-colors hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800/50"
                  >
                    <td className="px-4 py-3 whitespace-nowrap text-gray-700 dark:text-gray-300">{movement.date}</td>
                    <td className="max-w-[320px] px-4 py-3">
                      <div className="truncate font-medium text-gray-900 dark:text-gray-100" title={movement.description}>
                        {movement.description}
                      </div>
                      {movement.extra ? (
                        <div className="truncate text-xs text-gray-400 dark:text-gray-500" title={movement.extra}>
                          {movement.extra}
                        </div>
                      ) : null}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-gray-600 dark:text-gray-400">
                      {accountNameById[movement.account_id] ?? 'Cuenta'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium"
                        style={{ backgroundColor: color + '20', color: textColor }}
                      >
                        {movement.category ? (
                          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: textColor }} />
                        ) : null}
                        {movement.category || '—'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={movement.category || ''}
                        onChange={(event) => onRecategorize(movement.id, event.target.value)}
                        aria-label={`Cambiar categoría de ${movement.description}`}
                        className="rounded-lg border border-gray-300 bg-white px-2 py-1 text-xs text-gray-700 focus:ring-2 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-200"
                      >
                        <option value="">Sin categoría</option>
                        {categories.map((category) => (
                          <option key={category.id} value={category.name}>
                            {category.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold">
                      <span
                        className={`inline-flex items-center justify-end gap-1 ${
                          movement.amount >= 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400'
                        }`}
                      >
                        {movement.amount >= 0 ? (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowDownRight className="h-3.5 w-3.5" />
                        )}
                        {formatSignedMoney(movement.amount)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onEdit(movement)}
                          aria-label={`Editar ${movement.description}`}
                          title="Editar"
                          className="rounded-lg p-2 text-gray-500 hover:bg-indigo-50 hover:text-indigo-600 dark:text-gray-400 dark:hover:bg-indigo-950 dark:hover:text-indigo-300"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDelete(movement)}
                          aria-label={`Eliminar ${movement.description}`}
                          title="Eliminar"
                          className="rounded-lg p-2 text-gray-500 hover:bg-red-50 hover:text-red-600 dark:text-gray-400 dark:hover:bg-red-950 dark:hover:text-red-300"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-4 flex flex-col items-center justify-between gap-3 border-t border-gray-200 pt-4 sm:flex-row dark:border-gray-800">
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Página {page} de {pageCount} · {total} movimientos
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page - 1)}
            disabled={page === 1 || isFetching}
          >
            <ChevronLeft className="mr-1 h-4 w-4" /> Anterior
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= pageCount || isFetching}
          >
            Siguiente <ChevronRight className="ml-1 h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}