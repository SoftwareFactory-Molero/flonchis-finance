export function errorMessage(error: unknown, fallback = 'Error inesperado'): string {
  return error instanceof Error ? error.message : fallback;
}