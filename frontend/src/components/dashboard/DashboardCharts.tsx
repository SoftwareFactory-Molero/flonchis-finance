import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CategoryStat } from '../../types';
import { useTheme } from '../../theme/ThemeContext';
import { EmptyState } from '../ui/EmptyState';
import { Skeleton } from '../ui/Skeleton';

const COLORS = [
  '#6366f1',
  '#8b5cf6',
  '#a855f7',
  '#d946ef',
  '#ec4899',
  '#f43f5e',
  '#f97316',
  '#eab308',
  '#22c55e',
  '#14b8a6',
  '#06b6d4',
  '#3b82f6',
];

interface DashboardChartsProps {
  byCategory: CategoryStat[];
  palette: Record<string, string>;
  isLoading: boolean;
}

export function DashboardCharts({ byCategory, palette, isLoading }: DashboardChartsProps) {
  const { resolvedDark } = useTheme();
  const gridColor = resolvedDark ? '#374151' : '#e5e7eb';
  const axisColor = resolvedDark ? '#9ca3af' : '#6b7280';
  const tooltipStyle = {
    backgroundColor: resolvedDark ? '#111827' : '#ffffff',
    border: `1px solid ${resolvedDark ? '#374151' : '#e5e7eb'}`,
    borderRadius: '8px',
    color: resolvedDark ? '#f3f4f6' : '#111827',
  };

  const chartData = useMemo(
    () => byCategory.map((entry) => ({ ...entry, total: Math.abs(entry.total) })),
    [byCategory],
  );

  if (isLoading && byCategory.length === 0) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-2xl" />
        <Skeleton className="h-80 rounded-2xl" />
      </div>
    );
  }

  if (byCategory.length === 0) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <EmptyState
          icon={<BarChartIcon />}
          title="Sin datos para este periodo"
          description="Cambia el rango o sube un CSV para ver las gráficas."
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="mb-4 flex items-center gap-2">
          <BarChartIcon />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Gastos por Categoría</h2>
        </div>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
            <XAxis dataKey="category" tick={{ fontSize: 11, fill: axisColor }} interval={0} />
            <YAxis tick={{ fontSize: 11, fill: axisColor }} />
            <Tooltip formatter={(value: number) => [`€${Math.abs(value).toFixed(2)}`, 'Importe']}
              contentStyle={tooltipStyle} />
            <Bar dataKey="total" name="Total" radius={[4, 4, 0, 0]} isAnimationActive={false}>
              {chartData.map((entry, index) => (
                <Cell key={entry.category} fill={palette[entry.category] || COLORS[index % COLORS.length]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </section>

      <section className="rounded-2xl border border-gray-200 bg-white p-6 shadow-sm dark:border-gray-800 dark:bg-gray-900">
        <div className="mb-4 flex items-center gap-2">
          <PieChartIcon />
          <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">Distribución</h2>
        </div>
        <ResponsiveContainer width="100%" height={280}>
          <PieChart>
            <Pie
              data={chartData}
              dataKey="total"
              nameKey="category"
              cx="50%"
              cy="50%"
              outerRadius={90}
              innerRadius={45}
              label={false}
              isAnimationActive={false}
            >
              {chartData.map((entry, index) => (
                <Cell key={`cell-${entry.category}`} fill={palette[entry.category] || COLORS[index % COLORS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(value: number) => `€${Math.abs(value).toFixed(2)}`}
              contentStyle={tooltipStyle} />
          </PieChart>
        </ResponsiveContainer>
        <div className="mt-1 flex flex-wrap justify-center gap-2">
          {chartData.map((entry, index) => (
            <div key={entry.category} className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-400">
              <div
                className="h-2.5 w-2.5 rounded-sm"
                style={{ backgroundColor: palette[entry.category] || COLORS[index % COLORS.length] }}
              />
              <span>{entry.category}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function BarChartIcon() {
  return (
    <svg className="h-5 w-5 text-indigo-600 dark:text-indigo-400" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M3 3v18h18" />
      <path d="M7 16v-5M12 16V7M17 16v-3" />
    </svg>
  );
}

function PieChartIcon() {
  return (
    <svg className="h-5 w-5 text-purple-600 dark:text-purple-400" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M21 12a9 9 0 1 0-9 9" />
      <path d="M21 3a15 15 0 0 0-12 9" />
    </svg>
  );
}