// Busca nas Configurações (rc.51, padronização, ponto 9): o campo no topo e os resultados no lugar das abas enquanto há
// texto. Cada resultado diz onde fica, o padrão e o que muda; clicar leva à aba, abre o que estiver recolhido e realça
// a opção. O índice e a busca estão em lib/busca-config.ts.
import { useMemo } from 'react';
import { useIdioma, useT } from '../i18n/index.ts';
import { buscarOpcoes, type OpcaoCfg } from '../lib/busca-config.ts';
import { Icon } from './Icon.tsx';

export function CampoBuscaConfig({ q, onQ }: { q: string; onQ: (q: string) => void }) {
  const t = useT();
  return (
    <label className="cfg-busca">
      <Icon name="search" size={15} />
      <input type="search" value={q} onChange={(e) => onQ(e.target.value)} placeholder={t('configuracoes.busca.exemplo')} aria-label={t('configuracoes.busca.rotulo')}
        aria-controls="cfg-busca-resultados" onKeyDown={(e) => { if (e.key === 'Escape' && q) { e.preventDefault(); onQ(''); } }} />
    </label>
  );
}

export function ResultadosBuscaConfig({ q, pode, onIr }: { q: string; pode: (o: OpcaoCfg) => boolean; onIr: (o: OpcaoCfg) => void }) {
  const t = useT();
  const idioma = useIdioma();
  // a busca procura no idioma da tela: o texto vem do dicionário na hora
  const res = useMemo(() => buscarOpcoes(q, t, pode), [q, idioma, pode]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <section id="cfg-busca-resultados" className="cfg-busca__res" aria-live="polite">
      <p className="muted small">{res.length ? t('configuracoes.busca.achadas', { n: res.length }) : t('configuracoes.busca.nada', { q: q.trim() })}</p>
      <ul>
        {res.map((r) => (
          <li key={r.opcao.id}>
            <button type="button" className="cfg-busca__item" onClick={() => onIr(r.opcao)}>
              <span className="cfg-busca__onde">{r.onde}{r.opcao.avancado ? ` › ${t('configuracoes.busca.avancado')}` : ''}</span>
              <b className="cfg-busca__rotulo">{r.rotulo}</b>
              <span className="cfg-pm">
                {r.padrao && <span className="cfg-pm__padrao">{t('configuracoes.busca.padrao', { valor: r.padrao })}</span>}
                <span className="cfg-pm__muda">{r.muda}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Leva a opção à vista depois de trocar de aba: espera ela aparecer (as abas carregam o que mostram), abre o que a
 * esconde (o "Avançado" e os blocos recolhidos), rola até ela e a realça por um instante. Sem achar em 4 s, desiste quieto.
 */
export function levarAte(alvo: string): void {
  const inicio = Date.now();
  const tentar = () => {
    const el = document.getElementById(alvo);
    if (!el) { if (Date.now() - inicio < 4000) window.setTimeout(tentar, 120); return; }
    for (let p: HTMLElement | null = el.parentElement; p; p = p.parentElement) {
      if (p instanceof HTMLDetailsElement && !p.open) p.open = true;
      if (p.classList.contains('bloco') && !p.classList.contains('bloco--aberto')) p.querySelector<HTMLButtonElement>(':scope > .bloco__cab .bloco__botao')?.click();
    }
    const caixa = el.closest<HTMLElement>('.field, .compactar, .check, .card, .bloco') ?? el;
    const reduzir = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    caixa.scrollIntoView({ block: 'center', behavior: reduzir ? 'auto' : 'smooth' });
    caixa.classList.add('cfg-achado');
    window.setTimeout(() => caixa.classList.remove('cfg-achado'), 2400);
    const foco = el.matches('input, select, textarea, button') ? el : el.querySelector<HTMLElement>('input, select, button');
    foco?.focus({ preventScroll: true });
  };
  window.setTimeout(tentar, 60);
}
