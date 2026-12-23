/** Modal para crear/editar un movimiento. */

import { useEffect, useState } from 'react';
import { X, Loader2, AlertCircle } from 'lucide-react';
import { movements } from '../api/client';
import type { Account, Category, Movement, MovementInput, MovementUpdate } from '../types';

interface MovementModalProps {
  open: boolean;
  mode: 'create' | 'edit';
  movement: Movement | null;
  accounts: Account[];
  categories: Category[];
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}

interface FormState {
  account_id: number | string;
  date: string;
  description: string;
  amount: string;
  category: string;
  value_date: string;
  extra: string;
  balance: string;
}

const today = () => new Date().toISOString().split('T')[0];

const emptyForm = (accounts: Account[]): FormState => ({
  account_id: accounts[0]?.id ?? '',
  date: today(),
  description: '',
  amount: '',
  category: '',
  value_date: '',
  extra: '',
  balance: '',
});

export default function MovementModal({
  open,
  mode,
  movement,
  accounts,
  categories,
  onClose,
  onSaved,
}: MovementModalProps) {
  const [form, setForm] = useState<FormState>(() => emptyForm(accounts));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (mode === 'edit' && movement) {
      setForm({
        account_id: movement.account_id,
        date: movement.date,
        description: movement.description,
        amount: String(movement.amount),
        category: movement.category ?? '',
        value_date: movement.value_date ?? '',
        extra: movement.extra ?? '',
        balance: movement.balance !== null && movement.balance !== undefined ? String(movement.balance) : '',
      });
    } else {
      setForm(emptyForm(accounts));
    }
    setError('');
    setSaving(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, mode, movement?.id]);

  if (!open) return null;

  const update = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm(prev => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const amount = Number(form.amount);
    if (!form.description.trim()) {
      setError('La descripción es obligatoria.');
      return;
    }
    if (!form.date) {
      setError('La fecha es obligatoria.');
      return;
    }
    if (!form.account_id || !accounts.some(a => a.id === Number(form.account_id))) {
      setError('Selecciona una cuenta válida.');
      return;
    }
    if (!Number.isFinite(amount)) {
      setError('El importe debe ser un número.');
      return;
    }

    const payload: MovementInput = {
      account_id: Number(form.account_id),
      date: form.date,
      description: form.description.trim(),
      amount,
      category: form.category || null,
      value_date: form.value_date || null,
      extra: form.extra,
      balance: form.balance === '' ? null : Number(form.balance),
    };

    setSaving(true);
    try {
      if (mode === 'edit' && movement) {
        const update: MovementUpdate = { ...payload };
        await movements.update(movement.id, update);
      } else {
        await movements.create(payload);
      }
      await onSaved();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el movimiento');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-200 px-6 py-4">
          <h2 className="text-lg font-semibold text-gray-900">
            {mode === 'edit' ? 'Editar movimiento' : 'Nuevo movimiento'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg"
            aria-label="Cerrar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm">
              <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cuenta</label>
              <select
                value={form.account_id}
                onChange={e => update('account_id', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              >
                {accounts.map(a => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Fecha</label>
              <input
                type="date"
                value={form.date}
                onChange={e => update('date', e.target.value)}
                required
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Descripción</label>
            <input
              type="text"
              value={form.description}
              onChange={e => update('description', e.target.value)}
              required
              maxLength={500}
              placeholder="Ej: Compra supermercado"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Importe (€)</label>
              <input
                type="number"
                step="0.01"
                value={form.amount}
                onChange={e => update('amount', e.target.value)}
                required
                placeholder="-45.30"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
              />
              <p className="mt-1 text-xs text-gray-400">Negativo = gasto, positivo = ingreso.</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Categoría</label>
              <select
                value={form.category}
                onChange={e => update('category', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              >
                <option value="">Sin categoría</option>
                {categories.map(c => (
                  <option key={c.id} value={c.name}>{c.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Fecha de operación <span className="text-gray-400">(opcional)</span>
              </label>
              <input
                type="date"
                value={form.value_date}
                onChange={e => update('value_date', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Saldo después <span className="text-gray-400">(opcional)</span>
              </label>
              <input
                type="number"
                step="0.01"
                value={form.balance}
                onChange={e => update('balance', e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notas / datos extra <span className="text-gray-400">(opcional)</span>
            </label>
            <textarea
              value={form.extra}
              onChange={e => update('extra', e.target.value)}
              rows={2}
              maxLength={1000}
              placeholder="Referencia, concepto, etc."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || accounts.length === 0}
              className="flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              {saving ? 'Guardando...' : 'Guardar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}