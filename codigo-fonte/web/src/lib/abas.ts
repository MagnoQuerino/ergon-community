/**
 * Abas pelo teclado (rc.51, padronização, peça 5 "Mostrar detalhes"): setas andam e dão a volta, Home e End vão às
 * pontas; qualquer outra tecla não muda nada (null).
 */
export function proximaAba(atual: number, tecla: string, total: number): number | null {
  if (total <= 0) return null;
  if (tecla === 'ArrowRight') return (atual + 1) % total;
  if (tecla === 'ArrowLeft') return (atual - 1 + total) % total;
  if (tecla === 'Home') return 0;
  if (tecla === 'End') return total - 1;
  return null;
}
