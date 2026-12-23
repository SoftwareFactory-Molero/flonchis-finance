import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ThemeProvider } from './ThemeProvider';
import { useTheme } from './ThemeContext';

function Probe() {
  const { theme, resolvedDark, setTheme } = useTheme();
  return (
    <>
      <output data-testid="state">{`${theme}:${resolvedDark ? 'dark' : 'light'}`}</output>
      <button type="button" onClick={() => setTheme('dark')}>
        activar oscuro
      </button>
      <button type="button" onClick={() => setTheme('light')}>
        activar claro
      </button>
    </>
  );
}

describe('ThemeProvider', () => {
  it('aplica y persiste el tema elegido', async () => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');

    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );

    expect(screen.getByTestId('state')).toHaveTextContent('system:light');
    await userEvent.click(screen.getByRole('button', { name: 'activar oscuro' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem('flonchis-theme')).toBe('dark');
    expect(screen.getByTestId('state')).toHaveTextContent('dark:dark');
  });

  it('respeta el tema guardado', () => {
    localStorage.setItem('flonchis-theme', 'dark');
    document.documentElement.classList.remove('dark');

    render(
      <ThemeProvider>
        <Probe />
      </ThemeProvider>,
    );

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(screen.getByTestId('state')).toHaveTextContent('dark:dark');
  });
});