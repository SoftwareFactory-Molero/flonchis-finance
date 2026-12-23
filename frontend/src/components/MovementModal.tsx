import { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AlertCircle, Loader2, X } from 'lucide-react';
import type { Account, Category, Movement, MovementInput } from '../types';
import { errorMessage } from '../lib/errors';
import { toLocalDateISO } from '../lib/dateRange';
import { Button } from './ui/button';

type ModalMode = 'create' | 'edit';

interface MovementModalProps {
  open: boolean;
  mode: ModalMode;
  movement: Movement | null;
  accounts: Account[];
  categories: Category[];
  onClose: () => void;
  onSubmit: (data: MovementInput, mode: ModalMode, movement: Movement | null) => Promise<void>;
}

const formSchema = z.object({
  account_id: z
    .string()
    .trim()
    .min(1, 'Selecciona una cuenta')
    .refine((value) => Number.isFinite(Number(value)) && Number(value) > 0, 'Selecciona una cuenta'),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha inválida'),
  description: z
    .string()
    .trim()
    .min(1, 'La descripción es obligatoria')
    .max(500, 'Máximo 500 caracteres'),
  amount: z
    .string()
    .trim()
    .refine((value) => value !== '' && Number.isFinite(Number(value)), 'Importe inválido'),
  category: z.string(),
  value_date: z.string(),
  balance: z.string(),
  extra: z.string().max(1000, 'Máximo 1000 caracteres'),
});

type FormValues = z.infer<typeof formSchema>;

const emptyForm: FormValues = {
  account_id: '',
  date: toLocalDateISO(new Date()),
  description: '',
  amount: '',
  category: '',
  value_date: '',
  balance: '',
  extra: '',
};

export default function MovementModal({
  open,
  mode,
  movement,
  accounts,
  categories,
  onClose,
  onSubmit,
}: MovementModalProps) {
  const [formError, setFormError] = useState('');
  const [showDetails, setShowDetails] = useState(false);

  const form = useForm<FormValues>({
    defaultValues: emptyForm,
    resolver: zodResolver(formSchema),
  });

  useEffect(() => {
    if (!open) return;
    form.reset({
      account_id: movement ? String(movement.account_id) : accounts[0] ? String(accounts[0].id) : '',
      date: movement?.date ?? toLocalDateISO(new Date()),
      description: movement?.description ?? '',
      amount: movement ? String(movement.amount) : '',
      category: movement?.category ?? '',
      value_date: movement?.value_date ?? '',
      balance: movement?.balance != null ? String(movement.balance) : '',
      extra: movement?.extra ?? '',
    });
    setShowDetails(false);
    setFormError('');
  }, [open, mode, movement, accounts, form]);

  const submit = form.handleSubmit(async (values) => {
    setFormError('');
    try {
      await onSubmit(
        {
          account_id: Number(values.account_id),
          date: values.date,
          description: values.description.trim(),
          amount: Number(values.amount),
          category: values.category || null,
          value_date: values.value_date || null,
          balance: values.balance.trim() ? Number(values.balance) : null,
          extra: values.extra.trim() ? values.extra.trim() : null,
        },
        mode,
        movement,
      );
      onClose();
    } catch (error) {
      setFormError(errorMessage(error, 'No se pudo guardar el movimiento'));
    }
  });

  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-gray-200 bg-white p-6 shadow-xl dark:border-gray-800 dark:bg-gray-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold text-gray-900 dark:text-gray-100">
                {mode === 'edit' ? 'Editar movimiento' : 'Nuevo movimiento'}
              </Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {mode === 'edit'
                  ? 'Actualiza los datos del movimiento. Los cambios se guardan al pulsar Guardar.'
                  : 'Añade un gasto o ingreso a la cuenta seleccionada.'}
              </Dialog.Description>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Cerrar"
                className="rounded-lg p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 dark:hover:bg-gray-800 dark:hover:text-gray-200"
              >
                <X className="h-5 w-5" />
              </button>
            </Dialog.Close>
          </div>

          <form onSubmit={submit} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="movement-description" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Descripción
                </label>
                <input
                  id="movement-description"
                  autoComplete="off"
                  autoFocus={mode === 'create'}
                  aria-invalid={form.formState.errors.description ? true : undefined}
                  aria-describedby={form.formState.errors.description ? 'movement-description-error' : undefined}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 placeholder:text-gray-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100 dark:placeholder:text-gray-500"
                  placeholder="Nombre del movimiento"
                  {...form.register('description')}
                />
                {form.formState.errors.description ? (
                  <p id="movement-description-error" className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {form.formState.errors.description.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="movement-account" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Cuenta
                </label>
                <select
                  id="movement-account"
                  aria-invalid={form.formState.errors.account_id ? true : undefined}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                  {...form.register('account_id')}
                >
                  <option value="">Selecciona una cuenta</option>
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.name}
                    </option>
                  ))}
                </select>
                {form.formState.errors.account_id ? (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {form.formState.errors.account_id.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="movement-date" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Fecha
                </label>
                <input
                  id="movement-date"
                  type="date"
                  aria-invalid={form.formState.errors.date ? true : undefined}
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                  {...form.register('date')}
                />
                {form.formState.errors.date ? (
                  <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {form.formState.errors.date.message}
                  </p>
                ) : null}
              </div>

              <div>
                <label htmlFor="movement-amount" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Importe
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">€</span>
                  <input
                    id="movement-amount"
                    inputMode="decimal"
                    autoComplete="off"
                    aria-invalid={form.formState.errors.amount ? true : undefined}
                    aria-describedby={form.formState.errors.amount ? 'movement-amount-error' : undefined}
                    className="w-full rounded-lg border border-gray-300 bg-white py-2 pl-7 pr-3 text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                    placeholder="0.00"
                    {...form.register('amount')}
                  />
                </div>
                {form.formState.errors.amount ? (
                  <p id="movement-amount-error" className="mt-1 text-xs text-red-600 dark:text-red-400">
                    {form.formState.errors.amount.message}
                  </p>
                ) : null}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="movement-category" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                  Categoría
                </label>
                <select
                  id="movement-category"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                  {...form.register('category')}
                >
                  <option value="">Sin categoría</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.name}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <details
              open={showDetails}
              onToggle={(event) => setShowDetails(event.currentTarget.open)}
              className="rounded-lg border border-gray-200 dark:border-gray-800"
            >
              <summary className="cursor-pointer px-3 py-2 text-sm font-medium text-gray-700 dark:text-gray-300">
                Detalles opcionales
              </summary>
              <div className="grid gap-4 border-t border-gray-100 px-3 py-3 sm:grid-cols-2 dark:border-gray-800">
                <div>
                  <label htmlFor="movement-value-date" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Fecha valor
                  </label>
                  <input
                    id="movement-value-date"
                    type="date"
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                    {...form.register('value_date')}
                  />
                </div>
                <div>
                  <label htmlFor="movement-balance" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Saldo después
                  </label>
                  <input
                    id="movement-balance"
                    inputMode="decimal"
                    autoComplete="off"
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                    placeholder="Opcional"
                    {...form.register('balance')}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="movement-extra" className="mb-1 block text-sm font-medium text-gray-700 dark:text-gray-300">
                    Notas
                  </label>
                  <textarea
                    id="movement-extra"
                    rows={2}
                    maxLength={1000}
                    className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-gray-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500 dark:border-gray-700 dark:bg-gray-950 dark:text-gray-100"
                    placeholder="Nota opcional"
                    {...form.register('extra')}
                  />
                  {form.formState.errors.extra ? (
                    <p className="mt-1 text-xs text-red-600 dark:text-red-400">
                      {form.formState.errors.extra.message}
                    </p>
                  ) : null}
                </div>
              </div>
            </details>

            {formError ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{formError}</span>
              </div>
            ) : null}

            <div className="flex justify-end gap-2 pt-2">
              <Dialog.Close asChild>
                <Button variant="outline" type="button" disabled={form.formState.isSubmitting}>
                  Cancelar
                </Button>
              </Dialog.Close>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                {mode === 'edit' ? 'Actualizar' : 'Guardar movimiento'}
              </Button>
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}