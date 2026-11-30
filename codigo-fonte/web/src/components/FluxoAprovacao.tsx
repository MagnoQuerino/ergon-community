import { useState } from 'react';
import { useT } from '../i18n/index.ts';
import { api } from '../lib/api.ts';
import type { PessoaAprova, TrilhaFluxo } from '../lib/cartao-tipo.ts';

/**
 * Aprovação colaborativa (rc.50, item 14): a trilha no cartão ("1 de 2 aprovaram · falta Eduardo", com o rosto e o
 * estado de cada um) e o "Pedir a outra pessoa" (o fluxo só deste pedido). As regras ficam em Segurança › Fluxos.
 */
const iniciais = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]!.toUpperCase()).join('');

export function TrilhaDoFluxo({ fluxo }: { fluxo: TrilhaFluxo }) {
  const t = useT();
  const total = fluxo.etapas.length;
  const atual = fluxo.etapas[fluxo.etapaAtual];
  const linha = fluxo.estado === 'aprovado' ? t('conversas.fluxo.aprovado') : fluxo.estado === 'recusado' ? t('conversas.fluxo.recusado')
    : [t('conversas.fluxo.resumo', { aprovaram: atual?.aprovaram ?? 0, precisa: atual?.precisa ?? 0 }),
      total > 1 ? t('conversas.fluxo.etapa', { n: fluxo.etapaAtual + 1, total }) : null,
      !fluxo.faltam.length || !atual ? null : atual.precisa - atual.aprovaram < fluxo.faltam.length
        ? t('conversas.fluxo.faltaDe', { n: atual.precisa - atual.aprovaram, nomes: fluxo.faltam.join(', ') })
        : t('conversas.fluxo.falta', { nomes: fluxo.faltam.join(', ') })].filter(Boolean).join(' · ');
  return (
    <div className="fluxo" aria-label={t(fluxo.origem === 'regra' ? 'conversas.fluxo.regra' : 'conversas.fluxo.avulso')}>
      <div className="fluxo__cab"><span className="fluxo__origem">{t(fluxo.origem === 'regra' ? 'conversas.fluxo.regra' : 'conversas.fluxo.avulso')}</span> <span>{linha}</span></div>
      <ol className="fluxo__etapas">
        {fluxo.etapas.map((e, i) => (
          <li key={i} className={`fluxo__etapa${i === fluxo.etapaAtual && fluxo.estado === 'aberto' ? ' fluxo__etapa--atual' : ''}`}>
            {e.candidatos.map((c) => {
              const v = e.votos.find((x) => x.id === c.id);
              const estado = v ? (v.voto === 'aprova' ? 'ok' : 'nao') : 'espera';
              const titulo = v ? `${c.nome}: ${t(v.voto === 'aprova' ? 'conversas.fluxo.aprovou' : 'conversas.fluxo.recusou')}${v.canal !== 'app' ? ` (${v.canal})` : ''}${v.comentario ? ` — ${v.comentario}` : ''}` : c.nome;
              return <span key={c.id} className={`fluxo__rosto fluxo__rosto--${estado}`} title={titulo} aria-label={titulo}>{iniciais(c.nome)}</span>;
            })}
          </li>
        ))}
      </ol>
      {fluxo.etapas.flatMap((e) => e.votos).filter((v) => v.comentario).map((v, i) => (
        <p key={i} className="fluxo__coment"><strong>{v.nome}</strong>: {v.comentario}</p>
      ))}
      {fluxo.cientes.length > 0 && <p className="fluxo__ciente">{t('conversas.fluxo.ciente', { nomes: fluxo.cientes.join(', ') })}</p>}
    </div>
  );
}

type Logica = 'um' | 'todos' | 'sequencia' | 'quorum';
/** O fluxo que a escolha monta (o mesmo formato do servidor: services/fluxos-aprovacao.ts). */
export function fluxoDaEscolha(ids: string[], logica: Logica, quantos: number) {
  const quem = ids.map((pessoa) => ({ pessoa }));
  if (logica === 'sequencia') return { etapas: ids.map((pessoa) => ({ quem: [{ pessoa }], precisa: 1 })) };
  return { etapas: [{ quem, precisa: logica === 'todos' ? 'todos' as const : logica === 'quorum' ? Math.min(Math.max(1, quantos), ids.length) : 1 }] };
}

/** Escolher quem aprova (pessoas e a lógica). */
export function EscolherAprovadores({ pessoas, enviando, onEnviar, onCancelar, erro }: {
  pessoas: PessoaAprova[]; enviando?: boolean; erro?: string | null;
  onEnviar: (fluxo: ReturnType<typeof fluxoDaEscolha>) => void; onCancelar?: () => void;
}) {
  const t = useT();
  const [ids, setIds] = useState<string[]>([]);
  const [logica, setLogica] = useState<Logica>('um');
  const [quantos, setQuantos] = useState(2);
  const [aviso, setAviso] = useState<string | null>(null);
  const podem = pessoas.filter((p) => p.papel !== 'viewer');
  return (
    <form className="fluxo-form" onSubmit={(ev) => {
      ev.preventDefault();
      if (!ids.length) { setAviso(t('conversas.fluxo.ninguem')); return; }
      setAviso(null); onEnviar(fluxoDaEscolha(ids, logica, quantos));
    }}>
      <fieldset className="fluxo-form__pessoas">
        <legend>{t('conversas.fluxo.quem')}</legend>
        {podem.map((p) => (
          <label key={p.id} className="fluxo-form__pessoa">
            <input type="checkbox" checked={ids.includes(p.id)} onChange={(ev) => setIds((x) => (ev.target.checked ? [...x, p.id] : x.filter((y) => y !== p.id)))} />
            <span>{p.nome}</span> <span className="muted small">{t(`conversas.fluxo.papel.${p.papel}`)}</span>
          </label>
        ))}
      </fieldset>
      {ids.length > 1 && (
        <label className="fluxo-form__logica">
          <span>{t('conversas.fluxo.como')}</span>
          <select value={logica} onChange={(ev) => setLogica(ev.target.value as Logica)}>
            {(['um', 'todos', 'sequencia', 'quorum'] as const).map((l) => <option key={l} value={l}>{t(`conversas.fluxo.${l}`)}</option>)}
          </select>
        </label>
      )}
      {ids.length > 1 && logica === 'quorum' && (
        <label className="fluxo-form__logica">
          <span>{t('conversas.fluxo.quantos')}</span>
          <input type="number" min={1} max={ids.length} value={quantos} onChange={(ev) => setQuantos(Number(ev.target.value))} />
        </label>
      )}
      {(aviso || erro) && <p className="error small" role="alert">{aviso ?? erro}</p>}
      <div className="fluxo-form__acoes">
        <button type="submit" className="btn btn--primary btn--sm" disabled={enviando}>{t('conversas.fluxo.enviar')}</button>
        {onCancelar && <button type="button" className="btn btn--sm" onClick={onCancelar}>{t('conversas.fluxo.cancelar')}</button>}
      </div>
    </form>
  );
}

/** "Pedir a outra pessoa" num cartão que espera: o fluxo só deste pedido. */
export function PedirAOutra({ proposalId, pessoas, onFeito }: { proposalId: string; pessoas: PessoaAprova[]; onFeito?: () => void }) {
  const t = useT();
  const [aberto, setAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  if (pessoas.length < 2) return null;
  if (!aberto) return <button type="button" className="btn btn--sm btn--ghost cmod__pedir" onClick={() => setAberto(true)}>{t('conversas.fluxo.pedir')}</button>;
  return (
    <EscolherAprovadores pessoas={pessoas} enviando={enviando} erro={erro} onCancelar={() => { setAberto(false); setErro(null); }}
      onEnviar={async (fluxo) => {
        setEnviando(true); setErro(null);
        try { await api.post(`/api/proposals/${proposalId}/fluxo`, fluxo); setAberto(false); onFeito?.(); }
        catch (e) { setErro((e as Error).message); }
        finally { setEnviando(false); }
      }} />
  );
}
