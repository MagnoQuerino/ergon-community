import { lazy, Suspense, useEffect, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { t, tn, useT, type Chave } from '../i18n/index.ts';
import { api } from '../lib/api.ts';
import { useSurface } from '../lib/surface.ts';
import type { AiStatus, OnboardingOptions, OnboardingResult } from '../lib/types.ts';
import { ErgonLogo, Loading, PhraseLoader } from '../brand/Brand.tsx';
import { AcordandoIa, AiAccounts, sortear } from './AiAccounts.tsx';
import { Icon } from './Icon.tsx';
import { daSemente, textoDoPrimeiroAcesso } from '../i18n/sementes.ts';
import { ComeceAqui } from './ComeceAqui.tsx';
import type { View } from '../lib/types.ts';
import { ErroCartao } from './ErroCartao.tsx';
// o Ergon AI, a melhor escolha (módulo do Ergon World, se estiver nesta instalação)
const eaiMod = Object.values(import.meta.glob<{ default: ComponentType }>('../views/world/ErgonAiConexoes.tsx'))[0];
const ErgonAi = eaiMod ? lazy(eaiMod) : null;

/**
 * Boas-vindas: depois de criar a conta (senha hoje; login com Google ou Microsoft depois, pelo mesmo caminho), três
 * perguntas rápidas definem em silêncio a equipe de partida — setores e funções para o jeito de trabalhar da
 * pessoa — e a conta de IA é conectada ali mesmo (Ergon AI como a melhor escolha; Nous e ChatGPT como opções). Tudo continua
 * editável: a tela final convida a personalizar (conversando com a coordenação).
 */

/** as etapas do primeiro uso (as chaves do dicionário; o texto sai na hora de mostrar) */
const SETUP_STEPS = ['ajuda.etapas.conta', 'ajuda.etapas.frase', 'ajuda.etapas.sobre', 'ajuda.etapas.ia', 'ajuda.etapas.equipe'] as const satisfies readonly Chave[];

/** Trilha do primeiro uso (criar a conta → frase → perguntas → equipe). */
export function SetupSteps({ at }: { at: number }) {
  const t = useT();
  return (
    <ol className="setup-steps" aria-label={t('ajuda.etapas.aria')}>
      {SETUP_STEPS.map((s, i) => (
        <li key={s} className={i < at ? 'is-done' : i === at ? 'is-on' : ''} aria-current={i === at ? 'step' : undefined}>
          <span className="setup-steps__n">{i < at ? <Icon name="check" size={12} /> : i + 1}</span><span className="setup-steps__t">{t(s)}</span>
        </li>
      ))}
    </ol>
  );
}

const USE_ICON: Record<string, string> = {
  empresario: 'briefcase', publicitario: 'megaphone', escritor: 'pen', projetos: 'layers', pesquisador: 'flask',
  dev: 'code', freelancer: 'coins', pessoal: 'home', outro: 'plus',
};

/** as frases enquanto a equipe é montada (chaves; uma sorteada por visita) */
const BUILDING = [
  'ajuda.montando.pergaminhos', 'ajuda.montando.oficios', 'ajuda.montando.conselho', 'ajuda.montando.lira',
  'ajuda.montando.oraculo', 'ajuda.montando.colunas', 'ajuda.montando.vocabulario', 'ajuda.montando.lamparinas',
] as const satisfies readonly Chave[];

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Step = 'use' | 'niche' | 'more' | 'ia' | 'building' | 'ready';
const STEP_AT: Record<Step, number> = { use: 2, niche: 2, more: 2, ia: 3, building: 4, ready: 4 };

/**
 * rc.51 (ponto 14): cada pergunta com o cabeçalho do modelo de cartão (o ícone na cor da família, o passo em cima e o
 * título com verbo), as mesmas famílias do "Comece aqui".
 */
const CAB_DO_PASSO: Record<'use' | 'niche' | 'more' | 'ia' | 'ready', { icone: string; familia: string }> = {
  use: { icone: 'k-agente', familia: 'marca' }, niche: { icone: 'k-setor', familia: 'marca' }, more: { icone: 'k-tarefa', familia: 'info' },
  ia: { icone: 'k-conta', familia: 'dourado' }, ready: { icone: 'e-feito', familia: 'sucesso' },
};
function CabDoPasso({ step, redo, children }: { step: keyof typeof CAB_DO_PASSO; redo?: boolean; children: ReactNode }) {
  const t = useT();
  const c = CAB_DO_PASSO[step];
  return (
    <div className={`onb-passo cmod--${c.familia}`}>
      <span className="cmod__selo" aria-hidden="true"><Icon name={c.icone} size={24} /></span>
      <div className="onb-passo__txt">
        {!redo && step !== 'ready' && <span className="cmod__tipo">{t('ajuda.onb.passoDe', { n: STEP_AT[step] + 1, total: SETUP_STEPS.length })}</span>}
        <h2 id="onb-title" className="onb__title">{children}</h2>
      </div>
    </div>
  );
}

export function Onboarding({ displayName, workspaceName, redo, onFinish, onCancel }: {
  displayName: string;
  /** nome já dado ao workspace (criado pelo seletor): vem preenchido no nome da empresa/casa, editável */
  workspaceName?: string;
  /** refazer pela Ajuda: troca funções e setores; não volta às tarefas de demonstração */
  redo?: boolean;
  /** ir: o passo do "Comece aqui" escolhido no fim (abre a tela dele) */
  onFinish: (r: { tour: boolean; result: OnboardingResult | null; goal: string; ir?: View | 'conversa' }) => void;
  onCancel?: () => void;
}) {
  useT();
  const [opts, setOpts] = useState<OnboardingOptions | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [step, setStep] = useState<Step>('use');
  // entrou com a conta do Ergon World no primeiro acesso: só os detalhes daqui (a IA); a equipe fica a que já veio
  const [soDetalhes, setSoDetalhes] = useState(false);
  useEffect(() => {
    if (redo) return;
    api.get<{ link: object | null }>('/api/world/status').then((s) => { if (s.link) { setSoDetalhes(true); setStep('ia'); } }).catch(() => {});
  }, [redo]);
  // i18n-ok: 'Ergon Local' é o nome padrão que o servidor dá ao workspace (comparação, não aparece na tela)
  const [f, setF] = useState({ use: '', niche: '', nicheOther: '', company: workspaceName && workspaceName !== 'Ergon Local' ? workspaceName : '', goal: '' });
  const [result, setResult] = useState<OnboardingResult | null>(null);
  const [ai, setAi] = useState<AiStatus | null>(null);
  const loadAi = () => { api.get<AiStatus>('/api/ai/status').then(setAi).catch(() => setAi(null)); };
  useEffect(() => { api.get<OnboardingOptions>('/api/onboarding').then(setOpts).catch((e) => setErr(e)); loadAi(); }, []);
  const aiConnected = !!ai?.accounts.some((a) => a.connected);
  // O fluxo: conta → palavras → (carregamento, só se preciso) → perguntas → conectar a IA → interface. O motor de IA
  // da pessoa nasce com a conta e aquece enquanto ela anota as palavras; se ainda não estiver pronto quando as
  // boas-vindas abrem, um carregamento esconde a espera ANTES das perguntas, para a conexão ter os botões prontos.
  // Uma vez pronto, segue pronto (o carregamento não volta no meio das perguntas).
  const [aiPronta, setAiPronta] = useState(!!redo);
  // motor ligado mas ocupado (sem memória): segue para as perguntas; a etapa da IA diz que está ocupada (antes, travava aqui)
  useEffect(() => { if (ai && (ai.available || !ai.motor || ai.ocupado)) setAiPronta(true); }, [ai]);
  const aiAcordando = !aiPronta;
  const acordandoDesde = useRef(Date.now());
  // conectou a conta na etapa da IA: monta a equipe e entra. Conectar continua sendo escolha: "Conectar depois" segue.
  useEffect(() => { if (step === 'ia' && aiConnected) void (soDetalhes ? skip() : build()); }, [step, aiConnected]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!aiAcordando) return;
    const t = window.setTimeout(loadAi, 3000);
    return () => clearTimeout(t);
  }, [aiAcordando, ai]); // eslint-disable-line react-hooks/exhaustive-deps
  // uma frase por etapa, sorteada (nada de frases em roda); guarda a chave: a troca de idioma traduz a mesma frase
  const [fraseEquipe] = useState(() => sortear([...BUILDING]) as (typeof BUILDING)[number]);
  // Esc só ao refazer (no primeiro acesso, as perguntas valem a pena) e nunca no meio da montagem da equipe
  const root = useRef<HTMLDivElement>(null);
  useSurface(root, { onClose: () => onCancel?.(), modal: true, escape: !!redo && step !== 'building', autoFocus: false });

  const build = async () => {
    setErr(null); setStep('building');
    try {
      const body = { use: f.use, niche: f.niche, ...(f.niche === 'outro' && f.nicheOther.trim() ? { nicheOther: f.nicheOther.trim() } : {}),
        ...(f.company.trim() ? { company: f.company.trim() } : {}), ...(f.goal.trim() ? { goal: f.goal.trim() } : {}), aiConnected };
      // um instante de espera mesmo quando é rápido: dá tempo de ler que algo foi feito sob medida
      const [r] = await Promise.all([api.post<OnboardingResult>('/api/onboarding', body), wait(3200)]);
      setResult(r); setStep('ready');
    } catch (e) { setErr(e); setStep(redo && aiConnected ? 'more' : 'ia'); }
  };
  const skip = async () => {
    setErr(null);
    try { await api.post('/api/onboarding/skip'); onFinish({ tour: false, result: null, goal: '' }); } catch (e) { setErr(e); }
  };

  const pickUse = (use: string) => {
    setF((x) => ({ ...x, use, niche: use === 'pessoal' ? 'pessoal' : x.niche === 'pessoal' ? '' : x.niche }));
    setStep('niche');
  };
  const personal = f.use === 'pessoal';
  const bySector = result ? [...new Set(result.team.map((m) => m.sectorName))].map((name) => ({ name, members: result.team.filter((m) => m.sectorName === name) })) : [];

  return (
    <div ref={root} className="onb" role="dialog" aria-modal="true" aria-labelledby="onb-title">
      <div className={`onb__card ${step === 'ready' ? 'onb__card--wide' : ''}`}>
        <div className="onb__head">
          <ErgonLogo height={30} animated={step === 'building'} />
          {redo && step !== 'building' && step !== 'ready' && <button className="icon-btn" onClick={onCancel} aria-label={t('ajuda.onb.fechar')} title={t('ajuda.onb.fechar')}><Icon name="x" /></button>}
        </div>
        {!redo && <SetupSteps at={STEP_AT[step]} />}

        {!opts ? (err != null ? <ErroCartao titulo={t('ajuda.erro.carregar')} erro={err} /> : <Loading />) : aiAcordando ? (
          <section className="onb__building"><AcordandoIa desde={acordandoDesde.current} erro={ai?.motor?.error} renovando={ai?.motor?.state === 'renovando'} onRetry={() => { acordandoDesde.current = Date.now(); loadAi(); }} /></section>
        ) : step === 'use' ? (
          <section>
            <CabDoPasso step="use" redo={redo}>{redo ? t('ajuda.onb.refazerTitulo') : t('ajuda.onb.boasVindas', { nome: displayName })}</CabDoPasso>
            <p className="muted">{redo ? t('ajuda.onb.refazerIntro') : t('ajuda.onb.intro')}</p>
            <h3 className="onb__q">{t('ajuda.onb.usoPergunta')}</h3>
            <div className="onb__grid">
              {opts.uses.map((u) => (
                <button key={u.key} className={`onb__opt ${f.use === u.key ? 'is-on' : ''}`} onClick={() => pickUse(u.key)} aria-pressed={f.use === u.key}>
                  <span className="onb__ico"><Icon name={USE_ICON[u.key] ?? 'plus'} size={20} /></span>
                  <span className="onb__opt-txt"><b>{textoDoPrimeiroAcesso(`uso.${u.key}.rotulo`, u.label)}</b><small>{textoDoPrimeiroAcesso(`uso.${u.key}.dica`, u.hint)}</small></span>
                </button>
              ))}
            </div>
            {err != null && <ErroCartao titulo={t('ajuda.erro.onb')} erro={err} />}
            {!redo && <button className="link onb__skip" onClick={skip}>{t('ajuda.onb.pular')}</button>}
          </section>
        ) : step === 'niche' ? (
          <section>
            <CabDoPasso step="niche" redo={redo}>{personal ? t('ajuda.onb.nichoPessoal') : t('ajuda.onb.nicho')}</CabDoPasso>
            <p className="muted">{personal ? t('ajuda.onb.nichoPessoalIntro') : t('ajuda.onb.nichoIntro')}</p>
            <div className="onb__chips" role="radiogroup" aria-label={t('ajuda.onb.nichoAria')}>
              {opts.niches.map((n) => (
                <button key={n.key} role="radio" aria-checked={f.niche === n.key} className={`onb__chip ${f.niche === n.key ? 'is-on' : ''}`} onClick={() => { setF({ ...f, niche: n.key }); setErr(null); }}>{textoDoPrimeiroAcesso(`nicho.${n.key}`, n.label)}</button>
              ))}
            </div>
            {f.niche === 'outro' && (
              <label className="field">{t('ajuda.onb.nichoOutro')}<input autoFocus maxLength={60} value={f.nicheOther} onChange={(e) => setF({ ...f, nicheOther: e.target.value })} placeholder={t('ajuda.onb.nichoOutroExemplo')} /></label>
            )}
            {err != null && <ErroCartao titulo={t('ajuda.erro.onb')} erro={err} />}
            <div className="onb__nav">
              <button className="btn" onClick={() => setStep('use')}>{t('ajuda.onb.voltar')}</button>
              <button className="btn btn--primary" onClick={() => { if (!f.niche) { setErr(t('ajuda.onb.nichoFalta')); return; } setErr(null); setStep('more'); }}>{t('ajuda.onb.continuar')}</button>
            </div>
          </section>
        ) : step === 'more' ? (
          <section>
            <CabDoPasso step="more" redo={redo}>{t('ajuda.onb.quaseLa')}</CabDoPasso>
            <p className="muted">{t('ajuda.onb.quaseLaIntro')}</p>
            <label className="field">{personal ? t('ajuda.onb.espacoNome') : t('ajuda.onb.empresaNome')}
              <input maxLength={60} value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} placeholder={personal ? t('ajuda.onb.espacoExemplo') : t('ajuda.onb.empresaExemplo')} />
            </label>
            <label className="field">{t('ajuda.onb.objetivo')}
              <textarea rows={2} maxLength={300} value={f.goal} onChange={(e) => setF({ ...f, goal: e.target.value })} placeholder={personal ? t('ajuda.onb.objetivoPessoalExemplo') : t('ajuda.onb.objetivoExemplo')} />
            </label>
            {redo && <p className="hint warn">{t('ajuda.onb.refazerAviso')}</p>}
            {err != null && <ErroCartao titulo={t('ajuda.erro.onb')} erro={err} />}
            <div className="onb__nav">
              <button className="btn" onClick={() => setStep('niche')}>{t('ajuda.onb.voltar')}</button>
              {redo && aiConnected
                ? <button className="btn btn--primary" onClick={build}>{t('ajuda.onb.refazerEquipe')}</button>
                : <button className="btn btn--primary" onClick={() => { setErr(null); setStep('ia'); }}>{t('ajuda.onb.continuar')}</button>}
            </div>
          </section>
        ) : step === 'ia' ? (
          <section>
            <CabDoPasso step="ia" redo={redo}>{t('ajuda.onb.iaTitulo')}</CabDoPasso>
            <p className="muted">{tn('ajuda.onb.iaIntro', { nous: <b>{t('ajuda.onb.iaNous')}</b> })}</p>
            {ErgonAi && <Suspense fallback={null}><ErgonAi /></Suspense>}
            <AiAccounts pitch onChanged={loadAi} />
            {!aiConnected && <p className="hint">{t('ajuda.onb.iaSemConta')}</p>}
            {err != null && <ErroCartao titulo={t('ajuda.erro.onb')} erro={err} />}
            <div className="onb__nav">
              {!soDetalhes && <button className="btn" onClick={() => setStep('more')}>{t('ajuda.onb.voltar')}</button>}
              {!aiConnected && <button className="btn btn--ghost" onClick={() => void (soDetalhes ? skip() : build())}>{t('ajuda.onb.conectarDepois')}</button>}
            </div>
          </section>
        ) : step === 'building' ? (
          <section className="onb__building"><PhraseLoader phrases={[t(fraseEquipe)]} every={60_000} /></section>
        ) : result && (
          <section>
            <CabDoPasso step="ready" redo={redo}>{t('ajuda.onb.prontaTitulo')}</CabDoPasso>
            <p className="onb__preset"><b>{textoDoPrimeiroAcesso(`preset.${result.preset.key}.titulo`, result.preset.title)}</b> · {textoDoPrimeiroAcesso(`preset.${result.preset.key}.resumo`, result.preset.summary)}</p>
            <div className="onb__team">
              {bySector.map((s) => (
                <div key={s.name} className="onb__sector">
                  <h4>{daSemente(s.name)}</h4>
                  <ul>{s.members.map((m) => <li key={m.id}><b>{m.name}</b> <span className="muted">{daSemente(m.role)}</span></li>)}</ul>
                </div>
              ))}
            </div>
            <div className="onb__invite">
              <Icon name="palette" size={20} />
              <p>{tn('ajuda.onb.convite', { coord: <b>{result.coordinator}</b>, nome: result.coordinator })}</p>
            </div>
            {/* rc.51 (ponto 14): o que fazer agora, em cartões; cada um fecha as boas-vindas e abre a tela do passo */}
            {!redo && <ComeceAqui compacto coord={result.coordinator} iaConectada={aiConnected} sem={['tarefas']} onIr={(ir) => onFinish({ tour: false, result, goal: f.goal.trim(), ir })} />}
            <div className="onb__nav">
              <button className="btn" onClick={() => onFinish({ tour: false, result, goal: f.goal.trim() })}>{redo ? t('ajuda.onb.fechar') : t('ajuda.onb.irDireto')}</button>
              <button className="btn btn--primary" autoFocus onClick={() => onFinish({ tour: true, result, goal: f.goal.trim() })}><Icon name="compass" size={16} /> {t('ajuda.onb.fazerTour')}</button>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
