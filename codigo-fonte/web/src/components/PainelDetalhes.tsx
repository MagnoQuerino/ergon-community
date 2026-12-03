// Painel "Mostrar detalhes" (rc.51, padronização, peça 5): ao lado no computador, por cima no celular, com abas.
// Esc fecha e devolve o foco a quem abriu; as abas andam pelas setas (lib/abas.ts).
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Icon } from './Icon.tsx';
import { proximaAba } from '../lib/abas.ts';
import { useT } from '../i18n/index.ts';

export interface AbaDetalhe { id: string; rotulo: string; conteudo: ReactNode }

export function PainelDetalhes({ titulo, abas, onFechar, inicial }: { titulo: string; abas: AbaDetalhe[]; onFechar: () => void; inicial?: string }) {
  const t = useT();
  const base = useId();
  const [ativa, setAtiva] = useState(() => Math.max(0, abas.findIndex((a) => a.id === inicial)));
  const botoes = useRef<Array<HTMLButtonElement | null>>([]);
  const quemAbriu = useRef<Element | null>(typeof document !== 'undefined' ? document.activeElement : null);

  useEffect(() => {
    botoes.current[ativa]?.focus();
    const esc = (ev: KeyboardEvent) => { if (ev.key === 'Escape') { ev.stopPropagation(); fechar(); } };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
    // só ao abrir
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const fechar = () => { onFechar(); (quemAbriu.current as HTMLElement | null)?.focus?.(); };
  const escolher = (i: number) => { setAtiva(i); botoes.current[i]?.focus(); };

  return (
    <aside className="painel-detalhes" aria-label={titulo}>
      <div className="painel-detalhes__alca" aria-hidden="true" />
      <div className="painel-detalhes__cab">
        <b>{titulo}</b>
        <button className="icon-btn" onClick={fechar} aria-label={t('geral.comum.fechar')} title={t('geral.comum.fechar')}><Icon name="x" size={16} /></button>
      </div>
      {abas.length > 1 && (
        <div className="painel-detalhes__abas" role="tablist" aria-label={titulo}>
          {abas.map((a, i) => (
            <button key={a.id} ref={(el) => { botoes.current[i] = el; }} role="tab" id={`${base}-t${i}`} aria-controls={`${base}-p${i}`}
              aria-selected={i === ativa} tabIndex={i === ativa ? 0 : -1} onClick={() => escolher(i)}
              onKeyDown={(ev) => { const n = proximaAba(i, ev.key, abas.length); if (n !== null) { ev.preventDefault(); escolher(n); } }}>
              {a.rotulo}
            </button>
          ))}
        </div>
      )}
      {abas.map((a, i) => (
        <div key={a.id} className="painel-detalhes__aba" role={abas.length > 1 ? 'tabpanel' : undefined} id={`${base}-p${i}`}
          aria-labelledby={abas.length > 1 ? `${base}-t${i}` : undefined} hidden={i !== ativa}>
          {i === ativa && a.conteudo}
        </div>
      ))}
    </aside>
  );
}
