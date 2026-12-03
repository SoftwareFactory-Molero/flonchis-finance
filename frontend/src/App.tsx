import { useState, useEffect } from 'react';
import { dashboard, movements } from './api/client';
import { DashboardSummary, CategoryStat, Movement } from './types';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, PieChart, Pie, Cell, ResponsiveContainer, Legend } from 'recharts';
import UploadCSV from './components/UploadCSV';

const COLORS = ['#3b82f6','#ef4444','#10b981','#f59e0b','#8b5cf6','#ec4899','#06b6d4','#84cc16','#f97316','#6366f1'];

function App() {
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [byCategory, setByCategory] = useState<CategoryStat[]>([]);
  const [movementsList, setMovementsList] = useState<Movement[]>([]);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { page: String(page), page_size: '50' };
      if (search) params.search = search;
      if (filterCategory) params.category = filterCategory;

      const [summaryData, categoryData, movementsData] = await Promise.all([
        dashboard.summary({}),
        dashboard.byCategory({}),
        movements.list(params),
      ]);
      setSummary(summaryData);
      setByCategory(categoryData);
      setMovementsList(movementsData);
    } catch (e) {
      console.error('Error fetching data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, [page, search, filterCategory]);

  if (loading) return <div className="flex items-center justify-center h-screen">Loading...</div>;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      {/* Header */}
      <header className="bg-white border-b px-6 py-4">
        <h1 className="text-2xl font-bold text-gray-900">FlonchisFinance</h1>
      </header>

      <main className="p-6 max-w-7xl mx-auto space-y-6">
        {/* Upload CSV */}
        <UploadCSV onUploadComplete={fetchData} />

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
            <p className="text-sm text-gray-500">Ingresos</p>
            <p className="text-2xl font-bold text-green-600">€{summary?.income.toFixed(2) || '0.00'}</p>
          </div>
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
            <p className="text-sm text-gray-500">Gastos</p>
            <p className="text-2xl font-bold text-red-600">€{summary?.expenses.toFixed(2) || '0.00'}</p>
          </div>
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
            <p className="text-sm text-gray-500">Ahorro Neto</p>
            <p className={`text-2xl font-bold ${(summary?.savings || 0) >= 0 ? 'text-blue-600' : 'text-red-600'}`}>
              €{summary?.savings.toFixed(2) || '0.00'}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-wrap gap-4">
          <input
            type="text"
            placeholder="Buscar movimiento..."
            className="flex-1 min-w-[200px] px-4 py-2 border border-gray-300 rounded-lg"
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
          <select
            className="px-4 py-2 border border-gray-300 rounded-lg"
            value={filterCategory}
            onChange={e => setFilterCategory(e.target.value)}
          >
            <option value="">Todas las categorías</option>
            {[...new Set(byCategory.map(c => c.category))].map(cat => (
              <option key={cat} value={cat}>{cat}</option>
            ))}
          </select>
        </div>

        {/* Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
            <h2 className="text-lg font-semibold mb-4">Por Categoría</h2>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={byCategory}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value: number) => `€${value.toFixed(2)}`} />
                <Bar dataKey="total" fill="#3b82f6" name="Total" />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
            <h2 className="text-lg font-semibold mb-4">Distribución</h2>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={byCategory} dataKey="total" nameKey="category" cx="50%" cy="50%"
                  outerRadius={100} label={false}>
                  {byCategory.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(value: number) => `€${value.toFixed(2)}`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Movements Table */}
        <div className="bg-white rounded-xl p-6 shadow-sm border border-gray-200">
          <h2 className="text-lg font-semibold mb-4">Movimientos ({movementsList.length})</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b">
                  <th className="text-left py-2 px-3">Fecha</th>
                  <th className="text-left py-2 px-3">Descripción</th>
                  <th className="text-left py-2 px-3">Categoría</th>
                  <th className="text-right py-2 px-3">Importe</th>
                </tr>
              </thead>
              <tbody>
                {movementsList.map(m => (
                  <tr key={m.id} className="border-b hover:bg-gray-50">
                    <td className="py-2 px-3">{m.date}</td>
                    <td className="py-2 px-3">{m.description}</td>
                    <td className="py-2 px-3">
                      <span className="px-2 py-0.5 bg-gray-100 rounded-full text-xs">
                        {m.category || '—'}
                      </span>
                    </td>
                    <td className={`py-2 px-3 text-right font-mono ${m.amount >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {m.amount >= 0 ? '+' : ''}€{m.amount.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {/* Pagination */}
          <div className="flex justify-center mt-4 gap-2">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              className="px-3 py-1 bg-gray-200 rounded disabled:opacity-50">←</button>
            <span className="px-3 py-1">{page}</span>
            <button onClick={() => setPage(p => p + 1)}
              className="px-3 py-1 bg-gray-200 rounded">→</button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
