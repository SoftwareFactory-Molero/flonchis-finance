import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../theme/ThemeContext';

export function ThemeToggle({ className = '' }: { className?: string }) {
  const { resolvedDark, setTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedDark ? 'light' : 'dark')}
      aria-label={resolvedDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
      title={resolvedDark ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border border-gray-200 bg-white text-gray-700 transition-colors hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 dark:border-gray-700 dark:bg-gray-900 dark:text-gray-200 dark:hover:bg-gray-800 dark:focus-visible:ring-offset-gray-950 ${className}`}
    >
      {resolvedDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}