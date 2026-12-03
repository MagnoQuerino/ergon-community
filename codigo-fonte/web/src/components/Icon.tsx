// Ícones SVG inline mínimos (sem biblioteca externa); os desenhos ficam em lib/icones.ts.
import { PATHS, VIEWBOX } from '../lib/icones.ts';

export function Icon({ name, size = 18 }: { name: keyof typeof PATHS | string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox={VIEWBOX[name] ?? '0 0 24 24'} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name] ?? ''} />
    </svg>
  );
}
