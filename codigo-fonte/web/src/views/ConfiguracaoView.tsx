import { MinhaContaPanel, WorkspaceConfigPanel } from './ContaPanel.tsx';
import { AparenciaPanel } from '../components/AparenciaPanel.tsx';
import { AtalhosPanel } from './AtalhosPanel.tsx';
import { nomeDaFerramenta, notaDaFerramenta } from '../i18n/sementes.ts';
import { useEffect, useState } from 'react';
import { api } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';
import type { AgentTool, AiStatus, AppState, ComposicaoAgente, ComposicaoResumo, DailyLimit, ProcessLimit, Usage } from '../lib/types.ts';
import { PASSOS_OPCOES, PASSOS_PADRAO, chamadasTexto, compactarAjuda, compactarAtualizacao, compactarDepois, compactarRotulo, composicaoEstimada, composicaoIntro, composicaoNota, composicaoVazia, detalhe, fatias, passosAjuda, passosCompartilhado, passosDepois, tamanhoMedio } from '../lib/custo.ts';
import { ComputadorAjustes } from '../components/ComputadorAjustes.tsx';
import { fmtMoeda, fmtNumero, tn, useT } from '../i18n/index.ts';
import { TOOL_BADGE } from '../components/AgentProfile.tsx';
import { Icon } from '../components/Icon.tsx';
import { holdersText } from '../lib/team.ts';
import type { Me, VersionInfo } from '../lib/types.ts';

/** GET /api/ai/tools: cada ferramenta com quem a tem (contagem e até 3 nomes, o Coordenador primeiro). */
type ToolWithHolders = AgentTool & { holders?: { count: number; sample: string[] } };
import { SaudePanel } from './SaudePanel.tsx';
import { CapacidadesPanel, ConselhoCard } from '../components/CapacidadesPanel.tsx';
import { Bloco, Mosaico, Sobre, SubAbas } from '../components/Bloco.tsx';
import { ModelosEntrega } from '../components/ModelosEntrega.tsx';
import { SegurancaPanel } from './SegurancaPanel.tsx';
import { PessoasPanel } from './PessoasPanel.tsx';
import { AtualizacoesPanel } from './AtualizacoesPanel.tsx';
import { IdentidadeDocumentos } from '../components/IdentidadeDocumentos.tsx';
import { MusicCreditsBlock } from '../components/MusicButton.tsx';
import { ArrumarField, CotaLinhas, MemoriaField, PausaControle, RaciocinioField, ReservaCard, useAjustes } from '../components/AjustesEquipe.tsx';
import { lazy, Suspense, useCallback, type ComponentType } from 'react';
import { CampoBuscaConfig, ResultadosBuscaConfig, levarAte } from '../components/BuscaConfig.tsx';
import { PadraoMuda } from '../components/PadraoMuda.tsx';
import { ErroCartao } from '../components/ErroCartao.tsx';
import { podeVer, type AbaCfg, type OpcaoCfg } from '../lib/busca-config.ts';
import { CenaCabecalho } from '../arte/Cena.tsx';

// cliente do Ergon World (views/world), carregado sob demanda
const worldMod = Object.values(import.meta.glob<{ default: ComponentType }>('./world/WorldPanel.tsx'))[0];
const WorldPanel = worldMod ? lazy(worldMod) : null;


/** Configuração: as ferramentas da equipe (andamento, consumo), a conta, o workspace, a segurança e, para quem administra
 *  o Ergon neste computador, as pessoas e a saúde da instalação. */
export function ConfiguracaoView({ state, me, onMeChanged, reload }: { state: AppState; me: Me; onMeChanged: () => void; reload: () => void }) {
  const t = useT();
  const admin = me.admin;
  const [tab, setTab] = useState<AbaCfg>(() => (location.hash.includes('?atalhos') ? 'atalhos' : location.hash.includes('?conta') ? 'conta' : location.hash.includes('?documentos') ? 'documentos' : location.hash.includes('atualizacoes') ? 'atualizacoes' : location.hash.includes('?workspace') ? 'workspace' : location.hash.includes('seguranca') ? 'seguranca' : location.hash.includes('world') && WorldPanel ? 'world'
    : location.hash.includes('saude') && admin ? 'saude' : location.hash.includes('pessoas') && admin ? 'pessoas' : 'ia'));
  // o menu da conta abre Configurações › Minha conta (ou Workspace) mesmo com Configurações já aberta
  useEffect(() => {
    const ver = () => { if (location.hash.includes('?atalhos')) setTab('atalhos'); else if (location.hash.includes('?conta')) setTab('conta'); else if (location.hash.includes('?workspace')) setTab('workspace'); else if (location.hash.includes('?atualizacoes')) setTab('atualizacoes'); else if (location.hash.includes('?world') && WorldPanel) setTab('world'); };
    window.addEventListener('hashchange', ver);
    return () => window.removeEventListener('hashchange', ver);
  }, []);
  // rc.51 (ponto 9): a busca nas Configurações; com texto, os resultados ficam no lugar das abas
  const [q, setQ] = useState('');
  const pode = useCallback((o: OpcaoCfg) => podeVer(o, { admin, local: me.mode === 'local', world: !!WorldPanel }), [admin, me.mode]);
  const irPara = (o: OpcaoCfg) => {
    setQ('');
    if (o.sub) {
      // a sub-aba de Ferramentas da equipe vem do endereço (ao abrir) e do evento (já aberta)
      history.replaceState(null, '', `#configuracao?${o.sub}`);
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    }
    setTab(o.aba);
    levarAte(o.alvo);
  };
  const buscando = q.trim() !== '';
  return (
    <div className="page page--larga">
      <header className="page__head cena-cab">
        <h2>{t('configuracoes.titulo')}</h2>
        <CenaCabecalho tema="configuracoes" />
        <CampoBuscaConfig q={q} onQ={setQ} />
        <div className="tabs cfg-abas" role="tablist" hidden={buscando}>
          <button role="tab" id="cfg-aba-ia" aria-selected={tab === 'ia'} className={`tab ${tab === 'ia' ? 'tab--on' : ''}`} onClick={() => setTab('ia')}>{t('configuracoes.abas.ferramentas')}</button>
          <button role="tab" id="cfg-aba-conta" aria-selected={tab === 'conta'} className={`tab ${tab === 'conta' ? 'tab--on' : ''}`} onClick={() => setTab('conta')}>{t('configuracoes.abas.conta')}</button>
          <button role="tab" id="cfg-aba-workspace" aria-selected={tab === 'workspace'} className={`tab ${tab === 'workspace' ? 'tab--on' : ''}`} onClick={() => setTab('workspace')}>{t('configuracoes.abas.workspace')}</button>
          <button role="tab" id="cfg-aba-documentos" aria-selected={tab === 'documentos'} className={`tab ${tab === 'documentos' ? 'tab--on' : ''}`} onClick={() => setTab('documentos')}>{t('configuracoes.abas.documentos')}</button>
          <button role="tab" id="cfg-aba-aparencia" aria-selected={tab === 'aparencia'} className={`tab ${tab === 'aparencia' ? 'tab--on' : ''}`} onClick={() => setTab('aparencia')}>{t('configuracoes.abas.aparencia')}</button>
          <button role="tab" id="cfg-aba-atalhos" aria-selected={tab === 'atalhos'} className={`tab ${tab === 'atalhos' ? 'tab--on' : ''}`} onClick={() => setTab('atalhos')}>{t('configuracoes.abas.atalhos')}</button>
          <button role="tab" id="cfg-aba-seguranca" aria-selected={tab === 'seguranca'} className={`tab ${tab === 'seguranca' ? 'tab--on' : ''}`} onClick={() => setTab('seguranca')}>{t('configuracoes.abas.seguranca')}</button>
          {admin && me.mode === 'local' && <button role="tab" id="cfg-aba-pessoas" aria-selected={tab === 'pessoas'} className={`tab ${tab === 'pessoas' ? 'tab--on' : ''}`} onClick={() => setTab('pessoas')}>{t('configuracoes.abas.pessoas')}</button>}
          {WorldPanel && <button role="tab" id="cfg-aba-world" aria-selected={tab === 'world'} className={`tab ${tab === 'world' ? 'tab--on' : ''}`} onClick={() => setTab('world')}>{t('configuracoes.abas.contaErgon')}</button>}
          {me.mode === 'local' && <button role="tab" id="cfg-aba-atualizacoes" aria-selected={tab === 'atualizacoes'} className={`tab ${tab === 'atualizacoes' ? 'tab--on' : ''}`} onClick={() => setTab('atualizacoes')}>{t('configuracoes.abas.atualizacoes')}</button>}
          {admin && <button role="tab" id="cfg-aba-saude" aria-selected={tab === 'saude'} className={`tab ${tab === 'saude' ? 'tab--on' : ''}`} onClick={() => setTab('saude')}>{t('configuracoes.abas.saude')}</button>}
        </div>
      </header>
      {/* os cartões em mosaico: colunas sem buracos (cada cartão com a largura de ler; os botões perto do que fazem) */}
      {buscando && <ResultadosBuscaConfig q={q} pode={pode} onIr={irPara} />}
      <Mosaico className={`cfg-corpo cfg-corpo--${tab}`} hidden={buscando}>
  {tab === 'atalhos' ? <AtalhosPanel /> : tab === 'aparencia' ? <AparenciaPanel /> : tab === 'conta' ? <MinhaContaPanel me={me} onChanged={onMeChanged} /> : tab === 'workspace' ? <WorkspaceConfigPanel state={state} me={me} /> : tab === 'documentos' ? <IdentidadeDocumentos dono={me.role === 'owner'} /> : tab === 'ia' ? <IaPanel state={state} reload={reload} dono={me.role === 'owner'} /> :tab === 'world' && WorldPanel ? <Suspense fallback={null}><WorldPanel /></Suspense> : tab === 'saude' ? <SaudePanel /> : tab === 'atualizacoes' ? <AtualizacoesPanel admin={admin} /> : tab === 'pessoas' ? <PessoasPanel me={me} /> : <SegurancaGate><SegurancaPanel me={me} onChanged={onMeChanged} /></SegurancaGate>}
      </Mosaico>
      <VersionCard onOpen={() => setTab('atualizacoes')} />
      <MusicCreditsBlock />
    </div>
  );
}

/** Segurança só com a senha atual: pedida toda vez que a aba abre (vale enquanto ela estiver aberta). */
function SegurancaGate({ children }: { children: React.ReactNode }) {
  const t = useT();
  const [ok, setOk] = useState(false);
  const [senha, setSenha] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  if (ok) return <>{children}</>;
  const entrar = async () => {
    if (!senha) { setErr(t('configuracoes.gate.senhaVazia')); return; }
    setBusy(true); setErr(null);
    try { await api.post('/api/session/unlock', { password: senha }); setSenha(''); setOk(true); }
    catch (e) { setErr(e); } finally { setBusy(false); }
  };
  // as opções ficam à vista (em desfoque e sem clique): dá para saber o que se pode mudar aqui antes de abrir
  return (
    <div className="seg-gate">
      <div className="seg-gate__fundo" aria-hidden="true" inert>{children}</div>
      <div className="seg-gate__dialogo" role="dialog" aria-modal="false" aria-labelledby="seg-gate-titulo">
        <h3 id="seg-gate-titulo"><Icon name="lock" size={16} /> {t('configuracoes.gate.titulo')}</h3>
        <p className="muted small">{t('configuracoes.gate.texto')}</p>
        <form className="seg-gate__form" onSubmit={(e) => { e.preventDefault(); void entrar(); }}>
          <input className="input" type="password" autoComplete="current-password" autoFocus aria-label={t('configuracoes.gate.senhaAtual')} placeholder={t('configuracoes.gate.senhaAtual')} value={senha} onChange={(e) => { setSenha(e.target.value); setErr(null); }} />
          <button className="btn btn--primary" disabled={busy}>{busy ? t('configuracoes.comum.conferindo') : t('configuracoes.gate.desbloquear')}</button>
        </form>
        {err != null && <ErroCartao titulo={t('configuracoes.erro.desbloquear')} erro={err} />}
      </div>
    </div>
  );
}

/** Rodapé com a versão instalada; o botão leva a Configurações › Atualizações (verificar, atualizar, voltar, aviso). */
function VersionCard({ onOpen }: { onOpen: () => void }) {
  const t = useT();
  const v = useResource<VersionInfo>('/api/version', []);
  if (!v.data) return null;
  const d = v.data;
  const onde = d.mode === 'cloud' ? t('configuracoes.rodape.nuvem') : t('configuracoes.rodape.local');
  return (
    <div className="hint version version--row">
      <span>
        {d.build !== 'dev' ? t('configuracoes.rodape.versaoBuild', { versao: d.version, build: d.build, onde }) : t('configuracoes.rodape.versao', { versao: d.version, onde })}
        {d.updateAvailable && d.latest ? <> · <b>{t('configuracoes.rodape.disponivel', { versao: d.latest.version })}</b></> : null}
      </span>
      {d.mode === 'local' && <button className="btn btn--sm" onClick={onOpen}>{t('configuracoes.abas.atualizacoes')}</button>}
    </div>
  );
}

type SubAba = 'ferramentas' | 'modelos' | 'capacidades' | 'consumo';
const SUBABAS: readonly SubAba[] = ['ferramentas', 'modelos', 'capacidades', 'consumo'];
/** a sub-aba que abre: a do endereço (#configuracao?capacidades), senão a última vista neste navegador */
function subAbaInicial(): SubAba {
  const doEndereco = SUBABAS.find((k) => location.hash.includes(`?${k}`));
  if (doEndereco) return doEndereco;
  try { const v = localStorage.getItem('ergon.cfg.subaba') as SubAba | null; if (v && SUBABAS.includes(v)) return v; } catch { /* sem armazenamento */ }
  return 'ferramentas';
}

/**
 * Ferramentas da equipe em quatro sub-abas (Ferramentas · Modelos · Capacidades · Consumo), cada uma com os cartões em
 * mosaico; os cartões grandes recolhem (Bloco) com o resumo do estado no cabeçalho.
 */
function IaPanel({ state, reload, dono }: { state: AppState; reload: () => void; dono: boolean }) {
  const t = useT();
  const status = useResource<AiStatus>('/api/ai/status', ['ai.changed']);
  const tools = useResource<ToolWithHolders[]>('/api/ai/tools', ['agents.changed']);
  const usage = useResource<Usage>(`/api/usage?tz=${new Date().getTimezoneOffset()}`, ['runs.changed']);
  const composicao = useResource<ComposicaoResumo>('/api/usage/composicao?dias=30', ['usage.changed']);
  // rc.51 (ponto 3): o erro inteiro (o modelo de erro mostra o porquê e recolhe o técnico)
  const [erro, setErro] = useState<unknown>(null);
  const setMsg = (m: { kind: 'error'; text: unknown }) => setErro(m.text);
  const [sub, setSub] = useState<SubAba>(subAbaInicial);
  const trocar = (k: SubAba) => { setSub(k); try { localStorage.setItem('ergon.cfg.subaba', k); } catch { /* sem armazenamento */ } };
  useEffect(() => {
    const ver = () => { const k = SUBABAS.find((x) => location.hash.includes(`?${x}`)); if (k) setSub(k); };
    window.addEventListener('hashchange', ver);
    return () => window.removeEventListener('hashchange', ver);
  }, []);
  // rc.27: plano B (modelos reserva), arrumar competências sem uso e a pausa da equipe
  const ajustes = useAjustes((text) => setMsg({ kind: 'error', text }));
  const atualizarCota = async () => { try { await api.get(`/api/usage?tz=${new Date().getTimezoneOffset()}&atualizar=1`); } catch (e) { setMsg({ kind: 'error', text: e }); } usage.reload(); };

  // quem tem cada ferramenta vem na própria lista (holders): basta relê-la
  const toggleTool = async (id: string, on: boolean) => {
    const enabled = (tools.data ?? []).filter((f) => f.kind === 'ia' && f.platform && f.id !== id).map((f) => f.id);
    try { await api.put('/api/ai/tools', { enabled: on ? [...enabled, id] : enabled }); tools.reload(); } catch (e) { setMsg({ kind: 'error', text: e }); }
  };
  const s = status.data;
  const pausada = (ajustes.a?.pausa ?? state.teamPausa)?.pausada === true;
  const abas: ReadonlyArray<{ id: SubAba; rotulo: string; icone: string }> = [
    { id: 'ferramentas', rotulo: t('configuracoes.sub.ferramentas'), icone: 'gear' },
    { id: 'modelos', rotulo: t('configuracoes.sub.modelos'), icone: 'layers' },
    { id: 'capacidades', rotulo: t('configuracoes.sub.capacidades'), icone: 'shield' },
    { id: 'consumo', rotulo: t('configuracoes.sub.consumo'), icone: 'coins' },
  ];

  const ferramentas = (() => {
    const lista = (tools.data ?? []).filter((f) => (f.kind === 'ia' && f.id !== 'conectores') || f.id === 'agenda');
    const fora = (f: (typeof lista)[number]) => f.kind === 'ia' && !f.safe && !f.guarded;
    // a nota inteira fica no title (passar o mouse) e no leitor de tela; à vista, duas linhas
    const opcao = (f: (typeof lista)[number]) => {
      const nota = f.kind === 'ergon' ? notaDaFerramenta(f.id, f.note) : `${notaDaFerramenta(f.id, f.note.replace(/ — (desligada|bloqueada):.*$/, ''))}${f.guarded && !f.platform ? ` · ${t('configuracoes.ferr.pedeSenha')}` : ''}`;
      return f.kind === 'ergon' ? (
        // do próprio Ergon: sempre ligada (vale para quem a tem no perfil)
        <label key={f.id} className="tool-opt tool-opt--on" title={nota}>
          <input type="checkbox" checked onChange={() => {}} aria-readonly="true" title={t('configuracoes.ferr.sempreLigadaDica')} />
          <span className="tool-opt__txt"><b>{nomeDaFerramenta(f.id, f.label)}</b><small>{nota}</small></span>
          <span className="tool-opt__tags"><span className={`badge ${TOOL_BADGE[f.status]}`}>{t('configuracoes.ferr.ligada')}</span>
            <span className="muted small tool-opt__quem">{holdersText(f.holders)}</span></span>
        </label>
      ) : (
        <label key={f.id} title={nota} className={`tool-opt ${f.platform ? 'tool-opt--on' : ''} ${!f.safe && !f.guarded ? 'tool-opt--off' : ''}`}>
          <input type="checkbox" checked={!!f.platform} disabled={(!f.safe && !f.guarded) || !s?.available || f.id === 'passos'} onChange={(e) => void toggleTool(f.id, e.target.checked)} />
          <span className="tool-opt__txt"><b>{f.guarded && <Icon name="lock" size={12} />} {nomeDaFerramenta(f.id, f.label)}</b><small>{nota}</small></span>
          <span className="tool-opt__tags"><span className={`badge ${TOOL_BADGE[f.status]}`}>{f.safe || f.guarded ? (f.platform ? t('configuracoes.ferr.ligada') : f.guarded ? t('configuracoes.ferr.protegida') : t('configuracoes.ferr.desligada')) : t('configuracoes.ferr.bloqueada')}</span>
            {f.aviso && <span className="badge badge--warn" title={f.aviso === 'custo' ? t('configuracoes.ferr.aviso.custoDica') : t('configuracoes.ferr.aviso.riscoDica')}>{f.aviso === 'custo' ? t('configuracoes.ferr.aviso.custo') : t('configuracoes.ferr.aviso.risco')}</span>}
            <span className="muted small tool-opt__quem">{holdersText(f.holders)}</span></span>
        </label>
      );
    };
    const presas = lista.filter(fora);
    const ligadas = lista.filter((f) => f.kind === 'ergon' || f.platform).length;
    return (
      <Bloco id="cfg-ferramentas" cartao largo abertoPadrao titulo={t('configuracoes.abas.ferramentas')} resumo={tools.data ? t('configuracoes.ferr.resumo', { n: ligadas }) : null}>
        <Sobre>{t('configuracoes.ferr.texto')} {t('configuracoes.ferr.protegidas')}</Sobre>
        {/* rc.33: as que não dá para ligar aqui ficam recolhidas: o cartão não passa da altura da tela */}
        <div className="tools-grid">{lista.filter((f) => !fora(f)).map(opcao)}</div>
        {presas.length > 0 && <details className="secao-recolhida tools-fora"><summary>{t('configuracoes.ferr.foraDaqui', { n: presas.length })}</summary><div className="tools-grid">{presas.map(opcao)}</div></details>}
      </Bloco>
    );
  })();

  return (
    <>
      <p className="muted">{tn('configuracoes.ia.intro', { conexoes: <a href="#conexoes">{t('configuracoes.ia.introConexoes')}</a> })}</p>
      {erro != null && <ErroCartao titulo={t('configuracoes.erro.salvar')} erro={erro} acoes={<button className="btn btn--sm" onClick={() => setErro(null)}>{t('configuracoes.erro.fechar')}</button>} />}
      <SubAbas abas={abas} atual={sub} onTroca={trocar} rotulo={t('configuracoes.sub.rotulo')} prefixo="cfg-ia" />

      <Mosaico role="tabpanel" id="cfg-ia-painel" aria-labelledby={`cfg-ia-aba-${sub}`} className="cfg-subpainel">
        {sub === 'ferramentas' && <>
          {ferramentas}
          <Bloco id="cfg-andamento" cartao abertoPadrao titulo={t('configuracoes.andamento.titulo')} resumo={pausada ? t('configuracoes.ajustes.pausa.emPausa') : t('configuracoes.ajustes.pausa.trabalhando')}
            topo={<PausaControle pausa={ajustes.a?.pausa ?? state.teamPausa} onMudou={reload} onError={(text) => setMsg({ kind: 'error', text })} />}>
            <div className="compactar">
              <label className="check"><input id="cfg-autorun" type="checkbox" checked={state.teamAutorun} aria-describedby="cfg-autorun-pm" onChange={async (e) => { try { await api.put('/api/team/autorun', { enabled: e.target.checked }); reload(); } catch (x) { setMsg({ kind: 'error', text: x }); } }} />
                {t('configuracoes.op.autorun.rotulo')}</label>
              <PadraoMuda op="autorun" id="cfg-autorun-pm" mais={t('configuracoes.andamento.autorun')} />
            </div>
            <div className="compactar">
              <label className="check"><input id="cfg-iniciativa" type="checkbox" checked={state.teamInitiative !== false} aria-describedby="cfg-iniciativa-pm" onChange={async (e) => { try { await api.put('/api/team/initiative', { enabled: e.target.checked }); reload(); } catch (x) { setMsg({ kind: 'error', text: x }); } }} />
                {t('configuracoes.op.iniciativa.rotulo')}</label>
              <PadraoMuda op="iniciativa" id="cfg-iniciativa-pm" mais={t('configuracoes.andamento.iniciativa')} />
            </div>
            <ProcessLimitField limit={state.runs.limit} onSaved={reload} onError={(text) => setMsg({ kind: 'error', text })} />
            {state.runs.daily && <DailyLimitField daily={state.runs.daily} onSaved={reload} onError={(text) => setMsg({ kind: 'error', text })} />}
            {/* rc.33: o dia a dia à vista; o fino (passos, raciocínio, ajudantes, compactação, memória) recolhido */}
            <details className="secao-recolhida cfg-avancado">
              <summary title={t('configuracoes.andamento.avancado')}>{t('configuracoes.busca.avancado')}</summary>
              <PassosField value={state.teamMaxTurns ?? PASSOS_PADRAO} pendente={state.teamMaxTurnsPendente === true} outros={state.teamMaxTurnsOutros ?? 0} onSaved={reload} onError={(text) => setMsg({ kind: 'error', text })} />
              <RaciocinioField a={ajustes.a} salvar={ajustes.salvar} />
              <AjudantesField valor={state.teamAjudantes ?? { ligado: true, max: AJUDANTES_MAX }} onSaved={reload} onError={(text) => setMsg({ kind: 'error', text })} />
              <CompactacaoField ligada={state.teamCompactacao !== false} pendente={state.teamCompactacaoPendente === true} atualizacao={state.teamCompactacaoAtualizacao === true} outros={state.teamMaxTurnsOutros ?? 0} onSaved={reload} onError={(text) => setMsg({ kind: 'error', text })} />
              <MemoriaField a={ajustes.a} salvar={ajustes.salvar} />
              <ArrumarField a={ajustes.a} salvar={ajustes.salvar} />
            </details>
            <Sobre className="hint">{t('configuracoes.andamento.dica')}</Sobre>
          </Bloco>
        </>}

        {sub === 'modelos' && <>
          <ReservaCard a={ajustes.a} salvar={ajustes.salvar} aviso={ajustes.aviso} />
          <ConselhoCard dono={dono} />
          <ModelosEntrega dono={dono} />
        </>}

        {sub === 'capacidades' && <>
          <CapacidadesPanel dono={dono} />
          <ComputadorAjustes />
        </>}

        {sub === 'consumo' && <>
          {usage.data && (
            <section className="card" id="cfg-consumo">
              <h3>{t('configuracoes.consumo.titulo')}</h3>
              <p>{usage.data.costVisible && usage.data.month.costUsd !== null
                ? tn('configuracoes.consumo.mesComCusto', { n: usage.data.month.runs, tokens: <strong>{fmtNumero(usage.data.month.tokensIn + usage.data.month.tokensOut)}</strong>, custo: <strong>{fmtMoeda(usage.data.month.costUsd, 'USD', { maximumFractionDigits: 4 })}</strong> })
                : tn('configuracoes.consumo.mes', { n: usage.data.month.runs, tokens: <strong>{fmtNumero(usage.data.month.tokensIn + usage.data.month.tokensOut)}</strong> })}</p>
              <p className="hint">{usage.data.note}</p>
              <CotaLinhas contas={usage.data.accounts} onAtualizar={atualizarCota} />
            </section>
          )}
          {composicao.data && <ComposicaoCard data={composicao.data} />}
        </>}
      </Mosaico>
    </>
  );
}

/**
 * Passos por pedido: quantas idas ao modelo um pedido pode dar (padrão 90). Grava na hora; vale no próximo pedido. O valor
 * e o aviso de que ainda não chegou à equipe vêm do servidor (o que vale de fato no motor deste workspace, também depois
 * de recarregar a tela); a resposta do salvar só antecipa o aviso até o estado chegar.
 */
function PassosField({ value, pendente, outros, onSaved, onError }: { value: number; pendente: boolean; outros: number; onSaved: () => void; onError: (erro: unknown) => void }) {
  const t = useT();
  const [escolha, setEscolha] = useState(value);
  const [depois, setDepois] = useState(pendente);
  useEffect(() => { setEscolha(value); }, [value]);
  useEffect(() => { setDepois(pendente); }, [pendente]);
  const save = async (n: number) => {
    const antes = escolha;
    setEscolha(n);
    try { const r = await api.put<{ value: number; applied: boolean }>('/api/team/max-turns', { value: n }); setDepois(!r.applied); onSaved(); }
    catch (x) { setEscolha(antes); onError(x); }
  };
  const opcoes = [...new Set([...PASSOS_OPCOES, escolha])].sort((a, b) => a - b);
  return (
    <div className="field field--limit">
      <label htmlFor="passos-pedido">{t('configuracoes.op.passos.rotulo')}</label>
      <select id="passos-pedido" value={String(escolha)} onChange={(e) => void save(Number(e.target.value))} aria-describedby="passos-pedido-hint">
        {opcoes.map((n) => <option key={n} value={n}>{n === PASSOS_PADRAO ? t('configuracoes.passos.opcaoPadrao', { n }) : t('configuracoes.passos.opcao', { n })}</option>)}
      </select>
      <PadraoMuda op="passos" id="passos-pedido-hint" mais={passosAjuda()} />
      {(outros > 0 || depois) && <small className="muted" role="status">{[outros ? passosCompartilhado(outros) : '', depois ? passosDepois() : ''].filter(Boolean).join(' ')}</small>}
    </div>
  );
}

/**
 * Ajudantes temporários (rc.27): os subagentes do motor, para cada agente dividir um trabalho grande. Ligados por padrão,
 * com o máximo do motor ao mesmo tempo (regra do dono, 12/11); o aviso diz que custam (cada um é mais uma conversa com o
 * modelo) e a pessoa desliga ou diminui para economizar.
 */
/** o teto dos ajudantes ao mesmo tempo (o mesmo do servidor, AJUDANTES_MAX em server/src/services/perfis.ts: o do motor) */
const AJUDANTES_MAX = 10;

function AjudantesField({ valor, onSaved, onError }: { valor: { ligado: boolean; max: number }; onSaved: () => void; onError: (erro: unknown) => void }) {
  const t = useT();
  const [v, setV] = useState(valor);
  useEffect(() => { setV(valor); }, [valor.ligado, valor.max]);
  const save = async (n: { ligado: boolean; max: number }) => {
    const antes = v;
    setV(n);
    try { await api.put('/api/team/ajudantes', n); onSaved(); }
    catch (x) { setV(antes); onError(x); }
  };
  return (
    <div className="compactar">
      <label className="check"><input id="cfg-ajudantes" type="checkbox" checked={v.ligado} onChange={(e) => void save({ ...v, ligado: e.target.checked })} aria-describedby="ajudantes-hint" /> {t('configuracoes.op.ajudantes.rotulo')}</label>
      {v.ligado && (
        <div className="field field--limit">
          <label htmlFor="ajudantes-max">{t('configuracoes.ajudantes.quantos')}</label>
          <select id="ajudantes-max" value={String(v.max)} onChange={(e) => void save({ ...v, max: Number(e.target.value) })}>
            {[...new Set([1, 2, 3, 4, 6, 8, AJUDANTES_MAX, v.max])].sort((x, y) => x - y).map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
      )}
      <PadraoMuda op="ajudantes" id="ajudantes-hint" mais={`${t('configuracoes.ajudantes.rotulo')}. ${t('configuracoes.ajudantes.ajuda')}`} />
    </div>
  );
}

/**
 * Resumir as conversas longas mais cedo (ligado por padrão): grava na hora e vale no próximo pedido. Uma caixa de marcar do
 * mesmo jeito das outras da seção, com a ajuda embaixo e o aviso em linha própria. O valor e os avisos vêm do servidor
 * (ainda não chegou à equipe; ou a equipe é de antes desta opção e ela chega com a próxima atualização — a escolha fica
 * guardada); a resposta do salvar só antecipa o aviso até o estado chegar.
 */
function CompactacaoField({ ligada, pendente, atualizacao, outros, onSaved, onError }: { ligada: boolean; pendente: boolean; atualizacao: boolean; outros: number; onSaved: () => void; onError: (erro: unknown) => void }) {
  useT(); // troca de idioma redesenha os textos de lib/custo.ts
  const [on, setOn] = useState(ligada);
  const [depois, setDepois] = useState(pendente);
  const [chega, setChega] = useState(atualizacao);
  useEffect(() => { setOn(ligada); }, [ligada]);
  useEffect(() => { setDepois(pendente); }, [pendente]);
  useEffect(() => { setChega(atualizacao); }, [atualizacao]);
  const save = async (v: boolean) => {
    const antes = on;
    setOn(v);
    try {
      const r = await api.put<{ enabled: boolean; applied: boolean; atualizacao?: boolean }>('/api/team/compactacao', { enabled: v });
      setChega(r.atualizacao === true); setDepois(!r.applied && r.atualizacao !== true); onSaved();
    } catch (x) { setOn(antes); onError(x); }
  };
  const aviso = chega ? compactarAtualizacao() : depois ? compactarDepois() : '';
  return (
    <div className="compactar">
      <label className="check"><input id="cfg-compactar" type="checkbox" checked={on} onChange={(e) => void save(e.target.checked)} aria-describedby="compactar-hint" /> {compactarRotulo()}</label>
      <PadraoMuda op="compactacao" id="compactar-hint" mais={`${compactarAjuda()}${outros ? ` ${passosCompartilhado(outros)}` : ''}`} />
      {aviso && <p className="hint" role="status">{aviso}</p>}
    </div>
  );
}

/** Do que é feita cada chamada ao modelo: a equipe toda e os agentes que mais gastam (últimos 30 dias, medido). */
function ComposicaoCard({ data }: { data: ComposicaoResumo }) {
  const t = useT();
  const linhas = data.geral ? [data.geral, ...data.agentes.slice(0, 8)] : [];
  return (
    <Bloco id="cfg-composicao" cartao abertoPadrao titulo={t('configuracoes.custo.composicaoTitulo')} resumo={data.geral ? chamadasTexto(data.geral.chamadas) : null}>
      <Sobre>{composicaoIntro()}</Sobre>
      {!linhas.length ? <p className="hint">{composicaoVazia()}</p> : (
        <div className="custo-lista">
          {linhas.map((a, i) => <ComposicaoLinha key={a.agentId || 'geral'} a={a} geral={i === 0} />)}
        </div>
      )}
      {!!linhas.length && <p className="hint">{composicaoNota()}{linhas.some((a) => a.estimado) ? ` ${composicaoEstimada()}` : ''}</p>}
    </Bloco>
  );
}

function ComposicaoLinha({ a, geral }: { a: ComposicaoAgente; geral: boolean }) {
  useT(); // troca de idioma redesenha os textos de lib/custo.ts
  const partes = fatias(a);
  return (
    <div className="custo-linha">
      <div className="custo-linha__topo">
        {geral ? <strong>{a.nome}</strong> : <b>{a.nome}</b>}
        <span className="muted small">{chamadasTexto(a.chamadas)} · {tamanhoMedio(a.mediaPorChamada)}</span>
      </div>
      <div className="custo-barra" role="img" aria-label={partes.map((p) => `${p.rotulo} ${p.pct}`).join(', ')}>
        {partes.filter((p) => p.fracao > 0).map((p) => <span key={p.id} className={`custo--${p.id}`} style={{ width: `${p.fracao * 100}%` }} />)}
      </div>
      <ul className="custo-legenda">
        {partes.map((p) => <li key={p.id}><i className={`custo--${p.id}`} aria-hidden="true" />{p.rotulo} {p.pct}</li>)}
      </ul>
      <p className="hint small">{detalhe(a)}</p>
    </div>
  );
}

/** Execuções por dia: sem limite por padrão; a pessoa limita se quiser (conta conversas, cards e rotinas). */
function DailyLimitField({ daily, onSaved, onError }: { daily: DailyLimit; onSaved: () => void; onError: (erro: unknown) => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const numbers = [...new Set([50, 100, 200, 400, 800, 1500, 3000, ...(daily.limit ? [daily.limit] : [])])].sort((a, b) => a - b);
  const save = async (v: string) => {
    setBusy(true);
    try { await api.put('/api/runs/daily-limit', { limit: Number(v) }); onSaved(); }
    catch (x) { onError(x); } finally { setBusy(false); }
  };
  return (
    <div className="field field--limit">
      <label htmlFor="daily-limit">{t('configuracoes.op.diario.rotulo')}</label>
      <select id="daily-limit" value={String(daily.limit)} disabled={busy} onChange={(e) => void save(e.target.value)} aria-describedby="daily-limit-hint">
        <option value="0">{t('configuracoes.diario.semLimite')}</option>
        {numbers.map((n) => <option key={n} value={n}>{t('configuracoes.diario.opcao', { n })}</option>)}
      </select>
      <PadraoMuda op="diario" id="daily-limit-hint" mais={t('configuracoes.diario.ajuda', { usadas: daily.used })} />
    </div>
  );
}

/** Quantos processos andam ao mesmo tempo: automático (pela memória que o Ergon tem), um número ou sem limite. */
function ProcessLimitField({ limit, onSaved, onError }: { limit: ProcessLimit; onSaved: () => void; onError: (erro: unknown) => void }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const numbers = [...new Set([1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 24, 32, ...(typeof limit.choice === 'number' ? [limit.choice] : [])])].sort((a, b) => a - b);
  const save = async (v: string) => {
    setBusy(true);
    try { await api.put('/api/runs/limit', { choice: v === 'auto' || v === 'ilimitado' ? v : Number(v) }); onSaved(); }
    catch (x) { onError(x); } finally { setBusy(false); }
  };
  return (
    <div className="field field--limit">
      <label htmlFor="proc-limit">{t('configuracoes.op.limite.rotulo')}</label>
      <select id="proc-limit" value={String(limit.choice)} disabled={busy} onChange={(e) => void save(e.target.value)} aria-describedby="proc-limit-hint">
        <option value="auto">{t('configuracoes.limite.auto', { maquina: limit.machine })}</option>
        {numbers.map((n) => <option key={n} value={n}>{n === 5 ? t('configuracoes.limite.opcaoPadrao', { n }) : t('configuracoes.limite.opcao', { n })}</option>)}
        <option value="ilimitado">{t('configuracoes.limite.semLimite')}</option>
      </select>
      <PadraoMuda op="limite" id="proc-limit-hint" mais={`${t('configuracoes.limite.ajuda', { memoria: fmtNumero(limit.memoryGb), nucleos: limit.cpus })}${limit.cap !== null ? ` ${t('configuracoes.limite.plano', { teto: limit.cap })}` : ''}`} />
    </div>
  );
}
