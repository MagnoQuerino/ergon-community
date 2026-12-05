// A ficha do agente (rc.51, padronização, ponto 8): a mesma para todo agente e em todo lugar (a janela do agente, a
// conversa, a Cidade). Ver lib/ficha-agente.ts.
import { useRef, useState, type ReactNode } from 'react';
import type { PerfilVoz } from '../../../shared/vozes.ts';
import { daSemente, nomeDaFerramenta, notaDaFerramenta } from '../i18n/sementes.ts';
import { fmtNumero, useT } from '../i18n/index.ts';
import { api } from '../lib/api.ts';
import { estadoDe } from '../lib/estados.ts';
import { PAPEIS, estadoDaFerramenta, iconeDaFerramenta, ordenarFerramentas, papeisDoAgente, resumoDaMemoria, trocarPapel, type MeusPapeis, type Papel } from '../lib/ficha-agente.ts';
import { useResource } from '../lib/live.ts';
import type { Agent, AgentTool, MemoriaDoAgente } from '../lib/types.ts';
import { AgentAvatar } from './AgentAvatar.tsx';
import { modelName } from './AgentProfile.tsx';
import { ErroCartao } from './ErroCartao.tsx';
import { Estado } from './Estado.tsx';
import { Icon } from './Icon.tsx';
import { BotaoCompartilhar } from './Compartilhar.tsx';

/** Uma linha da ficha: o rótulo com o ícone do catálogo e o valor. */
function Linha({ icone, rotulo, children }: { icone: string; rotulo: string; children: ReactNode }) {
  return (
    <div className="ficha__linha">
      <dt className="ficha__rot"><Icon name={icone} size={14} />{rotulo}</dt>
      <dd className="ficha__val">{children}</dd>
    </div>
  );
}

/** As ferramentas em chips, com o ícone do catálogo; as paradas levam o selo do dicionário. */
export function ChipsDeFerramentas({ tools }: { tools: AgentTool[] }) {
  const t = useT();
  if (!tools.length) return <span className="muted">{t('agente.ficha.nenhuma')}</span>;
  return (
    <span className="ficha__chips">
      {ordenarFerramentas(tools).map((x) => {
        const e = estadoDaFerramenta(x.status);
        return (
          <span key={x.id} className={`ficha-chip${e ? ' ficha-chip--parada' : ''}`} title={notaDaFerramenta(x.id, x.note)}>
            <Icon name={iconeDaFerramenta(x.id)} size={13} />{nomeDaFerramenta(x.id, x.label)}{e && <Estado e={e} />}
          </span>
        );
      })}
    </span>
  );
}

/** O que a ficha sabe do agente: o perfil completo ou só parte dele (a conversa passa ferramentas, métodos e modelo). */
export interface DadosDaFicha {
  funcao?: string | null; setor?: string | null; bio?: string | null; modelo?: ReactNode; ferramentas?: AgentTool[]; metodos?: string[];
  voz?: ReactNode; memoria?: ReactNode; papeis?: ReactNode;
}

/** As linhas da ficha, na mesma ordem para todo agente; o que não veio não aparece. */
export function FichaLinhas({ d }: { d: DadosDaFicha }) {
  const t = useT();
  return (
    <>
      {d.bio && <p className="ficha__bio">{d.bio}</p>}
      <dl className="ficha">
        {d.funcao && <Linha icone="k-agente" rotulo={t('agente.ficha.funcao')}>{d.funcao}</Linha>}
        {d.setor && <Linha icone="k-setor" rotulo={t('agente.ficha.setor')}>{d.setor}</Linha>}
        {d.voz && <Linha icone="voz" rotulo={t('agente.ficha.voz')}>{d.voz}</Linha>}
        {d.modelo && <Linha icone="token" rotulo={t('agente.ficha.modelo')}>{d.modelo}</Linha>}
        {d.ferramentas && <Linha icone="k-ajuste" rotulo={t('agente.ficha.ferramentas')}><ChipsDeFerramentas tools={d.ferramentas} /></Linha>}
        {!!d.metodos?.length && <Linha icone="book" rotulo={t('agente.ficha.metodos')}><span className="ficha__chips">{d.metodos.map((s) => <span key={s} className="skill">{s}</span>)}</span></Linha>}
        {d.memoria && <Linha icone="k-memoria" rotulo={t('agente.ficha.memoria')}>{d.memoria}</Linha>}
        {d.papeis && <Linha icone="users" rotulo={t('agente.ficha.papeis')}>{d.papeis}</Linha>}
      </dl>
    </>
  );
}

/** A voz: o gênero e o ritmo, e ouvir a prévia ali mesmo (mudar fica no "Editar"). */
function Voz({ agentId }: { agentId: string }) {
  const t = useT();
  const r = useResource<{ perfil: PerfilVoz }>(`/api/agents/${agentId}/voz`, ['agents.changed']);
  const [tocando, setTocando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const p = r.data?.perfil;
  if (!p) return null;
  const ouvir = async () => {
    setTocando(true); setErro(null);
    try {
      const blob = await api.postBlob(`/api/agents/${agentId}/voz/previa`, {});
      const a = audio.current ?? (audio.current = new Audio());
      if (a.src.startsWith('blob:')) URL.revokeObjectURL(a.src);
      a.src = URL.createObjectURL(blob);
      await a.play();
    } catch (e) { setErro(e); } finally { setTocando(false); }
  };
  return (
    <>
      <span>{t(p.genero === 'f' ? 'agente.ficha.vozF' : 'agente.ficha.vozM')} · {t('agente.ficha.ritmo', { ritmo: fmtNumero(p.velocidade, { maximumFractionDigits: 2 }) })}</span>
      <button type="button" className="icon-btn icon-btn--sm ficha__ouvir" onClick={() => void ouvir()} disabled={tocando} aria-label={t('agente.ficha.ouvir')} title={t('agente.ficha.ouvir')}><Icon name="play" size={13} /></button>
      {!!erro && <ErroCartao titulo={t('agente.ficha.vozErro')} erro={erro} onTentarDeNovo={() => void ouvir()} />}
    </>
  );
}

/** A memória em números; o que espera a aprovação da pessoa é "Esperando você" (abre a aba Memória). */
function Memoria({ agentId, onAbrir }: { agentId: string; onAbrir?: () => void }) {
  const t = useT();
  const r = useResource<MemoriaDoAgente>(`/api/agents/${agentId}/memoria`, ['agents.memoria', 'agents.changed']);
  const m = resumoDaMemoria(r.data);
  if (!m) return null;
  if (!m.pronta) return <span className="muted">{t('agente.ficha.memoriaPreparando')}</span>;
  return (
    <>
      <span>{t('agente.ficha.anotacoes', { n: m.anotacoes })}</span>
      {m.pendentes > 0 && (onAbrir
        ? <button type="button" className="linkish ficha__acao" onClick={onAbrir} title={t('agente.ficha.abrirMemoria')}><Estado e="voce" /> {t('agente.ficha.paraAprovar', { n: m.pendentes })}</button>
        : <span className="ficha__acao"><Estado e="voce" /> {t('agente.ficha.paraAprovar', { n: m.pendentes })}</span>)}
    </>
  );
}

/** "Meus papéis" (rc.50, item 7) do ponto de vista do agente: tocar liga ou desliga este agente no papel. */
function Papeis({ agentId }: { agentId: string }) {
  const t = useT();
  const r = useResource<MeusPapeis>('/api/meus-papeis', []);
  const [erro, setErro] = useState<unknown>(null);
  const [indo, setIndo] = useState<Papel | null>(null);
  if (!r.data) return null;
  const meus = papeisDoAgente(r.data, agentId);
  const tocar = async (p: Papel) => {
    setIndo(p); setErro(null);
    try { await api.put('/api/meus-papeis', trocarPapel(r.data, agentId, p)); r.reload(); } catch (e) { setErro(e); } finally { setIndo(null); }
  };
  return (
    <>
      <span className="ficha__chips">
        {PAPEIS.map((p) => (
          <button key={p} type="button" className={`ficha-chip ficha-chip--papel${meus.includes(p) ? ' is-on' : ''}`} aria-pressed={meus.includes(p)} aria-busy={indo === p}
            disabled={indo !== null} onClick={() => void tocar(p)} title={t(meus.includes(p) ? 'agente.ficha.papelTirar' : 'agente.ficha.papelDar')}>
            {meus.includes(p) && <Icon name="check" size={12} />}{t(`agente.ficha.papel.${p}`)}
          </button>
        ))}
      </span>
      {!!erro && <ErroCartao titulo={t('agente.ficha.papelErro')} erro={erro} />}
    </>
  );
}

/**
 * A ficha completa de um agente pelo id (lê o perfil, a voz, a memória e os papéis). `lite`: o que quem abriu já sabe
 * (o cabeçalho aparece na hora). `cabecalho`: com retrato, nome e estado (a Cidade); a janela do agente já tem o dela.
 */
export function FichaAgente({ agentId, lite, cabecalho, acoes, onMemoria, onClose }: {
  agentId: string; lite?: Partial<Agent> & Pick<Agent, 'name'> | null; cabecalho?: boolean; acoes?: ReactNode; onMemoria?: () => void; onClose?: () => void;
}) {
  const t = useT();
  const r = useResource<Agent>(`/api/agents/${agentId}`, ['agents.changed']);
  const a = r.data?.id === agentId ? r.data : null;
  const cab = a ?? lite ?? null;
  const run = estadoDe('agente', a?.run_status ?? lite?.run_status ?? null);
  const desligado = (a?.status ?? lite?.status) === 'archived';
  return (
    <section className={`ficha-agente${cabecalho ? ' ficha-agente--cab' : ''}`} aria-label={t('agente.ficha.aria', { nome: cab?.name ?? '' })}>
      {cabecalho && cab && (
        <header className="ficha-agente__cab">
          <AgentAvatar agent={{ id: agentId, name: cab.name, color: cab.color ?? '#888', role: cab.role ?? '', char_key: cab.char_key ?? null, look_seed: cab.look_seed ?? null }} size={40} />
          <div className="ficha-agente__quem">
            <strong>{cab.name}</strong>
            <span className="ficha-agente__estado">{desligado ? <Estado e="desligado" /> : run ? <Estado e={run} /> : null}</span>
          </div>
          <BotaoCompartilhar alvo={{ tipo: 'agente', ref: agentId }} />
          {onClose && <button className="icon-btn" onClick={onClose} aria-label={t('agente.ficha.fechar')} title={t('agente.ficha.fechar')}><Icon name="x" /></button>}
        </header>
      )}
      {!a && r.error ? <ErroCartao titulo={t('agente.ficha.erro')} erro={r.error} onTentarDeNovo={r.reload} />
        : !a ? <p className="muted" role="status">{t('agente.ficha.lendo')}</p>
        : <FichaLinhas d={{
            funcao: daSemente(a.role), setor: daSemente(a.sector_name), bio: a.bio ? daSemente(a.bio) : null,
            voz: <Voz agentId={agentId} />, modelo: <ModeloDaFicha model={a.model} hint={a.model_hint} />,
            ferramentas: a.tools, metodos: a.skills, memoria: <Memoria agentId={agentId} onAbrir={onMemoria} />, papeis: desligado ? null : <Papeis agentId={agentId} />,
          }} />}
      {acoes && <div className="ficha-agente__acoes">{acoes}</div>}
    </section>
  );
}

/** O modelo pelo nome curto (o mesmo do seletor); sem modelo próprio, o padrão da conta e o tipo indicado. */
const DICA = { ponta: 'equipe.modelo.ponta', intermediário: 'equipe.modelo.intermediario', econômico: 'equipe.modelo.economico' } as const;
export function ModeloDaFicha({ model, hint }: { model: string | null; hint?: Agent['model_hint'] }) {
  const t = useT();
  return <>{modelName(model)}{!model && hint && DICA[hint] && <span className="muted">{t('equipe.perfil.indicado', { tipo: t(DICA[hint]) })}</span>}</>;
}
