/** Página de gestión de categorías y reglas de categorización automática. */

import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import {
  Tags, Plus, Trash2, RefreshCw, Filter, AlertCircle,
  CheckCircle, Search, Save
} from 'lucide-react';
import { categories } from '../api/client';
import { CategoryRule } from '../types';

function CategoriesPage() {
  const [rules, setRules] = useState<CategoryRule[]>([]);
  const [uncategorized, setUncategorized] = useState<any[]>([]);
  const [categoriesList, setCategoriesList] = useState<string[]>([]);
  const [newKeyword, setNewKeyword] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [searchUncat, setSearchUncat] = useState('');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [rulesData, uncatData, catsData] = await Promise.all([
        categories.rules(),
        categories.uncategorized(50),
        categories.list(),
      ]);
      setRules(rulesData);
      setUncategorized(uncatData);
      setCategoriesList(catsData);
    } catch (e) {
      console.error('Error loading categories:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 4000);
  };

  const handleAddRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyword.trim() || !newCategory.trim()) return;
    try {
      await categories.createRule(newKeyword, newCategory);
      setNewKeyword('');
      setNewCategory('');
      await fetchData();
      showMsg('success', `Regla creada: "${newKeyword}" → ${newCategory}`);
    } catch (e: any) {
      showMsg('error', e.message || 'Error creando regla');
    }
  };

  const handleDeleteRule = async (id: number, keyword: string) => {
    if (!confirm(`¿Eliminar regla "${keyword}"?`)) return;
    try {
      await categories.deleteRule(id);
      await fetchData();
      showMsg('success', 'Regla eliminada');
    } catch (e: any) {
      showMsg('error', e.message || 'Error eliminando regla');
    }
  };

  const handleCategorize = async (id: number, category: string) => {
    try {
      await categories.categorize(id, category);
      await fetchData();
      showMsg('success', `Movimiento categorizado: ${category}`);
    } catch (e: any) {
      showMsg('error', e.message || 'Error categorizando');
    }
  };

  const handleReclassify = async () => {
    try {
      const result = await categories.reclassifyAll();
      showMsg('success', `${result.reclassified} movimiento(s) recategorizado(s)`);
      await fetchData();
    } catch (e: any) {
      showMsg('error', e.message || 'Error recategorizando');
    }
  };

  const filteredUncat = searchUncat
    ? uncategorized.filter(m =>
        m.description.toLowerCase().includes(searchUncat.toLowerCase())
      )
    : uncategorized;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="bg-gradient-to-br from-indigo-600 to-purple-600 p-3 rounded-xl shadow-lg"
        >
          <Tags className="w-6 h-6 text-white" />
        </motion.div>
        <div className="flex-1">
          <h1 className="text-2xl font-bold text-gray-900">Gestión de Categorías</h1>
          <p className="text-sm text-gray-500">
            Reglas de categorización automática + movimientos sin clasificar
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handleReclassify}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 text-sm font-medium shadow-sm"
          >
            <RefreshCw className="w-4 h-4" />
            Recategorizar
          </button>
          <button
            onClick={fetchData}
            className="flex items-center gap-2 px-3 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 text-sm"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Messages */}
      {msg && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-xl border ${
            msg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {msg.type === 'success' ? (
              <CheckCircle className="w-5 h-5" />
            ) : (
              <AlertCircle className="w-5 h-5" />
            )}
            <span className="font-medium">{msg.text}</span>
          </div>
        </motion.div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
        >
          <p className="text-sm text-gray-500 mb-1">Reglas activas</p>
          <p className="text-3xl font-bold text-indigo-600">{rules.length}</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
        >
          <p className="text-sm text-gray-500 mb-1">Categorías</p>
          <p className="text-3xl font-bold text-purple-600">{categoriesList.length}</p>
        </motion.div>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
        >
          <p className="text-sm text-gray-500 mb-1">Sin clasificar</p>
          <p className="text-3xl font-bold text-orange-600">{uncategorized.length}</p>
        </motion.div>
      </div>

      {/* Add Rule Form */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
      >
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Plus className="w-5 h-5 text-indigo-600" />
          Añadir regla de categorización
        </h2>
        <form onSubmit={handleAddRule} className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Palabra clave (se detecta en la descripción)
            </label>
            <input
              type="text"
              value={newKeyword}
              onChange={e => setNewKeyword(e.target.value)}
              placeholder="Ej: MERCADONA"
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            />
          </div>
          <div className="flex-1 min-w-[200px]">
            <label className="block text-xs font-medium text-gray-500 mb-1">
              Categoría destino
            </label>
            <select
              value={newCategory}
              onChange={e => setNewCategory(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
            >
              <option value="">Seleccionar categoría...</option>
              {categoriesList.map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
              <option value="Nuevo...">+ Crear nueva</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={!newKeyword.trim() || !newCategory}
            className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
          >
            <Save className="w-4 h-4 inline mr-1" />
            Añadir
          </button>
        </form>
      </motion.div>

      {/* Rules Table */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
      >
        <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Filter className="w-5 h-5 text-purple-600" />
          Reglas activas ({rules.length})
        </h2>
        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200">
                <th className="text-left py-3 px-4 font-semibold text-gray-700">ID</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Palabra clave</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Categoría</th>
                <th className="text-right py-3 px-4 font-semibold text-gray-700">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((rule, idx) => (
                <motion.tr
                  key={rule.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: idx * 0.03 }}
                  className="border-b border-gray-100 hover:bg-gray-50 transition-colors"
                >
                  <td className="py-3 px-4 text-gray-400 font-mono text-xs">#{rule.id}</td>
                  <td className="py-3 px-4 font-medium text-gray-900">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-indigo-50 text-indigo-700 font-mono text-xs">
                      {rule.keyword}
                    </span>
                  </td>
                  <td className="py-3 px-4">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-700">
                      {rule.category}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => handleDeleteRule(rule.id, rule.keyword)}
                      className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                      title="Eliminar regla"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </motion.tr>
              ))}
              {rules.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-gray-500">
                    <Filter className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p className="text-lg font-medium">Sin reglas</p>
                    <p className="text-sm">Añade reglas para categorizar automáticamente</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </motion.div>

      {/* Uncategorized Movements */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-orange-500" />
            Movimientos sin clasificar ({filteredUncat.length})
          </h2>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Filtrar..."
              value={searchUncat}
              onChange={e => setSearchUncat(e.target.value)}
              className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-sm w-60"
            />
          </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-gray-200">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-orange-50 border-b border-orange-200">
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Fecha</th>
                <th className="text-left py-3 px-4 font-semibold text-gray-700">Descripción</th>
                <th className="text-right py-3 px-4 font-semibold text-gray-700">Importe</th>
                <th className="text-right py-3 px-4 font-semibold text-gray-700">Categorizar</th>
              </tr>
            </thead>
            <tbody>
              {filteredUncat.map((m, idx) => (
                <motion.tr
                  key={m.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: idx * 0.02 }}
                  className="border-b border-gray-100 hover:bg-gray-50 transition-colors"
                >
                  <td className="py-3 px-4 text-gray-700">{m.date}</td>
                  <td className="py-3 px-4 text-gray-900 font-medium max-w-[300px] truncate">
                    {m.description}
                  </td>
                  <td className={`py-3 px-4 text-right font-mono font-semibold ${m.amount >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    €{Math.abs(m.amount).toFixed(2)}
                    {m.amount >= 0 ? '' : ''}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <select
                      value={selectedCategory}
                      onChange={e => {
                        if (e.target.value) {
                          handleCategorize(m.id, e.target.value);
                          setSelectedCategory('');
                        }
                      }}
                      className="px-3 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 text-xs"
                    >
                      <option value="">Asignar...</option>
                      {categoriesList.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </td>
                </motion.tr>
              ))}
              {filteredUncat.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-12 text-center text-gray-500">
                    <CheckCircle className="w-12 h-12 mx-auto mb-3 text-emerald-300" />
                    <p className="text-lg font-medium">¡Todo clasificado!</p>
                    <p className="text-sm">No hay movimientos sin categoría</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </motion.div>
    </div>
  );
}

export default CategoriesPage;
