import { ConectoresProntos } from '../components/ConectoresProntos.tsx';
import { PontesPanel } from '../components/PontesPanel.tsx';
import { OutroAplicativo } from '../components/OutroAplicativo.tsx';
import { CanalDaEquipeWhatsApp } from '../components/CanalDaEquipeWhatsApp.tsx';
import { contasLigadas, mostraBotao, peloCodigo, telaDoBot, type EstadoBotOficial } from '../lib/botOficial.ts';
import { Fragment, lazy, Suspense, useEffect, useState, type ChangeEvent, type ComponentType, type ReactNode } from 'react';
import { ApiError, api } from '../lib/api.ts';
import { useResource } from '../lib/live.ts';
import { escolhaConsciente, linhaDoEstado, nomeEscolhido, previaDaConta, problemaDoTeams, soOSeuCodigo, type ContaDoTeams } from '../lib/teams-app.ts';
import type { ContaDaTela, EtapaConsentimento, Integration } from '../lib/types.ts';
import { acoesDaLinha, comConta, comoAdicionar, nomeNaTela, podeAdicionar, temVariasContas } from '../lib/contas.ts';
import { AVISO_APROVAR_SEM_CARTAO, ROTULO_APROVAR_DEPOIS_DE_LER, ROTULO_CONFIRMAR_ORGANIZAR, erroDaConexao, motivoDoLogin, oQuePedirAoAdministrador, proximoPassoTarefas, textoDaVolta } from '../lib/textos-tela.ts';
import { fmtData, fmtDataHora, fmtLista, t as tr, tn, useT } from '../i18n/index.ts';
import { AiAccounts } from '../components/AiAccounts.tsx';
// o Ergon AI em destaque (módulo do Ergon World, se estiver nesta instalação)
const eaiMod = Object.values(import.meta.glob<{ default: ComponentType<{ onRecomendado?: (sim: boolean) => void }> }>('./world/ErgonAiConexoes.tsx'))[0];
const ErgonAi = eaiMod ? lazy(eaiMod) : null;
// as conexões na nuvem do workspace (módulo do Ergon World): o que vai também para a nuvem, conta por conta
const cnMod = Object.values(import.meta.glob<{ default: ComponentType }>('./world/ConexoesNuvem.tsx'))[0];
const ConexoesNuvem = cnMod ? lazy(cnMod) : null;
import { ModeloPadrao } from '../components/ModeloPadrao.tsx';
import { BrandLogo } from '../components/BrandLogo.tsx';
import { CessoesNasSalas } from '../components/Salas.tsx';
import { Icon } from '../components/Icon.tsx';
import { TextoLongo } from '../components/TextoLongo.tsx';
import { BotoesRegra, type Alcance } from '../components/CartaoRegra.tsx';
import { Selo } from '../components/Selo.tsx';
import { ModoLiberarTudo, type EstadoLiberar } from '../components/ModoLiberarTudo.tsx';
import { PastasDoComputador } from '../components/PastasDoComputador.tsx';
import { ACAO, FILEIRA } from '../lib/cartoes-acoes.ts';
import { useEnvioPorItem } from '../lib/envio.ts';
import { noIdioma } from '../lib/textos-de-app.ts';
import { CenaCabecalho } from '../arte/Cena.tsx';
import { Estado } from '../components/Estado.tsx';
import { ErroCartao } from '../components/ErroCartao.tsx';
import type { Estado as CodigoDoEstado } from '../lib/estados.ts';
import { ICONE_DA_SECAO, estadoDaAcao, estadoDaConexao, estadoDoCanal, registroDoApp, regraSemAprovacao, regrasDoApp, type LinhaDoRegistro, type SecaoDoApp } from '../lib/conexoes-secoes.ts';

/**
 * O selo de um bloco ou cartão (rc.51): a palavra do dicionário de estados (lib/estados.ts); o que não é estado ("em breve",
 * ainda chegando) fica no selo apagado, com o texto.
 */
export type SeloDoBloco = { e: CodigoDoEstado } | { texto: string };
function SeloDe({ s }: { s: SeloDoBloco }) {
  return 'e' in s ? <Estado e={s.e} /> : <span className="badge badge--soon">{s.texto}</span>;
}

/** Os aplicativos conectados por token ou chave, por tipo (o título e o texto são chaves do dicionário). */
type Secao = 'tarefas' | 'conversas' | 'vendas' | 'documentos' | 'financeiro';
const SECOES: Array<{ titulo: `conexoes.secao.${Secao}.titulo`; texto: `conexoes.secao.${Secao}.texto`; grupos: string[] }> = [
  { titulo: 'conexoes.secao.tarefas.titulo', grupos: ['tarefas'], texto: 'conexoes.secao.tarefas.texto' },
  { titulo: 'conexoes.secao.conversas.titulo', grupos: ['conversas'], texto: 'conexoes.secao.conversas.texto' },
  { titulo: 'conexoes.secao.vendas.titulo', grupos: ['vendas', 'suporte'], texto: 'conexoes.secao.vendas.texto' },
  { titulo: 'conexoes.secao.documentos.titulo', grupos: ['documentos'], texto: 'conexoes.secao.documentos.texto' },
  { titulo: 'conexoes.secao.financeiro.titulo', grupos: ['financeiro'], texto: 'conexoes.secao.financeiro.texto' },
];

const seloDe = (i: Integration): SeloDoBloco => {
  const e = estadoDaConexao(i);
  return e ? { e } : { texto: tr('conexoes.estado.soon') };
};

/** O que os agentes fazem em cada conexão ligada, o ajuste da pessoa e a escolha de liberar tudo (GET /api/conexoes). */
interface Permissoes { tipos: Record<string, string>; acoes: Record<string, string> }
/** etapas: só na Microsoft (o que a conta já liberou, etapa por etapa) */
/** soLeitura: tudo o que escreve está desligado; escreve: a conexão tem alguma ação que escreve (o atalho só aparece aí) */
export interface EstadoConexao { kind: string; faltam: string[]; comErro: string | null; permissoes: Permissoes; acoes: Array<{ id: string; rotulo: string; risco: string }>; soLeitura?: boolean; escreve?: boolean; etapas?: EtapaConsentimento[];
  /** cada conta conectada deste aplicativo, com a escrita dela (rc.29) */
  contas?: Array<{ conta: string; nome: string; principal: boolean; ativa: boolean; soLeitura?: boolean; escreve?: boolean }> }
interface EstadoConexoes extends EstadoLiberar { liberarTudo: boolean; aprovarDepoisDeLer?: boolean; aprovarDepoisDeLerBarra?: boolean; confirmarOrganizar?: boolean; ligadas: EstadoConexao[] }
/** O estado de uma conexão; pronto = a resposta já chegou (antes disso, as seções guardam o lugar). */
export interface EstadoDe { eu: EstadoConexao | null; pronto: boolean; reload: () => void }

/**
 * Conexões, nesta ordem: as contas de IA (o Ergon AI como a melhor escolha), o WhatsApp e as contas Microsoft 365 e Google em
 * destaque, e depois os aplicativos de tarefas e quadros, na ordem de fama no Brasil. "Conectado" só depois de
 * conferir com o serviço; "em breve" diz o que falta.
 */

export function ConexoesView() {
  const t = useT();
  const list = useResource<Integration[]>('/api/integrations', ['integrations.changed']);
  // já buscado por baixo ao abrir o app (App.tsx): as seções que dependem dele abrem prontas
  const cx = useResource<EstadoConexoes>('/api/conexoes', ['integrations.changed']);
  // a volta do login: o aviso depende de a conta já estar conectada (o botão que ele cita é outro), por isso sai na hora de mostrar
  const [volta, setVolta] = useState<{ kind: 'microsoft' | 'google' | 'zoho'; status: string } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [onlyOn, setOnlyOn] = useState(false);
  const [risks, setRisks] = useState(false);
  useEffect(() => {
    const m = location.hash.match(/(microsoft|google|zoho)=([a-z-]+)/);
    if (m) {
      setVolta({ kind: m[1] === 'google' ? 'google' : m[1] === 'zoho' ? 'zoho' : 'microsoft', status: m[2] });
      setOpen(m[1]);
      history.replaceState(null, '', '#conexoes');
    }
    // "#conexoes?regras" (de "Aguardando você", do endereço antigo de Atividade): vai direto às Regras
    let t = 0;
    // "#conexoes?nuvem" (do cartão da nuvem do World): vai direto às conexões na nuvem, quando elas aparecem
    const irRegras = () => {
      if (/[?&]regras\b/.test(location.hash)) t = window.setTimeout(() => document.getElementById('conn-regras')?.scrollIntoView({ block: 'start' }));
      if (/[?&]nuvem\b/.test(location.hash)) t = window.setTimeout(() => document.getElementById('conn-nuvem')?.scrollIntoView({ block: 'start' }), 400);
    };
    irRegras();
    window.addEventListener('hashchange', irRegras);
    return () => { window.clearTimeout(t); window.removeEventListener('hashchange', irRegras); };
  }, []);
  // vinda da Atividade (#conexoes?app=trello): abre o bloco daquela conexão e rola até ele, quando a lista chega
  const [alvo] = useState(() => { const k = new URLSearchParams(location.hash.split('?')[1] ?? '').get('app'); return k && /^[a-z0-9][a-z0-9_-]{0,40}$/.test(k) ? k : null; });
  useEffect(() => {
    if (!alvo || !list.data) return;
    history.replaceState(null, '', '#conexoes');
    if (!list.data.some((i) => i.kind === alvo)) return;
    setOpen(alvo);
    const t = window.setTimeout(() => document.getElementById(`conn-${alvo}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
    return () => window.clearTimeout(t);
  }, [alvo, !!list.data]); // eslint-disable-line react-hooks/exhaustive-deps
  // os textos de cada aplicativo no idioma da tela (o que o dicionário não tem segue como o servidor mandou)
  const all = (list.data ?? []).map((i) => noIdioma(i, t));
  const term = q.trim().toLowerCase();
  const casa = (i: Integration) => (!onlyOn || i.state === 'connected') && (!term || `${i.name} ${i.about}`.toLowerCase().includes(term));
  // WhatsApp tem o próprio destaque
  const apps = all.filter((i) => i.kind !== 'whatsapp' && SECOES.some((x) => x.grupos.includes(i.group)));
  // a ordem do servidor já é a de fama no Brasil; conectadas primeiro, "em breve" por último
  const shown = apps.filter(casa)
    .sort((a, b) => Number(b.state === 'connected') - Number(a.state === 'connected') || Number(a.auth === 'soon') - Number(b.auth === 'soon'));
  const wa = all.find((i) => i.kind === 'whatsapp');
  const accounts = all.filter((i) => i.group === 'contas');
  // os destaques (WhatsApp, Microsoft, Google) entram na conta e na busca: achou, dá para ir até eles
  const destaques = [...(wa ? [wa] : []), ...accounts];
  const achadosNoDestaque = term || onlyOn ? destaques.filter(casa) : [];
  const connected = [...apps, ...destaques].filter((i) => i.state === 'connected').length;
  const ready = [...apps, ...destaques].filter((i) => i.auth !== 'soon').length;
  // um cartão aberto por vez, em toda a tela; a busca que acha um destaque abre o bloco dele
  const irAte = (kind: string) => { setOpen(kind); window.setTimeout(() => document.getElementById(`conn-${kind}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 40); };
  const estadoDe = (kind: string): EstadoDe => ({ eu: cx.data?.ligadas.find((x) => x.kind === kind) ?? null, pronto: !!cx.data, reload: cx.reload });
  const canais = useResource<Record<NomeCanal, EstadoCanal>>('/api/canais', ['canais.changed']);
  // os bots oficiais do Ergon (pelo relé): disponíveis quando o serviço diz que a plataforma está ligada
  const oficiais = { telegram: useResource<EstadoBotOficial>('/api/canais-oficiais/telegram', ['teams.changed']), discord: useResource<EstadoBotOficial>('/api/canais-oficiais/discord', ['teams.changed']) };
  const teams = useResource<EstadoTeams>('/api/teams-app', ['teams.changed']);
  // Esc (de qualquer lugar da tela) fecha o cartão aberto e devolve o foco ao bloco dele
  const fechar = () => { const k = open; setOpen(null); if (k) window.setTimeout(() => document.getElementById(`tile-${k}`)?.focus(), 0); };
  const blocoDe = (i: Integration, extra?: { detalhes?: ReactNode; topo?: ReactNode }): Bloco => ({
    kind: i.kind, name: i.name, selo: seloDe(i), soon: i.auth === 'soon', contas: (i.contas ?? []).filter((c) => c.state === 'connected').length,
    corpo: () => <Detail i={i} reload={list.reload} estado={estadoDe(i.kind)} onClose={fechar} detalhes={extra?.detalhes} topo={extra?.topo} />,
  });
  const contas: Bloco[] = [
    ...accounts.map((i) => blocoDe(i, i.kind === 'microsoft' ? {
      // duas coisas diferentes que o nome "Teams" junta: a conta (aqui) e conversar com a equipe por lá (em "Conversar com a equipe")
      detalhes: <ul className="conn-explica small"><li><b>{t('conexoes.contas.m365Titulo')}</b> {t('conexoes.contas.m365Texto')}</li><li><b>{t('conexoes.contas.teamsTitulo')}</b> {t('conexoes.contas.teamsTexto')}</li></ul>,
    } : undefined)),
    ...(wa ? [blocoDe(wa, {
      topo: <p className="small"><span className="badge badge--exp">{t('conexoes.wa.experimental')}</span> <button className="link link--inline" onClick={() => setRisks(true)}>{t('conexoes.wa.verRiscos')}</button></p>,
      detalhes: <p className="small">{t('conexoes.wa.intro')}</p>,
    })] : []),
  ];
  const ligadosTeams = teams.data?.bindings.filter((b) => b.status !== 'revoked').length ?? 0;
  const seloCanal = (e: EstadoCanal | undefined): SeloDoBloco => { const x = estadoDoCanal(e); return !e ? { texto: '…' } : x ? { e: x } : { texto: t('conexoes.estado.soon') }; };
  const conversar: Bloco[] = [
    // "equipe-": o Telegram e o Discord também existem como conexão de conta (em Conversas); o bloco daqui é outro
    { kind: 'equipe-teams', logo: 'teams', name: 'Teams', contas: ligadosTeams, soon: teams.data ? !teams.data.available : false,
      selo: !teams.data ? { texto: '…' } : !teams.data.available ? { texto: t('conexoes.estado.indisponivel') } : { e: ligadosTeams ? 'conectado' : 'desligado' },
      corpo: () => <TeamsConversa onClose={fechar} /> },
    ...(['telegram', 'discord'] as const).map((c): Bloco => ({ kind: `equipe-${c}`, logo: c, name: c === 'telegram' ? 'Telegram' : 'Discord', selo: oficiais[c].data?.accounts.some((a) => a.status !== 'revoked') ? { e: 'conectado' } : oficiais[c].data?.available && !canais.data?.[c].ligado ? { e: 'desligado' } : seloCanal(canais.data?.[c]), soon: !!canais.data && !canais.data[c].disponivel && !oficiais[c].data?.available,
      corpo: () => (canais.data ? <ConversaPorCanal canal={c} estado={canais.data[c]} reload={canais.reload} onClose={fechar} /> : null) })),
    // rc.45: Feishu/Lark e DingTalk, com o aplicativo interno da própria empresa (sem bot oficial do Ergon); os nomes são marcas
    // i18n-ok: nomes de marca
    // rc.46: WeCom (o robô inteligente da empresa) e WeChat pessoal (experimental, login por QR aqui na tela)
    ...(['feishu', 'dingtalk', 'wecom', 'weixin'] as const).map((c): Bloco => ({ kind: `equipe-${c}`, logo: c, name: NOME_DO_CANAL[c],
      selo: seloCanal(canais.data?.[c]), soon: !!canais.data?.[c] && !canais.data[c].disponivel,
      corpo: () => (canais.data?.[c] ? <ConversaPorCanal canal={c} estado={canais.data[c]} reload={canais.reload} onClose={fechar} /> : null) })),
    // rc.47: o WhatsApp pela API oficial da Meta (a conta Meta Business e o número da própria empresa), ao lado do pareado por QR
    // i18n-ok: nome de marca
    ...(canais.data?.whatsapp_cloud ? [{ kind: 'equipe-whatsapp_cloud', logo: 'whatsapp', name: 'WhatsApp Business',
      selo: seloCanal(canais.data.whatsapp_cloud), soon: !canais.data.whatsapp_cloud.disponivel,
      corpo: () => (canais.data?.whatsapp_cloud ? <ConversaPorCanal canal="whatsapp_cloud" estado={canais.data.whatsapp_cloud} reload={canais.reload} onClose={fechar} /> : null) } as Bloco] : []),
  ];
  return (
    <div className="page" onKeyDown={(e) => { if (e.key === 'Escape' && open && !e.defaultPrevented) { e.preventDefault(); fechar(); } }}>
      <header className="page__head cena-cab">
        <h2>{t('conexoes.titulo')}</h2>
        <p className="muted">{t('conexoes.intro')}</p>
        <CenaCabecalho tema="conexoes" />
      </header>
      {volta && list.data && <p className="ok" role="status">{textoDaVolta(volta.kind, volta.status, all.find((i) => i.kind === volta.kind)?.state === 'connected')}</p>}
      {list.error && <ErroCartao titulo={t('conexoes.erro.carregar')} erro={list.error} onTentarDeNovo={list.reload} />}

      <section className="conn-group conn-group--feature">
        <h3>{t('conexoes.ia.titulo')}</h3>
        <p className="muted small">{t('conexoes.ia.texto')}</p>
        <ModeloPadrao />
        {ErgonAi && <Suspense fallback={null}><ErgonAi /></Suspense>}
        {/* o Ergon AI é a melhor escolha: a Nous fica sem destaque (decisão do dono) */}
        <AiAccounts />
      </section>

      {/* rc.33: cada conexão é um bloco (logo, nome, estado); clicar abre o cartão dela, um por vez, ocupando a linha */}
      {contas.length > 0 && (
        <section className="conn-group" id="conn-contas">
          <h3>{t('conexoes.contas.tituloGrupo')}</h3>
          <p className="muted small">{t('conexoes.contas.curto')}</p>
          <GradeDeBlocos blocos={contas} aberto={open} abrir={setOpen} />
          {risks && <WhatsAppRisks onClose={() => setRisks(false)} />}
        </section>
      )}

      {ConexoesNuvem && <Suspense fallback={null}><ConexoesNuvem /></Suspense>}

      <section className="conn-group" id="conn-canais">
        <h3>{t('conexoes.canal.grupoTitulo')}</h3>
        <p className="muted small">{t('conexoes.canal.grupoTexto')}</p>
        <GradeDeBlocos blocos={conversar} aberto={open} abrir={setOpen} />
      </section>

      <PastasDoComputador />
      <LiberarTudo estado={cx} />
      <Regras />
      {/* rc.42: as conexões cedidas nas salas, com Retirar (só aparece quando há) */}
      <CessoesNasSalas />

      <div className="row row--wrap conn-tools">
        <label className="conn-search"><Icon name="focus" size={14} /><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('conexoes.busca.placeholder')} aria-label={t('conexoes.busca.aria')} /></label>
        <button className={`chip ${!onlyOn ? 'chip--on' : ''}`} aria-pressed={!onlyOn} onClick={() => setOnlyOn(false)}>{t('conexoes.busca.todos', { n: ready })}</button>
        <button className={`chip ${onlyOn ? 'chip--on' : ''}`} aria-pressed={onlyOn} onClick={() => setOnlyOn(true)}>{t('conexoes.busca.conectados', { n: connected })}</button>
      </div>
      {SECOES.map((sec) => {
        const nela = shown.filter((i) => sec.grupos.includes(i.group));
        if (!nela.length) return null;
        return (
          <section className="conn-group" key={sec.titulo}>
            <h3>{t(sec.titulo)}</h3>
            <p className="muted small">{t(sec.texto)}</p>
            <GradeDeBlocos blocos={nela.map((i) => blocoDe(i))} aberto={open} abrir={setOpen} />
          </section>
        );
      })}
      <ConectoresProntos dono />
      <OutroAplicativo dono />
      <PontesPanel />
      {achadosNoDestaque.length > 0 && (
        <p className="muted">{tn('conexoes.busca.emDestaque', { lista: achadosNoDestaque.map((i, n) => <Fragment key={i.kind}>{n ? ', ' : ''}<button className="link link--inline" onClick={() => irAte(i.kind)}>{i.name}</button></Fragment>) })}</p>
      )}
      {list.data && !shown.length && !achadosNoDestaque.length && <p className="muted">{term ? t('conexoes.busca.nadaPara', { q }) : t('conexoes.busca.nada')}</p>}
    </div>
  );
}

/** Um bloco da grade: o que se vê fechado (logo, nome, estado, quantas contas) e o cartão que abre ao clicar. */
export interface Bloco { kind: string; /** o logo, quando não é o do kind */ logo?: string; name: string; selo: SeloDoBloco; soon?: boolean; contas?: number; corpo: () => ReactNode }
/**
 * A grade de blocos de mesmo tamanho (rc.33): o cartão aberto entra logo depois do bloco, ocupando a linha inteira; os
 * outros blocos completam a linha de cima. Só um aberto por vez (o estado é da tela); o X e o Esc fecham.
 */
export function GradeDeBlocos({ blocos, aberto, abrir }: { blocos: Bloco[]; aberto: string | null; abrir: (k: string | null) => void }) {
  const t = useT();
  return (
    <div className="conn-tiles">
      {blocos.map((b) => (
        <Fragment key={b.kind}>
          <button id={`tile-${b.kind}`} type="button" className={`conn-tile ${aberto === b.kind ? 'conn-tile--on' : ''} ${b.soon ? 'conn-tile--soon' : ''}`}
            onClick={() => abrir(aberto === b.kind ? null : b.kind)} aria-expanded={aberto === b.kind} aria-controls={aberto === b.kind ? `conn-${b.kind}` : undefined}>
            <BrandLogo kind={b.logo ?? b.kind} name={b.name} />
            <span className="conn-tile__txt"><b>{b.name}</b>
              <span className="conn-tile__selos"><SeloDe s={b.selo} />{(b.contas ?? 0) > 1 && <span className="muted small">{t('conexoes.multi.nContas', { n: b.contas! })}</span>}</span>
            </span>
          </button>
          {aberto === b.kind && b.corpo()}
        </Fragment>
      ))}
    </div>
  );
}

/** Cartão de uma conexão: aberto ao clicar num bloco, ou sempre aberto em destaque (WhatsApp, Microsoft, Google). */
/** Autorização com prazo (Google com o app em teste): avisa a data e, perto do fim, pede para renovar. */
function RenewBy({ at }: { at: string }) {
  const t = useT();
  const days = Math.ceil((Date.parse(at) - Date.now()) / 86_400_000);
  const date = fmtData(at, { day: '2-digit', month: '2-digit' });
  if (days <= 2) return <p className="warn">{days <= 0 ? t('conexoes.prazo.venceHoje', { data: date }) : t('conexoes.prazo.venceEm', { n: days, data: date })}</p>;
  return <p className="hint">{t('conexoes.prazo.valida', { data: date })}</p>;
}

/** O texto com a palavra "Tarefas" (no idioma da tela) virando o link para a tela de Tarefas. */
function ComLinkTarefas({ texto }: { texto: string }) {
  const t = useT();
  const palavra = t('conexoes.tarefas.link');
  const [antes, ...depois] = texto.split(palavra);
  return <>{antes}{depois.length > 0 && <><a href="#tarefas">{palavra}</a>{depois.join(palavra)}</>}</>;
}

export function Detail({ i, reload, estado, onClose, detalhes, topo }: { i: Integration; reload: () => void; estado: EstadoDe; onClose?: () => void;
  /** as letras miúdas do cartão, atrás de "Detalhes"; topo: logo abaixo do cabeçalho (o selo experimental do WhatsApp) */ detalhes?: ReactNode; topo?: ReactNode }) {
  const t = useT();
  // o teste apontou permissão que falta ("use o botão Autorizar de novo, acima"): o botão aparece, mesmo sem problema gravado
  const [faltouNoTeste, setFaltouNoTeste] = useState(false);
  // conectou de novo (outra credencial ou outro login): vale o próximo teste
  useEffect(() => { setFaltouNoTeste(false); }, [i.connectedAt]);
  const erro = erroDaConexao(i);
  // na Microsoft, escolher a lista depende da leitura: o passo só depois de saber o que a conta liberou (sem trocar de texto na tela)
  const passo = i.state === 'connected' && i.tasks && (i.kind !== 'microsoft' || estado.pronto) ? proximoPassoTarefas(i.kind, estado.eu?.etapas ?? []) : null;
  const ligada = i.state === 'connected';
  // rc.51: todo aplicativo abre com as mesmas seções, nesta ordem (lib/conexoes-secoes.ts); antes de conectar, as três
  // últimas só guardam o lugar
  const depois = <p className="muted small">{t('conexoes.secoes.depoisDeConectar')}</p>;
  return (
    <article id={`conn-${i.kind}`} className={`card conn conn-detail ${ligada ? 'feature--on' : ''}`}>
      <header className="row">
        <BrandLogo kind={i.kind} name={i.name} size={32} />
        <strong>{i.name}</strong><SeloDe s={seloDe(i)} />
        {onClose && <button className="icon-btn conn-detail__x" onClick={onClose} aria-label={t('conexoes.acao.fechar')} title={t('conexoes.acao.fechar')}><Icon name="x" size={16} /></button>}
      </header>
      {topo}
      {/* conectada, o cartão é o resumo (conta, estado, ações); o texto de apresentação fica para antes de conectar */}
      {i.state !== 'connected' && <p className="muted">{i.about}</p>}
      <div className="conn-secoes">
        <SecaoDoCartao secao="contas" kind={i.kind}>
          {i.state === 'connected' && i.sharedFrom && <p className="hint">{tn('conexoes.detalhe.compartilhada', { workspace: <b>{i.sharedFrom}</b> })}</p>}
          {i.state !== 'connected' && i.auth !== 'soon' && <UsarDeOutroWorkspace i={i} reload={reload} />}
          {i.state === 'connected' && i.account && <p>{tn('conexoes.detalhe.conta', { conta: <strong>{i.account}</strong> })}{i.lastSyncAt ? <span className="muted small"> {t('conexoes.detalhe.ultimaLeitura', { quando: fmtDataHora(i.lastSyncAt) })}</span> : null}</p>}
          {/* conectada também: o último problema (ex.: a credencial sem permissão de escrita) fica à vista até a próxima ação dar
              certo; o pedido ao administrador no primeiro acesso não é falha (o cartão explica), e o erro cru do login não aparece */}
          {erro && <ErroCartao titulo={t('conexoes.erro.conexao')} erro={erro} />}
          {i.state === 'connected' && i.renewBy && <RenewBy at={i.renewBy} />}
          {i.auth === 'soon' ? <p className="hint">{i.soon ?? t('conexoes.detalhe.emPreparo')}</p>
            : i.kind === 'whatsapp' ? <WhatsApp i={i} reload={reload} />
            : i.auth === 'token' ? <TokenConnect i={i} reload={reload} autorizar={faltouNoTeste} />
            : <Sso i={i} reload={reload} faltam={estado.eu?.faltam ?? []} autorizar={faltouNoTeste} />}
          {i.auth !== 'soon' && <ContasDoApp i={i} reload={reload} estado={estado} />}
          {ligada && i.kind === 'microsoft' && i.auth === 'oauth' && !!estado.eu?.etapas?.length && <EtapasMicrosoft etapas={estado.eu.etapas} recarregar={estado.reload} />}
          {detalhes && <details className="conn-secao conn-secao--detalhes"><summary>{t('conexoes.detalhes')}</summary>{detalhes}</details>}
        </SecaoDoCartao>
        <SecaoDoCartao secao="agentes" kind={i.kind}>
          {/* o que não é o resumo fica recolhido: o cartão não cresce além da tela (rc.33) */}
          {ligada ? <>
            {passo && <p className="hint">{passo.link ? <ComLinkTarefas texto={passo.texto} /> : passo.texto}</p>}
            <AcoesDaConexao i={i} estado={estado} />
          </> : depois}
        </SecaoDoCartao>
        <SecaoDoCartao secao="regras" kind={i.kind}>
          {ligada ? <RegrasDoApp kind={i.kind} /> : depois}
        </SecaoDoCartao>
        <SecaoDoCartao secao="registro" kind={i.kind}>
          {ligada ? <>
            <RegistroDoApp kind={i.kind} />
            <details className="conn-secao">
              <summary>{t('conexoes.teste.titulo')}</summary>
              <TestarConexao i={i} reload={reload} onFaltou={setFaltouNoTeste} />
            </details>
          </> : depois}
        </SecaoDoCartao>
      </div>
    </article>
  );
}

/** Uma seção do cartão de um aplicativo: o ícone do catálogo e o título curto; o corpo é o de cada uma. */
function SecaoDoCartao({ secao, kind, children }: { secao: SecaoDoApp; kind: string; children: ReactNode }) {
  const t = useT();
  const id = `conn-${kind}-${secao}`;
  return (
    <section className={`conn-sec conn-sec--${secao}`} aria-labelledby={id}>
      <h4 className="conn-sec__tit" id={id}><Icon name={ICONE_DA_SECAO[secao]} size={15} />{t(`conexoes.secoes.${secao}`)}</h4>
      {children}
    </section>
  );
}

/**
 * O registro de um aplicativo (rc.51): o que aconteceu nele, como linha do tempo — conectar, ações dos agentes, o que
 * esperou você, o que falhou —, com o selo do dicionário; o resto fica em Atividade.
 */
function RegistroDoApp({ kind }: { kind: string }) {
  const t = useT();
  const log = useResource<LinhaDoRegistro[]>('/api/activity', ['audit.created']);
  if (!log.data) return log.error ? <ErroCartao titulo={t('conexoes.erro.carregar')} erro={log.error} onTentarDeNovo={log.reload} /> : null;
  const linhas = registroDoApp(log.data, kind);
  return (
    <>
      {linhas.length ? (
        <ol className="conn-tempo">
          {linhas.map((l) => { const e = estadoDaAcao(l.action); return (
            <li key={l.id} className={`conn-tempo__item${e ? ` conn-tempo__item--${e}` : ''}`}>
              <span className="conn-tempo__marca" aria-hidden="true"><Icon name={e ? `e-${e}` : 'k-ajuste'} size={13} /></span>
              <span className="conn-tempo__txt">{l.result.charAt(0).toUpperCase() + l.result.slice(1)}</span>
              <time className="muted small" dateTime={l.created_at}>{fmtDataHora(l.created_at)}</time>
            </li>
          ); })}
        </ol>
      ) : <p className="muted small">{t('conexoes.secoes.registroVazio')}</p>}
      <p className="small"><a href="#atividade">{t('conexoes.secoes.verAtividade')}</a></p>
    </>
  );
}

/**
 * As regras deste aplicativo (rc.51): "criar e organizar sem pedir aprovação" e as regras que citam esta conexão, cada uma
 * com Desfazer; as outras (as de texto, as propostas) ficam em Conexões › Regras.
 */
function RegrasDoApp({ kind }: { kind: string }) {
  const t = useT();
  const r = useResource<TelaRegras>('/api/conexoes/regras', ['rules.changed']);
  const { vai, enviar } = useEnvioPorItem();
  const [err, setErr] = useState<unknown>(null);
  const daqui = regrasDoApp(r.data?.regras ?? [], kind);
  const desfazer = (id: string) => enviar(id, 'aplicar', async () => {
    setErr(null);
    try { await api.post(`/api/conexoes/regras/${id}/desfazer`); } catch (e) { setErr(e); } finally { r.reload(); }
  });
  return (
    <>
      <SemAprovacao kind={kind} />
      {daqui.map((x) => (
        <div key={x.id} className="regra-linha">
          <span className="regra-linha__txt"><b>{x.texto.charAt(0).toUpperCase() + x.texto.slice(1)}</b>
            <span className="muted small"> · {x.alcanceTexto} · {t('conexoes.regras.desde', { data: dia(x.criadaEm) })}</span></span>
          <button className="btn btn--sm" aria-busy={vai(x.id)} onClick={() => void desfazer(x.id)}>{vai(x.id) ? t('conexoes.regras.desfazendo') : t('conexoes.regras.desfazer')}</button>
        </div>
      ))}
      {err != null && <ErroCartao titulo={t('conexoes.erro.salvar')} erro={err} />}
      <p className="small"><a href="#conexoes?regras">{t('conexoes.secoes.todasRegras')}</a></p>
    </>
  );
}

/**
 * Prova com a conta real: cada capacidade diz se funcionou e, se não, o motivo. A escrita de teste só com o clique, e só
 * onde existe uma escrita inofensiva para testar (os quadros de tarefas; em Microsoft e Google, também um rascunho).
 */
function TestarConexao({ i, reload, onFaltou, conta = '' }: { i: Integration; reload: () => void; onFaltou: (faltou: boolean) => void; conta?: string }) {
  const t = useT();
  const [itens, setItens] = useState<Array<{ nome: string; ok: boolean; detalhe: string }> | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [quadros, setQuadros] = useState<Array<{ externalId: string; name: string }> | null>(null);
  const [quadro, setQuadro] = useState('');
  const rodar = async (corpo: Record<string, unknown>) => {
    setBusy(true); setErr(null);
    // o resultado pode ter gravado um problema da conexão (ou apagado o antigo): a tela relê. Permissão que falta (o texto
    // fixo do servidor, FALTA_AUTORIZAR) mostra o "Autorizar de novo" acima
    try {
      const r = await api.post<{ itens: Array<{ nome: string; ok: boolean; detalhe: string }> }>(`/api/conexoes/${i.kind}/testar`, conta ? { ...corpo, conta } : corpo);
      // i18n-ok: reconhece o texto fixo que o servidor manda (FALTA_AUTORIZAR), não é texto de tela
      setItens(r.itens); onFaltou(r.itens.some((x) => !x.ok && x.detalhe.startsWith('falta autorizar de novo'))); reload();
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const escrita = async () => {
    if (quadros?.length && quadro) return rodar({ escrita: true, quadro });
    try {
      const r = await api.get<{ lists: Array<{ externalId: string; name: string }> }>(comConta(`/api/integrations/${i.kind}/lists`, conta));
      setQuadros(r.lists); setQuadro(r.lists[0]?.externalId ?? '');
      // Microsoft sem lista nem plano: o rascunho de teste roda assim mesmo
      if (!r.lists.length && i.kind === 'microsoft') await rodar({ escrita: true });
    } catch (e) { setErr(e); }
  };
  const semQuadro = !!quadros && !quadros.length;
  return (
    <div className="conn-teste">
      <p className="row row--wrap">
        <button className="btn btn--sm" disabled={busy} onClick={() => void rodar({})}>{busy ? t('conexoes.teste.testando') : conta ? t('conexoes.multi.testar') : t('conexoes.teste.testar')}</button>
        {i.tasks && !(semQuadro && i.kind !== 'microsoft') && <button className="btn btn--sm btn--ghost" disabled={busy} onClick={() => void escrita()}>{quadros?.length && quadro ? t('conexoes.teste.criarTarefa') : t('conexoes.teste.testarEscrita')}</button>}
      </p>
      {!i.tasks && <p className="hint">{t('conexoes.teste.soLe')}</p>}
      {quadros && (quadros.length
        ? <label className="field">{t('conexoes.teste.ondeCriar')}<select value={quadro} onChange={(e) => setQuadro(e.target.value)}>{quadros.map((q) => <option key={q.externalId} value={q.externalId}>{q.name}</option>)}</select></label>
        : <p className="hint">{i.kind === 'microsoft' ? t('conexoes.teste.semListaMicrosoft') : t('conexoes.teste.semQuadro')}</p>)}
      {err != null && <ErroCartao titulo={t('conexoes.erro.testar')} erro={err} />}
      {itens && <ul className="conn-teste__lista">{itens.map((x) => <li key={x.nome}><Estado e={x.ok ? 'feito' : 'falhou'} /> {x.nome}{x.ok ? '' : <span className="muted small"> — {x.detalhe}</span>}</li>)}</ul>} {/* i18n-ok: código do dicionário de estados */}
    </div>
  );
}

/** Cada tipo de ação: as chaves do rótulo e da dica. */
type Risco = 'ler' | 'organizar' | 'enviar' | 'apagar';
const RISCO_ROTULO: Record<string, [`conexoes.risco.${Risco}`, `conexoes.risco.${Risco}Dica`]> = {
  ler: ['conexoes.risco.ler', 'conexoes.risco.lerDica'], organizar: ['conexoes.risco.organizar', 'conexoes.risco.organizarDica'],
  enviar: ['conexoes.risco.enviar', 'conexoes.risco.enviarDica'], apagar: ['conexoes.risco.apagar', 'conexoes.risco.apagarDica'],
};
const AJUSTE_ROTULO: Array<[string, `conexoes.ajuste.${'regra' | 'confirmar' | 'desligado'}`]> = [['regra', 'conexoes.ajuste.regra'], ['confirmar', 'conexoes.ajuste.confirmar'], ['desligado', 'conexoes.ajuste.desligado']];

/** O que os agentes podem fazer nesta conexão: por tipo de ação e, abrindo a lista, ação por ação. */
function AcoesDaConexao({ i, estado }: { i: Integration; estado: EstadoDe }) {
  const t = useT();
  const [err, setErr] = useState<unknown>(null);
  // o erro do atalho fica junto da caixa: a lista abaixo vem fechada, e o erro lá dentro ninguém veria
  const [errSoLeitura, setErrSoLeitura] = useState<unknown>(null);
  const eu = estado.eu;
  // ainda chegando: o título já ocupa o lugar, para nada abaixo pular quando a lista chegar
  if (!eu) return estado.pronto ? null : <details className="conn-acoes conn-secao"><summary>{t('conexoes.acoes.ajustar')}</summary></details>;
  const salvar = async (p: Permissoes) => { setErr(null); try { await api.put(`/api/conexoes/${i.kind}/permissoes`, { permissoes: p }); estado.reload(); } catch (e) { setErr(e); } };
  const tipos = Object.keys(RISCO_ROTULO).filter((r) => eu.acoes.some((a) => a.risco === r));
  const soLeitura = async (on: boolean) => { setErrSoLeitura(null); try { await api.put(`/api/conexoes/${i.kind}/so-leitura`, { on }); estado.reload(); } catch (e) { setErrSoLeitura(e); } };
  const opcoes = AJUSTE_ROTULO.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>);
  return (
    // o erro do atalho abre a seção: ele fica junto da caixa, à vista
    <details className="conn-acoes conn-secao" open={!!errSoLeitura || undefined}>
      <summary>{t('conexoes.acoes.ajustarN', { n: eu.acoes.length })}{eu.escreve && eu.soLeitura && <span className="badge">{t('conexoes.soLeitura.selo')}</span>}</summary>
      {/* um clique: tudo o que escreve nesta conexão fica desligado; desmarcar devolve o ajuste de escrita de antes */}
      {eu.escreve && (
        <div className="conn-so-leitura">
          <label className="check"><input type="checkbox" checked={!!eu.soLeitura} onChange={(e) => void soLeitura(e.target.checked)} /> {t('conexoes.soLeitura.rotulo')}</label>
          <span className="muted small"> {eu.soLeitura ? t('conexoes.soLeitura.ligada') : t('conexoes.soLeitura.desligada')}</span>
          {errSoLeitura != null && <ErroCartao titulo={t('conexoes.erro.salvar')} erro={errSoLeitura} />}
        </div>
      )}
      {/* o envio dos quadros ligados confere o mesmo ajuste: só o desligado o barra */}
      {i.tasks && <p className="hint">{t('conexoes.acoes.quadrosLigados')}</p>}
      <div className="conn-acoes__tipos">
        {tipos.map((r) => (
          <label key={r} className="field field--inline" title={t(RISCO_ROTULO[r][1])}>{t(RISCO_ROTULO[r][0])}
            <select value={eu.permissoes.tipos[r] ?? 'regra'} onChange={(e) => void salvar({ ...eu.permissoes, tipos: { ...eu.permissoes.tipos, [r]: e.target.value } })}>{opcoes}</select>
          </label>
        ))}
      </div>
      <ul className="conn-acoes__lista">
        {eu.acoes.map((a) => (
          <li key={a.id}>
            <span>{a.rotulo} <span className="muted small">({RISCO_ROTULO[a.risco] ? t(RISCO_ROTULO[a.risco][0]) : a.risco})</span></span>
            <select aria-label={t('conexoes.acoes.ajusteDe', { acao: a.rotulo })} value={eu.permissoes.acoes[a.id] ?? eu.permissoes.tipos[a.risco] ?? 'regra'} onChange={(e) => void salvar({ ...eu.permissoes, acoes: { ...eu.permissoes.acoes, [a.id]: e.target.value } })}>{opcoes}</select>
          </li>
        ))}
      </ul>
      {err != null && <ErroCartao titulo={t('conexoes.erro.salvar')} erro={err} />}
    </details>
  );
}

/** Conexão é por workspace: conectar uma conta nova aqui, ou usar a que já está em outro workspace seu. */
function UsarDeOutroWorkspace({ i, reload }: { i: Integration; reload: () => void }) {
  const t = useT();
  // vem junto da lista de conexões: o bloco abre já com a opção, sem empurrar o formulário depois
  const contas = i.reutilizaveis ?? [];
  const [err, setErr] = useState<unknown>(null);
  if (!contas.length) return null;
  return (
    <div className="conn-reusar">
      <p className="hint">{t('conexoes.reusar.texto')}</p>
      <p className="row row--wrap">{contas.map((c) => (
        <button key={`${c.workspaceId}|${c.origemConta ?? ''}`} className="btn btn--sm" onClick={async () => { setErr(null); try { await api.post(`/api/conexoes/${i.kind}/usar-de`, { workspaceId: c.workspaceId, ...(c.origemConta ? { origemConta: c.origemConta } : {}) }); reload(); } catch (e) { setErr(e); } }}>{c.conta ? t('conexoes.reusar.usar', { conta: c.conta, workspace: c.workspace }) : t('conexoes.reusar.usarSemNome', { workspace: c.workspace })}</button>
      ))}</p>
      {err != null && <ErroCartao titulo={t('conexoes.erro.conectar')} erro={err} />}
    </div>
  );
}

/**
 * As escolhas de cuidado, todas desligadas por padrão: pedir confirmação antes de organizar, pedir aprovação antes de abrir
 * sites ou rodar programas depois de ler as contas, e (escolha consciente) tirar as confirmações.
 */
/** GET /api/conexoes/regras (server/src/services/conexoes/regras.ts, tela) */
/**
 * "Criar e organizar sem pedir aprovação" nesta conexão (rc.34): uma regra de sempre, que vale também em rotinas e cards da
 * equipe. Antes só existia pedindo na conversa. Enviar em seu nome e apagar continuam pedindo o seu sim.
 */
function SemAprovacao({ kind }: { kind: string }) {
  const t = useT();
  const r = useResource<TelaRegras>('/api/conexoes/regras', ['rules.changed']);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<unknown>(null);
  const regra = regraSemAprovacao(r.data?.regras ?? [], kind);
  const trocar = async (on: boolean) => {
    setBusy(true); setErr(null);
    try { if (on) await api.post('/api/conexoes/regras', { kind }); else if (regra) await api.post(`/api/conexoes/regras/${regra.id}/desfazer`, {}); }
    catch (e) { setErr(e); } finally { setBusy(false); r.reload(); }
  };
  return (
    <div className="conn-sem-aprovacao">
      <label className="check"><input type="checkbox" checked={!!regra} disabled={busy || !r.data} onChange={(e) => void trocar(e.target.checked)} /> {t('conexoes.semAprovacao.rotulo')}</label>
      <p className="muted small">{t('conexoes.semAprovacao.dica')}</p>
      {err != null && <ErroCartao titulo={t('conexoes.erro.salvar')} erro={err} />}
    </div>
  );
}

interface TelaRegras {
  regras: Array<{ id: string; tipo: 'acao' | 'depois_de_ler'; oque?: string[]; conexoes?: string[]; texto: string; alcance: 'pedido' | '24h' | 'sempre'; alcanceTexto: string; criadaEm: string; apagar: boolean; usos: number }>;
  texto: Array<{ id: string; text: string; created_at: string }>;
  propostas: { texto: Array<{ id: string; text: string; created_at: string }>; cartoes: Array<{ id: string; summary: string; alcance: Alcance; agent_name: string | null; created_at: string }> };
}
const dia = (iso: string) => fmtData(iso, { day: '2-digit', month: '2-digit' });
/**
 * Conexões › Regras, o lugar único das regras: o que você liberou para a equipe fazer sem pedir a sua confirmação (com
 * desfazer), as regras de texto que valem nas conversas (com desligar) e o que foi proposto e espera você.
 */
function Regras() {
  const t = useT();
  // rc.42: o "Liberar tudo" mora aqui, no topo das Regras (a mesma leitura de /api/conexoes da tela)
  const cx = useResource<EstadoLiberar>('/api/conexoes', ['integrations.changed']);
  const r = useResource<TelaRegras>('/api/conexoes/regras', ['rules.changed', 'proposals.changed']);
  const [err, setErr] = useState<unknown>(null);
  const [ok, setOk] = useState<string | null>(null);
  // rc.28: a trava é por item — o botão fica ativo dizendo o que está indo, o segundo clique no MESMO item não manda de
  // novo, e o clique noutra regra enquanto uma vai é enviado de verdade (nada de clique que some)
  const { vai, enviar } = useEnvioPorItem();
  // acao: 'aplicar' ou 'recusar' (o botão certo diz "Enviando…" ou "Recusando…"); desfazer e desligar dizem o deles
  const fazer = (id: string, fn: () => Promise<unknown>, feito: string, acao: 'aplicar' | 'recusar' = 'aplicar') => enviar(id, acao, async () => {
    setErr(null); setOk(null);
    try { const x = await fn() as { result?: string } | undefined; setOk(x?.result ?? feito); } catch (e) { setErr(e); } finally { r.reload(); }
  });
  const d = r.data;
  const vazio = d && !d.regras.length && !d.texto.length && !d.propostas.texto.length && !d.propostas.cartoes.length;
  return (
    <section className="conn-group" id="conn-regras">
      <h3>{t('conexoes.regras.titulo')}</h3>
      <p className="muted small">{t('conexoes.regras.texto')}</p>
      <ModoLiberarTudo estado={cx.data} onMudou={cx.reload} />
      {err != null && <ErroCartao titulo={t('conexoes.erro.salvar')} erro={err} />}
      {ok && <p className="ok" role="status">{ok}</p>}
      {!d && r.error && <ErroCartao titulo={t('conexoes.erro.carregar')} erro={r.error} onTentarDeNovo={r.reload} />}
      {vazio && <p className="muted">{t('conexoes.regras.vazio')}</p>}

      {!!d?.propostas.cartoes.length && <h4 className="rt-sub">{t('conexoes.regras.esperando')}</h4>}
      {d?.propostas.cartoes.map((c) => (
        <article key={c.id} className="dec-card">
          <div className="dec-card__top"><Selo icone="shield-check">{c.agent_name ? t('conexoes.regras.propostaDe', { agente: c.agent_name }) : t('conexoes.regras.proposta')}</Selo></div>
          <div className="dec-card__txt"><TextoLongo texto={c.summary} /></div>
          <div className={`${FILEIRA} dec-card__acts`}>
            <BotoesRegra sugerido={c.alcance} ocupado={vai(c.id, 'recusar') ? 'recusar' : vai(c.id) ? 'aplicar' : false} onEscolher={(alcance) => void fazer(c.id, () => api.post(`/api/proposals/${c.id}`, { decision: 'apply', alcance }), t('conexoes.regras.aplicada'))}
              onRecusar={() => void fazer(c.id, () => api.post(`/api/proposals/${c.id}`, { decision: 'reject' }), t('conexoes.regras.recusada'), 'recusar')} />
          </div>
        </article>
      ))}
      {d?.propostas.texto.map((x) => (
        <article key={x.id} className="dec-card">
          <div className="dec-card__top"><Selo icone="chat">{t('conexoes.regras.conversaProposta')}</Selo></div>
          <div className="dec-card__txt">{x.text}</div>
          <div className={`${FILEIRA} dec-card__acts`}>
            <button className={ACAO.principal} aria-busy={vai(x.id, 'aplicar')} onClick={() => void fazer(x.id, () => api.post(`/api/rules/${x.id}`, { decision: 'active' }), t('conexoes.regras.ativada'))}>{vai(x.id, 'aplicar') ? t('conexoes.cartao.enviando') : t('conexoes.regras.ativar')}</button>
            <button className={ACAO.secundario} aria-busy={vai(x.id, 'recusar')} onClick={() => void fazer(x.id, () => api.post(`/api/rules/${x.id}`, { decision: 'rejected' }), t('conexoes.regras.recusada'), 'recusar')}>{vai(x.id, 'recusar') ? t('conexoes.cartao.recusando') : t('conexoes.regras.recusar')}</button>
          </div>
        </article>
      ))}

      {!!d?.regras.length && <h4 className="rt-sub">{t('conexoes.regras.liberado')}</h4>}
      {d?.regras.map((x) => (
        <div key={x.id} className="regra-linha">
          <span className="regra-linha__txt"><b>{x.texto.charAt(0).toUpperCase() + x.texto.slice(1)}</b>
            <span className="muted small"> · {x.alcanceTexto} · {t('conexoes.regras.desde', { data: dia(x.criadaEm) })}{x.tipo === 'acao' ? ` · ${t('conexoes.regras.usos', { n: x.usos })}` : ''}</span></span>
          <button className="btn btn--sm" aria-busy={vai(x.id)} onClick={() => void fazer(x.id, () => api.post(`/api/conexoes/regras/${x.id}/desfazer`), t('conexoes.regras.desfeita'))}>{vai(x.id) ? t('conexoes.regras.desfazendo') : t('conexoes.regras.desfazer')}</button>
        </div>
      ))}

      {!!d?.texto.length && <h4 className="rt-sub">{t('conexoes.regras.combinado')}</h4>}
      {d?.texto.map((x) => (
        <div key={x.id} className="regra-linha">
          <span className="regra-linha__txt">{x.text}<span className="muted small"> · {t('conexoes.regras.desde', { data: dia(x.created_at) })}</span></span>
          <button className="btn btn--sm" aria-busy={vai(x.id)} onClick={() => void fazer(x.id, () => api.post(`/api/rules/${x.id}`, { decision: 'rejected' }), t('conexoes.regras.desligada'))}>{vai(x.id) ? t('conexoes.regras.desligando') : t('conexoes.acao.desligar')}</button>
        </div>
      ))}
    </section>
  );
}

function LiberarTudo({ estado: st }: { estado: { data: EstadoConexoes | null; reload: () => void } }) {
  const t = useT();
  const [err, setErr] = useState<unknown>(null);
  const trocar = (rota: string) => async (e: ChangeEvent<HTMLInputElement>) => { setErr(null); try { await api.put(rota, { on: e.target.checked }); st.reload(); } catch (x) { setErr(x); } };
  // a seção fica sempre no lugar; enquanto a escolha não chega (quase nunca: vem na pré-carga), a linha só guarda o espaço
  const opcao = (ligada: boolean | undefined, rota: string, rotulo: string) => st.data
    ? <label className="check"><input type="checkbox" checked={!!ligada} onChange={trocar(rota)} /> {rotulo}</label>
    : <span className="check" aria-hidden="true" style={{ visibility: 'hidden' }}><input type="checkbox" tabIndex={-1} readOnly /> {rotulo}</span>;
  return (
    <section className="conn-group">
      <h3>{t('conexoes.cuidado.titulo')}</h3>
      <p className="muted small">{t('conexoes.cuidado.texto')}</p>
      {opcao(st.data?.confirmarOrganizar, '/api/conexoes/confirmar-organizar', ROTULO_CONFIRMAR_ORGANIZAR)}
      <p className="muted small">{t('conexoes.cuidado.organizar')}</p>
      {opcao(st.data?.aprovarDepoisDeLer, '/api/conexoes/aprovar-depois-de-ler', ROTULO_APROVAR_DEPOIS_DE_LER)}
      <p className="muted small">{t('conexoes.cuidado.depoisDeLer')}</p>
      {st.data?.aprovarDepoisDeLerBarra && <p className="warn">{AVISO_APROVAR_SEM_CARTAO}</p>}
      {err != null && <ErroCartao titulo={t('conexoes.erro.salvar')} erro={err} />}
    </section>
  );
}


function Disconnect({ i, reload, label, conta = '' }: { i: Integration; reload: () => void; label?: string; conta?: string }) {
  const t = useT();
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  if (!ask) return <button className="btn btn--sm btn--ghost" onClick={() => setAsk(true)}>{label ?? t('conexoes.desconectar.botao')}</button>;
  // o que acontece de verdade: conta emprestada só deixa de ser usada aqui; a que outros workspaces usam continua com eles
  const outros = i.usadaEm ?? [];
  const efeito = i.sharedFrom ? t('conexoes.desconectar.emprestada', { workspace: i.sharedFrom })
    : outros.length ? (outros.length === 1 ? t('conexoes.desconectar.outroUm', { workspace: outros[0] }) : t('conexoes.desconectar.outrosVarios', { lista: fmtLista(outros) }))
    : t('conexoes.desconectar.apaga');
  return (
    <div className="confirm">
      {i.sharedFrom ? t('conexoes.desconectar.perguntaEmprestada', { nome: i.name, efeito }) : t('conexoes.desconectar.pergunta', { nome: i.name, efeito })}
      <button className="btn btn--sm btn--primary" onClick={async () => { try { await api.del(comConta(`/api/integrations/${i.kind}`, conta)); setAsk(false); reload(); } catch (e) { setErr(e); } }}>{i.sharedFrom ? t('conexoes.desconectar.deixarDeUsar') : t('conexoes.desconectar.botao')}</button>
      <button className="btn btn--sm btn--ghost" onClick={() => setAsk(false)}>{t('conexoes.acao.cancelar')}</button>
      {err != null && <ErroCartao titulo={t('conexoes.erro.desconectar')} erro={err} />}
    </div>
  );
}

/** Credencial colada: um ou mais campos (token, chave, endereço, e-mail), conferidos no serviço antes de conectar. */
/** conta: 'nova' (mais uma conta deste aplicativo) ou a de outra conta que caiu; sem ela, a principal, como sempre. */
function TokenConnect({ i, reload, autorizar, conta, onCancel }: { i: Integration; reload: () => void; autorizar: boolean; conta?: string; onCancel?: () => void }) {
  const t = useT();
  const [trocar, setTrocar] = useState(!!conta);
  const [v, setV] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [ok, setOk] = useState<string | null>(null);
  if (i.state === 'connected' && !trocar) return (
    <>
      {ok && <p className="ok" role="status">{ok}</p>}
      {/* conectada do jeito antigo (ex.: Pipefy com o código pessoal): funciona, e o botão leva ao jeito novo */}
      {i.aviso && (
        <div className="conn-reautorizar">
          <p className="warn">{i.aviso}</p>
          <button className="btn btn--primary" onClick={() => { setOk(null); setTrocar(true); }}>{t('conexoes.token.reconectarNovo')}</button>
        </div>
      )}
      {/* o agente ou o teste diz à pessoa "autorizar de novo": aqui isso é colar uma credencial com a permissão que faltou */}
      {(i.error || autorizar) && (
        <div className="conn-reautorizar">
          <p className="warn">{t('conexoes.token.faltouPermissao', { app: i.name })}</p>
          <button className="btn btn--primary" onClick={() => { setOk(null); setTrocar(true); }}>{t('conexoes.acao.autorizarDeNovo')}</button>
        </div>
      )}
      <button className="btn btn--sm btn--ghost" onClick={() => { setOk(null); setTrocar(true); }}>{t('conexoes.acao.outraConta')}</button>{' '}
      <Disconnect i={i} reload={reload} label={i.sharedFrom ? t('conexoes.desconectar.deixarAqui') : t('conexoes.desconectar.desteWorkspace')} />
    </>
  );
  // i18n-ok: 'token' é o nome do campo que a API espera; o rótulo e o exemplo vêm do dicionário
  const fields = i.fields.length ? i.fields : [{ name: 'token', label: t('conexoes.token.campo'), secret: true, placeholder: t('conexoes.token.campoExemplo'), opcional: false }];
  // Trello: com a chave digitada, o link já abre a autorização (leitura e escrita, sem validade) para gerar o token
  const trelloKey = i.kind === 'trello' && /^[a-f0-9]{32}$/i.test((v.key ?? '').trim()) ? v.key.trim() : null;
  return (
    <form className="token-form" onSubmit={async (e) => {
      e.preventDefault(); setErr(null);
      // o botão nunca fica apagado esperando: faltou um campo, a tela diz qual
      const faltam = fields.filter((f) => !f.opcional && !(v[f.name] ?? '').trim());
      if (faltam.length) { setErr(t('conexoes.token.preencha', { campos: fmtLista(faltam.map((f) => f.label)) })); return; }
      setBusy(true);
      try {
        // campo opcional em branco não vai (ex.: o endereço do GitLab, em branco para gitlab.com)
        const credentials = Object.fromEntries(fields.filter((f) => (v[f.name] ?? '').trim()).map((f) => [f.name, (v[f.name] ?? '').trim()]));
        const r = await api.post<{ account: string }>(`/api/integrations/${i.kind}/token`, conta ? { credentials, conta } : { credentials });
        setV({}); setTrocar(!!conta); setOk(t('conexoes.token.conectada', { conta: r.account })); reload(); onCancel?.();
      } catch (x) { setErr(x); } finally { setBusy(false); }
    }}>
      {i.help?.antes && <p className="warn conn-antes" role="note">{i.help.antes}</p>}
      {i.help && <p className="hint">{i.help.steps} <a href={i.help.url} target="_blank" rel="noreferrer noopener">{t('conexoes.token.abrirPagina')}</a></p>}
      {!!i.help?.extras?.length && <p className="row row--wrap">{i.help.extras.map((x) => ('url' in x
        ? <a key={x.rotulo} className="btn btn--sm btn--ghost" href={x.url} target="_blank" rel="noreferrer noopener">{x.rotulo}</a>
        : <CopiarTexto key={x.rotulo} rotulo={x.rotulo} texto={x.copiar} />))}</p>}
      {trelloKey && <p className="hint">{tn('conexoes.token.trello', { link: <a href={`https://trello.com/1/authorize?expiration=never&scope=read,write&response_type=token&name=Ergon&key=${trelloKey}`} target="_blank" rel="noreferrer noopener">{t('conexoes.token.trelloLink')}</a> })}</p>}
      {fields.map((f) => (
        <label key={f.name} className="field">{f.label}
          <input type={f.secret ? 'password' : 'text'} autoComplete="off" spellCheck={false} value={v[f.name] ?? ''} placeholder={f.placeholder} onChange={(e) => setV({ ...v, [f.name]: e.target.value })} />
        </label>
      ))}
      <p className="row row--wrap">
        <button className="btn btn--primary" disabled={busy}>{busy ? t('conexoes.acao.conferindo') : t('conexoes.token.conectar')}</button>
        {trocar && <button type="button" className="btn btn--ghost" onClick={() => { setTrocar(!!conta); setV({}); setErr(null); onCancel?.(); }}>{t('conexoes.acao.cancelar')}</button>}
      </p>
      {err != null && <ErroCartao titulo={t('conexoes.erro.conectar')} erro={err} />}
    </form>
  );
}

/** Texto longo para colar noutro lugar (ex.: o texto do app do Slack): um botão, em vez do texto no meio dos passos. */
function CopiarTexto({ rotulo, texto }: { rotulo: string; texto: string }) {
  const t = useT();
  const [feito, setFeito] = useState<'copiado' | 'mostrar' | null>(null);
  useEffect(() => { if (feito !== 'copiado') return; const t = window.setTimeout(() => setFeito(null), 2500); return () => window.clearTimeout(t); }, [feito]);
  return (
    <>
      {/* i18n-ok: "copiado" e "mostrar" são estados internos do botão; o texto vem do dicionário */}
      <button type="button" className="btn btn--sm btn--ghost" onClick={async () => { try { await navigator.clipboard.writeText(texto); setFeito('copiado'); } catch { setFeito('mostrar'); } }}>{feito === 'copiado' ? t('conexoes.copiar.copiado') : rotulo}</button>
      {/* sem acesso à área de transferência: o texto aparece selecionado, para copiar com Ctrl+C */}
      {feito === 'mostrar' && <textarea className="conn-copiar" readOnly rows={3} value={texto} aria-label={rotulo} ref={(el) => el?.select()} />}
    </>
  );
}

/** Textos de cada login com a conta (o mecanismo é um só no servidor: sso.ts): as chaves do dicionário. */
type Provedor = 'microsoft' | 'google';
const SSO_TEXT: Record<string, { button: `conexoes.sso.${Provedor}.botao`; what: `conexoes.sso.${Provedor}.oQue` }> = {
  microsoft: { button: 'conexoes.sso.microsoft.botao', what: 'conexoes.sso.microsoft.oQue' },
  google: { button: 'conexoes.sso.google.botao', what: 'conexoes.sso.google.oQue' },
};

function Sso({ i, reload, faltam, autorizar }: { i: Integration; reload: () => void; faltam: string[]; autorizar: boolean }) {
  const t = useT();
  const [err, setErr] = useState<unknown>(null);
  const chaves = SSO_TEXT[i.kind];
  const txt = chaves ? { button: t(chaves.button), what: t(chaves.what) } : { button: t('conexoes.sso.entrarCom', { nome: i.name }), what: '' };
  const entrar = async () => { setErr(null); try { const r = await api.post<{ url: string }>(`/api/integrations/${i.kind}/start`); location.href = r.url; } catch (e) { setErr(e); } };
  if (i.state === 'connected') return (
    <>
      {/* faltou permissão (conta antiga, ou o serviço recusou uma ação): o botão que o agente e o teste apontam */}
      {(faltam.length > 0 || !!i.error || autorizar) && (
        <div className="conn-reautorizar">
          {faltam.length > 0 && <p className="warn">{t('conexoes.sso.antesDasAcoes')}</p>}
          <button className="btn btn--primary" onClick={() => void entrar()}>{t('conexoes.acao.autorizarDeNovo')}</button>
        </div>
      )}
      <div className="row row--wrap conn-principais">
        <button className="btn btn--sm btn--ghost" onClick={() => void entrar()}>{t('conexoes.acao.outraConta')}</button>
        <Disconnect i={i} reload={reload} />
      </div>
      {err != null && <ErroCartao titulo={t('conexoes.erro.conectar')} erro={err} />}
    </>
  );
  if (!i.ready) return <p className="hint">{t('conexoes.sso.naoRegistrado', { lugar: i.setup?.place ?? t('conexoes.sso.noProvedor'), doc: i.setup?.doc ?? t('conexoes.sso.aDocumentacao'), botao: txt.button })}</p>;
  const comecar = async () => { setErr(null); try { const r = await api.post<{ url: string }>(`/api/integrations/${i.kind}/start`); location.href = r.url; } catch (e) { setErr(e); reload(); } };
  // a empresa exige o administrador já no primeiro login: o pedido vem pronto aqui, antes de haver conta conectada
  if (i.adminBase) return (
    <>
      <div className="conn-etapas conn-reautorizar">
        <h4>{t('conexoes.admin.empresaPrecisa')}</h4>
        <p className="small">{t('conexoes.admin.empresaTexto')}</p>
        {/* o primeiro acesso pede tudo de uma vez: a mensagem ao administrador diz tudo o que o link pede */}
        <PedirAoAdministrador link={i.adminBase.link} etapa="base" depois={t('conexoes.admin.jaAprovaramEntrar')} aberto />
        <p className="row row--wrap"><button className="btn btn--primary" onClick={() => void comecar()}>{t('conexoes.admin.jaAprovaramEntrar')}</button></p>
      </div>
      {err != null && <ErroCartao titulo={t('conexoes.erro.conectar')} erro={err} />}
    </>
  );
  return (
    <>
      <button className="btn btn--primary" onClick={() => void comecar()}>{txt.button}</button>
      {txt.what && <p className="hint">{txt.what}</p>}
      {err != null && <ErroCartao titulo={t('conexoes.erro.conectar')} erro={err} />}
    </>
  );
}

/** O que cada etapa da Microsoft libera, dito para a pessoa (sso.ts tem as permissões de cada uma): as chaves do dicionário. */
const ETAPA_TEXTO: Record<EtapaConsentimento['id'], { titulo: `conexoes.etapa.${EtapaConsentimento['id']}.titulo`; oQue: `conexoes.etapa.${EtapaConsentimento['id']}.oQue` }> = {
  base: { titulo: 'conexoes.etapa.base.titulo', oQue: 'conexoes.etapa.base.oQue' },
  trabalho: { titulo: 'conexoes.etapa.trabalho.titulo', oQue: 'conexoes.etapa.trabalho.oQue' },
  leitura: { titulo: 'conexoes.etapa.leitura.titulo', oQue: 'conexoes.etapa.leitura.oQue' },
  canais: { titulo: 'conexoes.etapa.canais.titulo', oQue: 'conexoes.etapa.canais.oQue' },
};

/**
 * O que a conta Microsoft já liberou, etapa por etapa, e o próximo passo de cada uma: liberar (a própria pessoa), pedir ao
 * administrador (o link pronto, que ela mesma copia e envia) ou entrar de novo depois que ele aprovou.
 */
function EtapasMicrosoft({ etapas, recarregar }: { etapas: EtapaConsentimento[]; recarregar: () => void }) {
  const t = useT();
  const [err, setErr] = useState<unknown>(null);
  const pedir = async (etapa: EtapaConsentimento['id']) => {
    setErr(null);
    // a etapa base é o login inteiro (escolhe a conta e segue sozinho pelas outras)
    try { const r = await api.post<{ url: string }>('/api/integrations/microsoft/start', etapa === 'base' ? {} : { etapa }); location.href = r.url; } catch (e) { setErr(e); recarregar(); }
  };
  const liberadas = etapas.filter((e) => e.estado === 'ok').length;
  const falta = etapas.some((e) => e.estado !== 'ok' && !e.opcional);
  return (
    <details className="conn-secao conn-etapas" open={falta || !!err || undefined}>
      <summary>{t('conexoes.etapas.titulo')} <span className={`badge ${falta ? 'badge--warn' : 'badge--ok'}`}>{t('conexoes.etapas.resumo', { n: liberadas, total: etapas.length })}</span></summary>
      <ul className="conn-teste__lista conn-etapas__lista">{etapas.map((e) => <EtapaLinha key={e.id} e={e} pedir={() => void pedir(e.id)} />)}</ul>
      {err != null && <ErroCartao titulo={t('conexoes.erro.conectar')} erro={err} />}
    </details>
  );
}

function EtapaLinha({ e, pedir }: { e: EtapaConsentimento; pedir: () => void }) {
  const t = useT();
  const txt = ETAPA_TEXTO[e.id];
  // o motivo gravado na etapa, em português (o erro da Microsoft fica só no registro)
  const motivo = motivoDoLogin(e.erro);
  const titulo = <><b>{t(txt.titulo)}</b> <span className="muted small">({t(txt.oQue)})</span></>;
  if (e.estado === 'ok') return <li><span className="badge badge--ok">{t('conexoes.etapa.liberado')}</span> {titulo}</li>;
  if (e.estado === 'aprovado') return (
    <li><span className="badge badge--ok">{t('conexoes.etapa.aprovado')}</span> {titulo}
      <p className="row row--wrap"><button className="btn btn--sm btn--primary" onClick={pedir}>{t('conexoes.etapa.autorizarAgora')}</button><span className="muted small">{t('conexoes.etapa.faltaEntrar')}</span></p>
    </li>
  );
  if (e.estado === 'pedido') return (
    <li><span className="badge badge--warn">{t('conexoes.etapa.esperando')}</span> {titulo}
      <p className="row row--wrap"><span className="muted small">{t('conexoes.etapa.paginaAberta')}</span><button className="btn btn--sm btn--ghost" onClick={pedir}>{t('conexoes.etapa.abrirDeNovo')}</button></p>
    </li>
  );
  // na empresa, leitura e canais costumam ser do administrador (e o Teams, quando a empresa exige): o pedido vem pronto, e quem
  // envia é a pessoa. Os canais são opcionais e o login segue até eles sozinho: voltar sem eles é esperado, nada em vermelho
  if (e.administrador && e.link && (e.estado === 'bloqueado' || e.opcional)) return (
    <li><span className={`badge ${e.estado === 'bloqueado' && !e.opcional ? 'badge--err' : ''}`}>{t('conexoes.etapa.precisaAdmin')}</span> {titulo}
      {motivo && <p className="muted small">{motivo}</p>}
      <PedirAoAdministrador link={e.link} etapa={e.id} aberto={!e.opcional}>
        <p className="row row--wrap"><button className="btn btn--sm btn--primary" onClick={pedir}>{t('conexoes.admin.jaAprovaramConectar')}</button></p>
      </PedirAoAdministrador>
    </li>
  );
  return (
    <li><span className="badge">{e.estado === 'bloqueado' ? t('conexoes.etapa.naoLiberado') : t('conexoes.etapa.faltaLiberar')}</span> {titulo}
      {motivo && <p className="muted small">{motivo}</p>}
      <p className="row row--wrap">
        <button className="btn btn--sm btn--primary" onClick={pedir}>{e.estado === 'bloqueado' ? t('conexoes.etapa.tentarDeNovo') : e.id === 'leitura' ? t('conexoes.etapa.liberarLeitura') : e.id === 'base' ? t('conexoes.acao.autorizarDeNovo') : t('conexoes.etapa.liberar')}</button>
        {e.administrador && <span className="muted small">{t('conexoes.etapa.costumaAdmin')}</span>}
      </p>
      {/* quem já sabe que a empresa exige o administrador vai direto ao pedido, sem passar pela página da Microsoft */}
      {e.administrador && e.link && <PedirAoAdministrador link={e.link} etapa={e.id} />}
    </li>
  );
}

/**
 * O pedido ao administrador: o link (escopos explícitos, para ele ver exatamente o que aprova) e uma mensagem pronta. A pessoa
 * copia e envia ela mesma; nada sai daqui sozinho. Quem aprova abre noutro computador, e a página final tenta voltar para este:
 * lá ela pode mostrar um erro, e isso é esperado.
 */
function PedirAoAdministrador({ link, etapa, depois, aberto, children }: { link: string; etapa: EtapaConsentimento['id']; depois?: string; aberto?: boolean; children?: ReactNode }) {
  const t = useT();
  const oQue = oQuePedirAoAdministrador(etapa);
  const mensagem = t('conexoes.admin.mensagem', { oQue, link });
  // recolhido quando é opcional (os canais do Teams): o pedido fica a um clique, sem ocupar o cartão
  return (
    <details className="conn-admin conn-secao conn-secao--sub" open={aberto || undefined}>
      <summary>{t('conexoes.admin.pedir')}</summary>
      <p className="hint">{t('conexoes.admin.instrucoes', { depois: depois ?? t('conexoes.admin.jaAprovaramConectar') })}</p>
      <p className="row row--wrap"><CopiarTexto rotulo={t('conexoes.admin.copiarLink')} texto={link} /><CopiarTexto rotulo={t('conexoes.admin.copiarMensagem')} texto={mensagem} /></p>
      {children}
    </details>
  );
}

/**
 * As contas deste aplicativo (rc.29): a principal é o próprio cartão, como sempre; com mais de uma, a lista diz qual é a
 * principal, deixa dar um nome a cada uma, ligar e desligar para a equipe e as rotinas, a escrita de cada uma e trocar a
 * principal. "Adicionar outra conta" aparece com a principal conectada.
 */
function ContasDoApp({ i, reload, estado }: { i: Integration; reload: () => void; estado: EstadoDe }) {
  const t = useT();
  const contas = i.contas ?? [];
  const varias = temVariasContas(i);
  const outrasPendentes = contas.filter((c) => !c.principal && c.state !== 'off');
  if (!varias && !podeAdicionar(i) && !outrasPendentes.length) return null;
  return (
    <section className="conn-contas" aria-label={t('conexoes.multi.titulo')}>
      {varias && (
        <>
          <h4>{t('conexoes.multi.titulo')}</h4>
          <p className="hint">{t('conexoes.multi.texto')}</p>
          <ul className="conn-contas__lista">{contas.filter((c) => c.state !== 'off').map((c) => <LinhaDaConta key={c.id} i={i} c={c} reload={reload} estado={estado} />)}</ul>
        </>
      )}
      {!varias && outrasPendentes.map((c) => <LinhaDaConta key={c.id} i={i} c={c} reload={reload} estado={estado} />)}
      {podeAdicionar(i) && <AdicionarConta i={i} reload={reload} />}
    </section>
  );
}

/** Uma conta da lista: o nome (editável), o selo, a principal, ligada para a equipe, só leitura e o que fazer com ela. */
function LinhaDaConta({ i, c, reload, estado }: { i: Integration; c: ContaDaTela; reload: () => void; estado: EstadoDe }) {
  const t = useT();
  const [nomeando, setNomeando] = useState(false);
  const [apelido, setApelido] = useState(c.apelido ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [testar, setTestar] = useState(false);
  const pode = acoesDaLinha(i, c);
  const chave = c.principal ? 'principal' : c.conta;
  const doCatalogo = estado.eu?.contas?.find((x) => x.conta === c.conta);
  const estadoDaConta = estadoDaConexao(c);
  const mudar = async (corpo: Record<string, unknown>) => {
    if (busy) return; // o clique duplo não manda duas vezes
    setErr(null); setBusy(true);
    try { await api.patch(`/api/integrations/${i.kind}/contas/${chave}`, corpo); setNomeando(false); reload(); estado.reload(); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const soLeitura = async (on: boolean) => { setErr(null); try { await api.put(`/api/conexoes/${i.kind}/so-leitura`, { on, conta: c.conta }); estado.reload(); } catch (e) { setErr(e); } };
  const entrarDeNovo = async () => { setErr(null); try { const r = await api.post<{ url: string }>(`/api/integrations/${i.kind}/start`, { conta: c.conta }); location.href = r.url; } catch (e) { setErr(e); } };
  // a conta como o cartão de sempre a vê: o WhatsApp de outro número e o "conectar de novo" por credencial usam os mesmos blocos
  const comoIntegracao: Integration = { ...i, state: c.state, account: c.account, error: c.error, connectedAt: c.connectedAt, lastSyncAt: c.lastSyncAt, sharedFrom: c.sharedFrom, usadaEm: [], aviso: c.aviso, live: c.live };
  return (
    <li className={`conn-conta ${c.ativa ? '' : 'conn-conta--off'}`}>
      <div className="row row--wrap">
        <strong>{nomeNaTela(c, t('conexoes.multi.semNome'))}</strong>
        {c.principal ? <span className="badge badge--ok">{t('conexoes.multi.principal')}</span> : estadoDaConta && <Estado e={estadoDaConta} />}
        {!c.ativa && <span className="badge">{t('conexoes.multi.desligada')}</span>}
        {c.apelido && c.account && c.apelido !== c.account && <span className="muted small">{c.account}</span>}
        <span className="grow" />
        {pode.tornarPrincipal && <button className="btn btn--sm btn--ghost" onClick={() => void mudar({ principal: true })}>{busy ? t('conexoes.multi.salvando') : t('conexoes.multi.tornarPrincipal')}</button>}
        {!nomeando && <button className="btn btn--sm btn--ghost" onClick={() => { setApelido(c.apelido ?? ''); setNomeando(true); }}>{t('conexoes.multi.renomear')}</button>}
      </div>
      {nomeando && (
        <form className="row row--wrap" onSubmit={(e) => { e.preventDefault(); void mudar({ apelido: apelido.trim() }); }}>
          <label className="field">{t('conexoes.multi.apelido')}
            <input type="text" maxLength={60} value={apelido} placeholder={c.account ?? ''} onChange={(e) => setApelido(e.target.value)} autoFocus />
          </label>
          <button className="btn btn--sm btn--primary">{busy ? t('conexoes.multi.salvando') : t('conexoes.acao.salvar')}</button>
          <button type="button" className="btn btn--sm btn--ghost" onClick={() => setNomeando(false)}>{t('conexoes.acao.cancelar')}</button>
          <span className="hint">{t('conexoes.multi.apelidoDica')}</span>
        </form>
      )}
      {c.error && !c.principal && <ErroCartao titulo={t('conexoes.erro.conexao')} erro={c.error} />}
      {c.state === 'connected' && c.lastSyncAt && <p className="muted small">{t('conexoes.detalhe.ultimaLeitura', { quando: fmtDataHora(c.lastSyncAt) })}</p>}
      {pode.ligarDesligar && <label className="check"><input type="checkbox" checked={c.ativa} onChange={(e) => void mudar({ ativa: e.target.checked })} /> {t('conexoes.multi.usada')}</label>}
      {/* a escrita é de cada conta: só leitura numa não muda a outra */}
      {pode.ligarDesligar && doCatalogo?.escreve && <label className="check"><input type="checkbox" checked={!!doCatalogo.soLeitura} onChange={(e) => void soLeitura(e.target.checked)} /> {t('conexoes.multi.soLeitura')}</label>}
      {pode.whatsapp && <WhatsApp i={comoIntegracao} reload={reload} conta={c.conta} />}
      {pode.conectarDeNovo && (i.auth === 'token'
        ? <TokenConnect i={comoIntegracao} reload={reload} autorizar conta={c.conta} />
        : <p><button className="btn btn--sm btn--primary" onClick={() => void entrarDeNovo()}>{t('conexoes.multi.conectarDeNovo')}</button></p>)}
      <p className="row row--wrap">
        {!c.principal && c.state === 'connected' && (testar ? null : <button className="btn btn--sm btn--ghost" onClick={() => setTestar(true)}>{t('conexoes.multi.testar')}</button>)}
        {pode.desconectar && !pode.whatsapp && <Disconnect i={comoIntegracao} reload={reload} conta={c.conta} label={t('conexoes.multi.desconectar')} />}
      </p>
      {testar && <TestarConexao i={comoIntegracao} reload={reload} onFaltou={() => undefined} conta={c.conta} />}
      {err != null && <ErroCartao titulo={t('conexoes.erro.salvar')} erro={err} />}
    </li>
  );
}

/** "Adicionar outra conta": colar a credencial da outra, entrar com ela, ler o QR do outro número, ou usar a de outro workspace. */
function AdicionarConta({ i, reload }: { i: Integration; reload: () => void }) {
  const t = useT();
  const [aberto, setAberto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const como = comoAdicionar(i);
  const reusar = i.reutilizaveis ?? [];
  const entrar = async () => {
    if (busy) return;
    setErr(null); setBusy(true);
    try {
      if (como === 'login') { const r = await api.post<{ url: string }>(`/api/integrations/${i.kind}/start`, { conta: 'nova' }); location.href = r.url; return; }
      // o número novo aparece na lista, com o QR dele
      await api.post('/api/integrations/whatsapp/start', { conta: 'nova' }); setAberto(false); reload();
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const usar = async (workspaceId: string, origemConta: string) => { setErr(null); try { await api.post(`/api/conexoes/${i.kind}/usar-de`, { workspaceId, origemConta, conta: 'nova' }); setAberto(false); reload(); } catch (e) { setErr(e); } };
  if (!aberto) return <p><button className="btn btn--sm" onClick={() => setAberto(true)}><Icon name="plus" size={14} /> {como === 'qr' ? t('conexoes.multi.adicionarNumero') : t('conexoes.multi.adicionar')}</button></p>;
  return (
    <div className="conn-adicionar">
      <p className="hint">{como === 'credencial' ? t('conexoes.multi.adicionarCredencial') : como === 'login' ? t('conexoes.multi.adicionarLogin') : t('conexoes.multi.adicionarQr')}</p>
      {como === 'credencial'
        ? <TokenConnect i={{ ...i, state: 'off', error: null, aviso: null }} reload={reload} autorizar={false} conta="nova" onCancel={() => setAberto(false)} />
        : (
          <p className="row row--wrap">
            <button className="btn btn--primary" onClick={() => void entrar()}>{busy ? t('conexoes.acao.conferindo') : como === 'qr' ? t('conexoes.multi.adicionarNumero') : t('conexoes.multi.adicionar')}</button>
            <button className="btn btn--ghost" onClick={() => setAberto(false)}>{t('conexoes.acao.cancelar')}</button>
          </p>
        )}
      {reusar.length > 0 && (
        <>
          <p className="hint">{t('conexoes.multi.usarDeOutro')}</p>
          <p className="row row--wrap">{reusar.map((r) => (
            <button key={`${r.workspaceId}|${r.origemConta ?? ''}`} className="btn btn--sm btn--ghost" onClick={() => void usar(r.workspaceId, r.origemConta ?? '')}>{r.conta ? t('conexoes.reusar.usar', { conta: r.conta, workspace: r.workspace }) : t('conexoes.reusar.usarSemNome', { workspace: r.workspace })}</button>
          ))}</p>
        </>
      )}
      {err != null && <ErroCartao titulo={t('conexoes.erro.conectar')} erro={err} />}
    </div>
  );
}

interface WaState { status: string; experimental?: boolean; riscosAceitos?: boolean; qr: string | null; me: string | null; error: string | null; read: number; seen: number; filters: { direct: boolean; groups: boolean; cards: boolean; labels: string[]; exceptions: string[] }; chats: Array<{ id: string; name: string; group: boolean }>; labels: string[] }

/** conta: qual dos números ('' = o principal); cada número tem o seu QR, a sua leitura e os seus filtros. */
function WhatsApp({ i, reload, conta = '' }: { i: Integration; reload: () => void; conta?: string }) {
  const t = useT();
  const st = useResource<WaState>(comConta('/api/integrations/whatsapp', conta), ['integrations.changed', 'events.changed']);
  const [err, setErr] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const live = st.data?.status ?? 'off';
  const [ask, setAsk] = useState(false);
  const [aceite, setAceite] = useState(false);
  const start = async (aceitoRiscos = false) => {
    if (!aceitoRiscos && !st.data?.riscosAceitos) { setAsk(true); return; }
    setErr(null); setBusy(true); setAsk(false);
    try { await api.post('/api/integrations/whatsapp/start', { ...(aceitoRiscos ? { aceitoRiscos: true } : {}), ...(conta ? { conta } : {}) }); st.reload(); reload(); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const stop = async () => { try { await api.post('/api/integrations/whatsapp/stop', conta ? { conta } : {}); st.reload(); reload(); } catch (e) { setErr(e); } };
  const setF = async (patch: Partial<WaState['filters']>) => { setErr(null); try { await api.put('/api/integrations/whatsapp/filters', conta ? { ...patch, conta } : patch); st.reload(); } catch (e) { setErr(e); } };
  const f = st.data?.filters;
  return (
    <>
      {i.state !== 'connected' && live !== 'qr' && live !== 'starting' && (
        <>
          <button className="btn btn--primary" onClick={() => void start()} disabled={busy}>{t('conexoes.wa.conectarQr')}</button>
          <p className="hint">{t('conexoes.wa.experimentalTexto')}</p>
        </>
      )}
      {live === 'starting' && <p className="muted">{t('conexoes.wa.preparandoQr')}</p>}
      {live === 'qr' && st.data?.qr && (
        <div className="qr">
          <img src={st.data.qr} alt={t('conexoes.wa.qrAlt')} width={240} height={240} />
          <ol className="small">
            <li>{t('conexoes.wa.passo1')}</li>
            <li>{tn('conexoes.wa.passo2', { aparelhos: <b>{t('conexoes.wa.aparelhosConectados')}</b>, conectar: <b>{t('conexoes.wa.conectarAparelho')}</b> })}</li>
            <li>{t('conexoes.wa.passo3')}</li>
          </ol>
          <button className="btn btn--sm btn--ghost" onClick={stop}>{t('conexoes.acao.cancelar')}</button>
        </div>
      )}
      {st.data?.error && <ErroCartao titulo={t('conexoes.erro.conexao')} erro={st.data.error} />}
      {i.state === 'connected' && f && (
        <div className="wa-filters">
          <p className="small">{live === 'connected' ? <span className="badge badge--ok">{t('conexoes.wa.lendo')}</span> : <span className="badge badge--warn">{live === 'starting' ? t('conexoes.wa.reconectando') : t('conexoes.wa.parado')}</span>} {t('conexoes.wa.lidas', { n: st.data!.read })}{st.data!.seen > st.data!.read ? ` ${t('conexoes.wa.ignoradas', { n: st.data!.seen - st.data!.read })}` : ''}</p>
          {live !== 'connected' && live !== 'starting' && <button className="btn btn--sm" onClick={() => void start()}>{t('conexoes.wa.retomar')}</button>}
          <h4>{t('conexoes.wa.oQueELido')}</h4>
          <label className="check"><input type="checkbox" checked={f.direct} onChange={(e) => void setF({ direct: e.target.checked })} /> {t('conexoes.wa.individuais')}</label>
          <label className="check"><input type="checkbox" checked={f.groups} onChange={(e) => void setF({ groups: e.target.checked })} /> {t('conexoes.wa.grupos')}</label>
          <label className="check"><input type="checkbox" checked={f.cards} onChange={(e) => void setF({ cards: e.target.checked })} /> {t('conexoes.wa.cards')}</label>
          <ListEditor label={t('conexoes.wa.etiquetas')} values={f.labels} suggestions={st.data!.labels} onChange={(labels) => void setF({ labels })} placeholder={t('conexoes.wa.etiquetasExemplo')} />
          <ListEditor label={t('conexoes.wa.nuncaLer')} values={f.exceptions} suggestions={st.data!.chats.map((c) => c.name)} onChange={(exceptions) => void setF({ exceptions })} placeholder={t('conexoes.wa.nuncaLerExemplo')} />
          <CanalDaEquipeWhatsApp conta={conta} />
          <Disconnect i={i} reload={() => { st.reload(); reload(); }} label={conta ? t('conexoes.multi.desconectarNumero') : t('conexoes.wa.desconectar')} conta={conta} />
        </div>
      )}
      {err != null && <ErroCartao titulo={t('conexoes.erro.acao')} erro={err} />}
      {i.state === 'connected' && st.data && !st.data.riscosAceitos && (
        <div className="conn-reautorizar">
          <p className="warn">{t('conexoes.wa.podemResponder')}</p>
          <button className="btn btn--primary" onClick={() => setAceite(true)}>{t('conexoes.wa.verEAceitar')}</button>
        </div>
      )}
      {aceite && <WhatsAppRisks onClose={() => setAceite(false)} onAccept={async () => { setAceite(false); try { await api.post('/api/integrations/whatsapp/aceitar-riscos'); st.reload(); } catch (e) { setErr(e); } }} />}
      {ask && <WhatsAppRisks onClose={() => setAsk(false)} onAccept={() => void start(true)} />}
    </>
  );
}

/** Informações e riscos do WhatsApp experimental. Com onAccept, conectar só depois do "li e entendi". Mudou o texto
 *  em algo que importa? Suba WA_RISKS_VERSION (server/src/services/whatsapp.ts) para pedir o aceite de novo. */
type ItemDeRisco = 'c1' | 'c2' | 'c3' | 'r1' | 'r2' | 'r3' | 'r4' | 'r5' | 'r6';
function WhatsAppRisks({ onClose, onAccept }: { onClose: () => void; onAccept?: () => void }) {
  const t = useT();
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  /** um item da lista: a frase inteira, com o trecho em negrito no lugar de {destaque} */
  const item = (frase: `conexoes.riscos.${ItemDeRisco}`, destaque: `conexoes.riscos.${ItemDeRisco}Destaque`) => <li>{tn(frase, { destaque: <b>{t(destaque)}</b> })}</li>;
  return (
    <div className="lock lock--dialog" role="dialog" aria-modal="true" aria-labelledby="wa-risks-title" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="auth__card wa-risks">
        <h2 className="auth__title" id="wa-risks-title">{t('conexoes.riscos.titulo')}</h2>
        <h4>{t('conexoes.riscos.comoFunciona')}</h4>
        <ul className="small">
          {item('conexoes.riscos.c1', 'conexoes.riscos.c1Destaque')}
          {item('conexoes.riscos.c2', 'conexoes.riscos.c2Destaque')}
          {item('conexoes.riscos.c3', 'conexoes.riscos.c3Destaque')}
          <li>{t('conexoes.riscos.c4')}</li>
        </ul>
        <h4>{t('conexoes.riscos.riscos')}</h4>
        <ul className="small">
          {item('conexoes.riscos.r1', 'conexoes.riscos.r1Destaque')}
          {item('conexoes.riscos.r2', 'conexoes.riscos.r2Destaque')}
          {item('conexoes.riscos.r3', 'conexoes.riscos.r3Destaque')}
          {item('conexoes.riscos.r4', 'conexoes.riscos.r4Destaque')}
          {item('conexoes.riscos.r5', 'conexoes.riscos.r5Destaque')}
          {item('conexoes.riscos.r6', 'conexoes.riscos.r6Destaque')}
        </ul>
        <h4>{t('conexoes.riscos.parar')}</h4>
        <p className="small">{tn('conexoes.riscos.pararTexto', { aparelhos: <b>{t('conexoes.wa.aparelhosConectados')}</b> })}</p>
        {onAccept ? (
          <>
            <label className="check"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> {t('conexoes.riscos.li')}</label>
            <button className="btn btn--primary btn--block" disabled={!ok} onClick={onAccept}>{t('conexoes.riscos.aceitar')}</button>
            <button className="btn btn--block auth__alt" onClick={onClose}>{t('conexoes.riscos.agoraNao')}</button>
          </>
        ) : (
          <button className="btn btn--block" onClick={onClose}>{t('conexoes.acao.fechar')}</button>
        )}
      </div>
    </div>
  );
}

function ListEditor({ label, values, suggestions, onChange, placeholder }: { label: string; values: string[]; suggestions: string[]; onChange: (v: string[]) => void; placeholder: string }) {
  const t = useT();
  const [v, setV] = useState('');
  const add = (x: string) => { const s = x.trim(); if (s && !values.includes(s)) onChange([...values, s]); setV(''); };
  const sugg = suggestions.filter((s) => !values.includes(s) && (!v || s.toLowerCase().includes(v.toLowerCase()))).slice(0, 6);
  return (
    <div className="field">
      {label}
      <div className="row row--wrap">
        {values.map((x) => <span key={x} className="skill">{x} <button className="x" onClick={() => onChange(values.filter((y) => y !== x))} aria-label={t('conexoes.lista.tirar', { item: x })}>×</button></span>)}
        <form className="row" onSubmit={(e) => { e.preventDefault(); add(v); }}><input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} aria-label={label} /></form>
      </div>
      {sugg.length > 0 && v && <div className="row row--wrap">{sugg.map((s) => <button key={s} className="chip" onClick={() => add(s)}>+ {s}</button>)}</div>}
    </div>
  );
}

/** GET /api/canais: conversar com a equipe pelo Telegram e pelo Discord (o bot da própria pessoa) e, na rc.45, pelo Feishu/Lark e pelo DingTalk (o aplicativo da empresa). */
type NomeCanal = 'telegram' | 'discord' | 'feishu' | 'dingtalk' | 'wecom' | 'weixin' | 'whatsapp_cloud';
// i18n-ok: nomes de marca
const NOME_DO_CANAL: Record<NomeCanal, string> = { telegram: 'Telegram', discord: 'Discord', feishu: 'Feishu/Lark', dingtalk: 'DingTalk', wecom: 'WeCom', weixin: 'WeChat', whatsapp_cloud: 'WhatsApp' };
type CanalDeBot = 'telegram' | 'discord';
interface EstadoCanal {
  disponivel: boolean; motivo?: 'motor' | 'versao'; bot: boolean; conexao: 'conectado' | 'conectando' | 'sem_conexao' | null; codigoRecusado?: boolean;
  ligado: { nome: string | null; desde: string; avisos: boolean } | null;
  /** rc.46: o WeChat pessoal (experimental) e a versão do texto do risco que o consentimento confirma */
  experimental?: boolean; riscoVersao?: number;
  /** rc.47: o WhatsApp oficial: o serviço de canais (o endereço público do webhook) e o que colar no painel da Meta */
  oficial?: boolean; rele?: 'ok' | 'indisponivel' | 'conferindo';
  webhook?: { url: string; verifyToken: string | null; phoneNumberId: string; ultimaEm: string | null } | null;
}
const ERRO_CANAL: Record<string, `conexoes.canal.erro.${'formato' | 'formato_app' | 'formato_wa' | 'rele' | 'codigo' | 'tentativas' | 'motor'}`> = {
  formato_wa: 'conexoes.canal.erro.formato_wa', rele: 'conexoes.canal.erro.rele',
  formato: 'conexoes.canal.erro.formato', formato_app: 'conexoes.canal.erro.formato_app', codigo: 'conexoes.canal.erro.codigo', tentativas: 'conexoes.canal.erro.tentativas', motor: 'conexoes.canal.erro.motor',
};
/** O console de desenvolvedores de cada aplicativo (o Lark internacional tem o próprio). */
// i18n-ok: exemplos do formato do App ID (não é texto de tela)
const EXEMPLO_APP_ID: Partial<Record<NomeCanal, string>> = { feishu: 'cli_a1b2c3d4e5f6a7b8', dingtalk: 'ding1a2b3c4d5e6f7g8', wecom: 'aibQx7Lm2Np9Rs4Tv' };
const CONSOLE_DO_APP = { feishu: 'https://open.feishu.cn/app', lark: 'https://open.larksuite.com/app', dingtalk: 'https://open-dev.dingtalk.com/', wecom: 'https://work.weixin.qq.com/wework_admin/frame' } as const;

/**
 * Conexões › "Conversar com a equipe pelo Telegram / pelo Discord": a pessoa cria o bot dela, cola o código (fica com a
 * equipe dela, protegido), manda uma mensagem ao bot, digita o código que ele responde e confirma com a senha. Daí em
 * diante, o que ela escreve ao bot vai para a equipe, e as respostas, os cartões e os avisos voltam por lá.
 */
function ConversaPorCanal({ canal, estado, reload, onClose }: { canal: NomeCanal; estado: EstadoCanal; reload: () => void; onClose?: () => void }) {
  const t = useT();
  // rc.45: o Feishu/Lark e o DingTalk usam o aplicativo interno da empresa (App ID e App Secret), não um bot com código
  // rc.46: o WeCom também (Bot ID e Secret do robô inteligente); o WeChat pessoal liga pelo QR (LoginWeChat)
  // rc.47: o WhatsApp oficial também (Phone Number ID, token de acesso e App Secret do app da Meta: FormWhatsAppOficial)
  const deApp = canal === 'feishu' || canal === 'dingtalk' || canal === 'wecom' || canal === 'weixin' || canal === 'whatsapp_cloud';
  const [appId, setAppId] = useState('');
  const [dominio, setDominio] = useState<'feishu' | 'lark'>('feishu');
  const [token, setToken] = useState('');
  const [codigo, setCodigo] = useState('');
  const [senha, setSenha] = useState('');
  const [trocar, setTrocar] = useState(false);
  const [desligar, setDesligar] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [pronto, setPronto] = useState(false);
  const nome = canal === 'feishu' ? (dominio === 'lark' ? 'Lark' : 'Feishu') : NOME_DO_CANAL[canal];
  const agir = async (fn: () => Promise<unknown>, depois?: () => void) => {
    setErr(null); setBusy(true);
    try { await fn(); depois?.(); reload(); } catch (x) {
      if (x instanceof ApiError && x.code === 'invalid_login') setErr(t('conexoes.canal.senhaIncorreta'));
      else if (x instanceof ApiError && ERRO_CANAL[x.code]) setErr(t(ERRO_CANAL[x.code]));
      else setErr(x);
    } finally { setBusy(false); }
  };
  const e = estado;
  const titulo = t(`conexoes.canal.titulo.${canal}`);
  const conexao = e.conexao === 'conectado' ? t('conexoes.canal.conexao.conectado') : e.conexao === 'sem_conexao' ? t(deApp ? 'conexoes.canal.app.semConexao' : 'conexoes.canal.conexao.semConexao')
    : e.conexao === 'conectando' ? t(deApp ? 'conexoes.canal.app.conectando' : 'conexoes.canal.conexao.conectando') : null;
  const consoleDoApp = (url: string) => <a href={url} target="_blank" rel="noreferrer noopener">{t('conexoes.canal.app.console')}</a>;
  const passos = canal === 'weixin' || canal === 'whatsapp_cloud' ? null
    : canal === 'wecom'
    ? <ol className="small conn-passos">
        <li>{tn('conexoes.canal.wc.passo1', { console: <a href={CONSOLE_DO_APP.wecom} target="_blank" rel="noreferrer noopener">{t('conexoes.canal.wc.console')}</a> })}</li>
        <li>{t('conexoes.canal.wc.passo2')}</li>
        <li>{t('conexoes.canal.wc.passo3')}</li>
      </ol>
    : canal === 'feishu'
    ? <ol className="small conn-passos">
        <li>{tn('conexoes.canal.fs.passo1', { console: consoleDoApp(CONSOLE_DO_APP[dominio]) })}</li>
        <li>{t('conexoes.canal.fs.passo2')}</li>
        <li>{t('conexoes.canal.fs.passo3')}</li>
        <li>{t('conexoes.canal.fs.passo4')}</li>
      </ol>
    : canal === 'dingtalk'
    ? <ol className="small conn-passos">
        <li>{tn('conexoes.canal.dt.passo1', { console: consoleDoApp(CONSOLE_DO_APP.dingtalk) })}</li>
        <li>{t('conexoes.canal.dt.passo2')}</li>
        <li>{t('conexoes.canal.dt.passo3')}</li>
        <li>{t('conexoes.canal.dt.passo4')}</li>
      </ol>
    : canal === 'telegram'
    ? <ol className="small">
        <li>{tn('conexoes.canal.tg.passo1', { botfather: <a href="https://t.me/BotFather" target="_blank" rel="noreferrer noopener">@BotFather</a> })}</li>
        <li>{t('conexoes.canal.tg.passo2')}</li>
        <li>{t('conexoes.canal.tg.passo3')}</li>
      </ol>
    : <ol className="small">
        <li>{tn('conexoes.canal.dc.passo1', { portal: <a href="https://discord.com/developers/applications" target="_blank" rel="noreferrer noopener">{t('conexoes.canal.dc.portal')}</a> })}</li>
        <li>{t('conexoes.canal.dc.passo2')}</li>
        <li>{t('conexoes.canal.dc.passo3')}</li>
        <li>{t('conexoes.canal.dc.passo4')}</li>
      </ol>;
  // o cartão seguro do aplicativo: o App Secret num campo de senha, que vai direto ao cofre da equipe (nunca pela conversa)
  const formApp = (
    <form className="conn-app" onSubmit={(ev) => { ev.preventDefault(); void agir(() => api.put(`/api/canais/${canal}/bot`, { appId: appId.trim(), appSecret: token.trim(), ...(canal === 'feishu' ? { dominio } : {}) }), () => { setToken(''); setAppId(''); setTrocar(false); }); }}>
      {canal === 'feishu' && <fieldset className="conn-app__dominio">
        <legend className="small">{t('conexoes.canal.app.dominio')}</legend>
        <label className="check"><input type="radio" name="dominio-feishu" checked={dominio === 'feishu'} onChange={() => setDominio('feishu')} /> {t('conexoes.canal.app.feishu')}</label>
        <label className="check"><input type="radio" name="dominio-feishu" checked={dominio === 'lark'} onChange={() => setDominio('lark')} /> {t('conexoes.canal.app.lark')}</label>
      </fieldset>}
      <div className="row row--wrap">
        <label className="field">{canal === 'dingtalk' ? t('conexoes.canal.app.idDt') : canal === 'wecom' ? t('conexoes.canal.app.idWc') : t('conexoes.canal.app.id')}<input value={appId} onChange={(ev) => setAppId(ev.target.value)} autoComplete="off" spellCheck={false} maxLength={80} placeholder={EXEMPLO_APP_ID[canal]} /></label>
        <label className="field">{canal === 'dingtalk' ? t('conexoes.canal.app.segredoDt') : canal === 'wecom' ? t('conexoes.canal.app.segredoWc') : t('conexoes.canal.app.segredo')}<input type="password" value={token} onChange={(ev) => setToken(ev.target.value)} autoComplete="off" spellCheck={false} maxLength={200} /></label>
        <button className="btn btn--sm btn--primary" disabled={busy || appId.trim().length < 8 || token.trim().length < 16}>{busy ? t('conexoes.acao.conferindo') : t('conexoes.canal.guardar')}</button>
        {trocar && <button type="button" className="btn btn--sm btn--ghost" onClick={() => { setTrocar(false); setToken(''); setAppId(''); }}>{t('conexoes.canal.cancelar')}</button>}
      </div>
      <p className="hint ai-byok__seguro"><Icon name="lock" size={12} /> {t(canal === 'wecom' ? 'conexoes.canal.wc.guardado' : 'conexoes.canal.app.guardado')}</p>
    </form>
  );
  const formBot = canal === 'weixin' ? <LoginWeChat estado={e} reload={reload} />
    : canal === 'whatsapp_cloud' ? <FormWhatsAppOficial busy={busy} trocar={trocar} cancelar={() => setTrocar(false)} guardar={(b) => void agir(() => api.put('/api/canais/whatsapp_cloud/bot', b), () => setTrocar(false))} />
    : deApp ? formApp : (
    <form className="row row--wrap" onSubmit={(ev) => { ev.preventDefault(); void agir(() => api.put(`/api/canais/${canal}/bot`, { token: token.trim() }), () => { setToken(''); setTrocar(false); }); }}>
      <label className="field">{t('conexoes.canal.codigoDoBot')}<input type="password" value={token} onChange={(ev) => setToken(ev.target.value)} autoComplete="off" spellCheck={false} maxLength={200} /></label>
      <button className="btn btn--sm btn--primary" disabled={busy || token.trim().length < 20}>{busy ? t('conexoes.acao.conferindo') : t('conexoes.canal.guardar')}</button>
      {trocar && <button type="button" className="btn btn--sm btn--ghost" onClick={() => { setTrocar(false); setToken(''); }}>{t('conexoes.canal.cancelar')}</button>}
    </form>
  );
  return (
    <article id={`conn-equipe-${canal}`} className={`card conn conn-detail ${e.ligado ? 'feature--on' : ''}`}>
      <header className="row"><BrandLogo kind={canal === 'whatsapp_cloud' ? 'whatsapp' : canal} name={nome} size={32} /><strong>{titulo}</strong>
        {e.experimental && <span className="badge badge--exp">{t('conexoes.wa.experimental')}</span>}
        {onClose && <button className="icon-btn conn-detail__x" onClick={onClose} aria-label={t('conexoes.acao.fechar')} title={t('conexoes.acao.fechar')}><Icon name="x" size={16} /></button>}</header>
      {!deApp && <BotOficial canal={canal as CanalDeBot} />}
      {/* o bot próprio (privacidade máxima): para quem prefere, atrás do "Avançado"; o Feishu e o DingTalk só têm este caminho */}
      <EnvoltorioDoCanal deApp={deApp} aberto={!!e.ligado} resumo={t('conexoes.bot.avancado')}>
      <p className="muted">{canal === 'weixin' ? t('conexoes.canal.wx.intro') : canal === 'whatsapp_cloud' ? t('conexoes.canal.wac.intro') : deApp ? t('conexoes.canal.app.intro') : t('conexoes.canal.intro')}</p>
      {canal === 'whatsapp_cloud' && e.rele === 'indisponivel' && <p className="warn">{t('conexoes.canal.wac.releFora')}</p>}
      {!e.disponivel ? <p className="hint">{e.motivo === 'versao' ? t('conexoes.canal.indisponivel.versao') : t('conexoes.canal.indisponivel.motor')}</p> : <>
        {e.ligado ? <>
          <p>{tn('conexoes.canal.ligadoComo', { nome: <b>{e.ligado.nome || t('conexoes.canal.contaSemNome')}</b>, data: fmtData(e.ligado.desde) })}</p>
          {conexao && <p className="small" role="status">{conexao}</p>}
          {e.codigoRecusado && <p className="warn">{t(deApp ? 'conexoes.canal.app.codigoRecusado' : 'conexoes.canal.codigoRecusado', { canal: nome })}</p>}
          <label className="check"><input type="checkbox" checked={e.ligado.avisos} disabled={busy} onChange={(ev) => void agir(() => api.patch(`/api/canais/${canal}`, { avisos: ev.target.checked }))} /> {t('conexoes.canal.avisar')}</label>
          {pronto && <p className="ok" role="status">{t(deApp ? 'conexoes.canal.app.pronto' : 'conexoes.canal.pronto')}</p>}
          {canal === 'whatsapp_cloud' && e.webhook && <WebhookWhatsApp w={e.webhook} />}
        </> : !e.bot || trocar ? <>
          {passos}
          {formBot}
        </> : <>
          {conexao && <p className="small" role="status">{conexao}</p>}
          {e.codigoRecusado && <p className="warn">{t(deApp ? 'conexoes.canal.app.codigoRecusado' : 'conexoes.canal.codigoRecusado', { canal: nome })}</p>}
          {canal === 'whatsapp_cloud' && e.webhook && <WebhookWhatsApp w={e.webhook} aberto />}
          {(canal === 'feishu' || canal === 'dingtalk') && <ol className="small conn-passos" start={3}>{canal === 'feishu' ? <><li>{t('conexoes.canal.fs.passo3')}</li><li>{t('conexoes.canal.fs.passo4')}</li></> : <li>{t('conexoes.canal.dt.passo4')}</li>}</ol>}
          <p>{t(canal === 'weixin' ? 'conexoes.canal.wx.parear' : canal === 'wecom' ? 'conexoes.canal.wc.parear' : canal === 'whatsapp_cloud' ? 'conexoes.canal.wac.parear' : deApp ? 'conexoes.canal.app.parear.passo' : 'conexoes.canal.parear.passo')}</p>
          <form className="row row--wrap" onSubmit={(ev) => { ev.preventDefault(); void agir(() => api.post(`/api/canais/${canal}/parear`, { codigo, password: senha }), () => { setCodigo(''); setSenha(''); setPronto(true); }); }}>
            <label className="field">{t(deApp ? 'conexoes.canal.app.parear.codigo' : 'conexoes.canal.parear.codigo')}<input value={codigo} onChange={(ev) => setCodigo(ev.target.value)} placeholder="ABCD2345" autoComplete="off" spellCheck={false} maxLength={20} /></label>
            <input type="password" autoComplete="current-password" placeholder={t('conexoes.canal.suaSenha')} aria-label={t('conexoes.canal.suaSenha')} value={senha} onChange={(ev) => setSenha(ev.target.value)} />
            <button className="btn btn--sm btn--primary" disabled={busy || !senha || codigo.replace(/[\s-]/g, '').length < 8}>{busy ? t('conexoes.acao.conferindo') : t('conexoes.canal.parear.ligar')}</button>
          </form>
          <p className="hint">{t('conexoes.canal.parear.quemEscreve')}</p>
        </>}
        {err != null && <ErroCartao titulo={t('conexoes.erro.acao')} erro={err} />}
        {(e.bot || e.ligado) && !trocar && <div className="row row--wrap">
          {!e.ligado && <button className="btn btn--sm btn--ghost" onClick={() => setTrocar(true)}>{t(canal === 'weixin' ? 'conexoes.canal.wx.outraConta' : deApp ? 'conexoes.canal.app.trocar' : 'conexoes.canal.trocarBot')}</button>}
          {desligar
            ? <div className="confirm">{t(canal === 'weixin' ? 'conexoes.canal.wx.desligarPergunta' : deApp ? 'conexoes.canal.app.desligarPergunta' : 'conexoes.canal.desligarPergunta')}
                <button className="btn btn--sm btn--primary" disabled={busy} onClick={() => void agir(() => api.del(`/api/canais/${canal}`), () => { setDesligar(false); setPronto(false); })}>{t('conexoes.canal.desligar')}</button>
                <button className="btn btn--sm btn--ghost" onClick={() => setDesligar(false)}>{t('conexoes.canal.cancelar')}</button></div>
            : <button className="btn btn--sm btn--ghost" onClick={() => setDesligar(true)}>{t('conexoes.canal.desligar')}</button>}
        </div>}
      </>}
      </EnvoltorioDoCanal>
      {/* as letras miúdas: onde o código fica, o que acontece com o Ergon fechado, e a diferença para as conexões de conta */}
      <details className="conn-secao conn-secao--detalhes"><summary>{t('conexoes.detalhes')}</summary>
        <ul className="small conn-detalhes">
          <li>{canal === 'weixin' ? t('conexoes.canal.wx.guardado') : canal === 'wecom' ? t('conexoes.canal.wc.guardado') : deApp ? t('conexoes.canal.app.guardado') : t('conexoes.canal.guardado')}</li>
          <li>{t(`conexoes.canal.fechado.${canal}`)} {deApp ? t('conexoes.canal.app.soDireta') : t('conexoes.canal.soDireta')}</li>
          <li>{t('conexoes.canal.secaoTexto')}</li>
        </ul>
      </details>
    </article>
  );
}

/**
 * rc.47: o cartão seguro do WhatsApp oficial (Cloud API): o Phone Number ID e o WABA ID (números, à vista) e o token de
 * acesso e o App Secret (campos de senha), que vão direto ao cofre da equipe e não voltam a esta tela.
 */
const CONSOLE_DA_META = 'https://developers.facebook.com/apps/';
const PAINEL_DA_META = 'https://business.facebook.com/settings/system-users';
function FormWhatsAppOficial({ busy, trocar, cancelar, guardar }: { busy: boolean; trocar: boolean; cancelar: () => void; guardar: (b: Record<string, string>) => void }) {
  const t = useT();
  const [numero, setNumero] = useState(''); const [waba, setWaba] = useState('');
  const [acesso, setAcesso] = useState(''); const [segredo, setSegredo] = useState('');
  const ok = /^\d{8,20}$/.test(numero.trim()) && acesso.trim().length >= 40 && /^[0-9a-f]{32}$/i.test(segredo.trim()) && (!waba.trim() || /^\d{8,20}$/.test(waba.trim()));
  const link = (href: string, texto: string) => <a href={href} target="_blank" rel="noreferrer noopener">{texto}</a>;
  return (
    <form className="conn-app conn-wac" onSubmit={(ev) => { ev.preventDefault(); if (ok) guardar({ phoneNumberId: numero.trim(), accessToken: acesso.trim(), appSecret: segredo.trim(), ...(waba.trim() ? { wabaId: waba.trim() } : {}) }); }}>
      <ol className="small conn-passos">
        <li>{tn('conexoes.canal.wac.passo1', { console: link(CONSOLE_DA_META, t('conexoes.canal.wac.console')) })}</li>
        <li>{t('conexoes.canal.wac.passo2')}</li>
        <li>{tn('conexoes.canal.wac.passo3', { painel: link(PAINEL_DA_META, t('conexoes.canal.wac.painel')) })}</li>
        <li>{t('conexoes.canal.wac.passo4')}</li>
      </ol>
      <div className="conn-wac__campos">
        <label className="field">{t('conexoes.canal.wac.numero')}<input value={numero} onChange={(ev) => setNumero(ev.target.value)} inputMode="numeric" autoComplete="off" spellCheck={false} maxLength={20} placeholder="109876543210987" /></label>
        <label className="field">{t('conexoes.canal.wac.waba')}<input value={waba} onChange={(ev) => setWaba(ev.target.value)} inputMode="numeric" autoComplete="off" spellCheck={false} maxLength={20} placeholder={t('conexoes.canal.wac.opcional')} /></label>
        <label className="field">{t('conexoes.canal.wac.token')}<input type="password" value={acesso} onChange={(ev) => setAcesso(ev.target.value)} autoComplete="off" spellCheck={false} maxLength={600} /></label>
        <label className="field">{t('conexoes.canal.wac.segredo')}<input type="password" value={segredo} onChange={(ev) => setSegredo(ev.target.value)} autoComplete="off" spellCheck={false} maxLength={64} /></label>
      </div>
      <div className="row row--wrap">
        <button className="btn btn--sm btn--primary" disabled={busy || !ok}>{busy ? t('conexoes.acao.conferindo') : t('conexoes.canal.guardar')}</button>
        {trocar && <button type="button" className="btn btn--sm btn--ghost" onClick={cancelar}>{t('conexoes.canal.cancelar')}</button>}
      </div>
      <p className="hint ai-byok__seguro"><Icon name="lock" size={12} /> {t('conexoes.canal.wac.guardado')}</p>
    </form>
  );
}

/** rc.47: o que colar no painel da Meta (WhatsApp › Configuração › Webhook): o endereço do serviço de canais e o verify token. */
function WebhookWhatsApp({ w, aberto }: { w: NonNullable<EstadoCanal['webhook']>; aberto?: boolean }) {
  const t = useT();
  const [copiado, setCopiado] = useState<string | null>(null);
  const copiar = (k: string, v: string) => { void navigator.clipboard?.writeText(v).then(() => { setCopiado(k); setTimeout(() => setCopiado(null), 1500); }).catch(() => undefined); };
  const linha = (k: string, rotulo: string, v: string) => (
    <div className="conn-wac__linha"><span className="small muted">{rotulo}</span><code className="conn-wac__valor">{v}</code>
      <button type="button" className="btn btn--sm btn--ghost" onClick={() => copiar(k, v)}>{copiado === k ? t('conexoes.canal.wac.copiado') : t('conexoes.canal.wac.copiar')}</button></div>
  );
  return (
    <details className="conn-secao conn-wac__webhook" open={aberto}>
      <summary>{t('conexoes.canal.wac.webhookTitulo')}</summary>
      <p className="small">{t('conexoes.canal.wac.webhookPasso')}</p>
      {linha('url', t('conexoes.canal.wac.url'), w.url)}
      {w.verifyToken && linha('vt', t('conexoes.canal.wac.verify'), w.verifyToken)}
      <p className="small muted">{t('conexoes.canal.wac.campo')}</p>
      <p className="small" role="status">{w.ultimaEm ? t('conexoes.canal.wac.ultima', { data: fmtDataHora(w.ultimaEm) }) : t('conexoes.canal.wac.nenhuma')}</p>
    </details>
  );
}

/**
 * rc.46: o WeChat pessoal (experimental). Desligado até a pessoa marcar que entendeu o risco (uma linha) e pedir o QR;
 * o QR aparece aqui (o servidor desenha a imagem a partir do endereço que a Tencent dá) e se renova sozinho enquanto ela
 * escaneia. Confirmado no celular, a tela segue para o código de pareamento, como nos outros canais.
 */
interface LoginQr { estado: 'parado' | 'aguardando' | 'escaneado' | 'confirmado' | 'expirado' | 'erro'; qr: string | null; expiraEm: number; erro: string | null }
function LoginWeChat({ estado, reload }: { estado: EstadoCanal; reload: () => void }) {
  const t = useT();
  const [aceite, setAceite] = useState(false);
  const [login, setLogin] = useState<LoginQr | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const vivo = login?.estado === 'aguardando' || login?.estado === 'escaneado';
  useEffect(() => {
    if (!vivo) return;
    const id = setInterval(() => {
      void api.get<LoginQr>('/api/canais/weixin/qr').then((r) => { setLogin(r); if (r.estado === 'confirmado') reload(); }).catch(() => undefined);
    }, 2000);
    return () => clearInterval(id);
  }, [vivo, reload]);
  const pedir = async () => {
    setErr(null); setBusy(true);
    try { setLogin(await api.post<LoginQr>('/api/canais/weixin/qr', { consentimento: { aceito: aceite, versao: estado.riscoVersao ?? 1 } })); } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  const cancelar = async () => { try { setLogin(await api.del<LoginQr>('/api/canais/weixin/qr')); } catch { setLogin(null); } };
  if (vivo && login?.qr) return (
    <div className="qr conn-qr">
      <p className="warn conn-wx__risco"><Icon name="alert" size={14} /> {t('conexoes.canal.wx.risco')}</p>
      <img src={login.qr} alt={t('conexoes.canal.wx.qrAlt')} width={240} height={240} />
      <div>
        <ol className="small">
          <li>{t('conexoes.canal.wx.passo1')}</li>
          <li>{t('conexoes.canal.wx.passo2')}</li>
        </ol>
        <p className={`small conn-qr__estado ${login.estado === 'escaneado' ? 'ok' : ''}`} role="status">{login.estado === 'escaneado' ? t('conexoes.canal.wx.escaneado') : t('conexoes.canal.wx.aguardando')}</p>
      </div>
      <button className="btn btn--sm btn--ghost" onClick={() => void cancelar()}>{t('conexoes.acao.cancelar')}</button>
    </div>
  );
  return (
    <div className="conn-wx">
      <p className="warn conn-wx__risco"><Icon name="alert" size={14} /> {t('conexoes.canal.wx.risco')}</p>
      <label className="check"><input type="checkbox" checked={aceite} onChange={(ev) => setAceite(ev.target.checked)} /> {t('conexoes.canal.wx.aceito')}</label>
      <div className="row row--wrap">
        <button className="btn btn--sm btn--primary" disabled={!aceite || busy} onClick={() => void pedir()}>{busy ? t('conexoes.canal.wx.preparando') : login?.estado === 'expirado' ? t('conexoes.canal.wx.outroQr') : t('conexoes.canal.wx.mostrarQr')}</button>
      </div>
      {login?.estado === 'expirado' && <p className="small" role="status">{t('conexoes.canal.wx.expirado')}</p>}
      {login?.estado === 'erro' && <ErroCartao titulo={t('conexoes.erro.conectar')} erro={t('conexoes.canal.wx.semQr')} />}
      {err != null && <ErroCartao titulo={t('conexoes.erro.conectar')} erro={err} />}
    </div>
  );
}

/** O caminho do bot próprio fica atrás do "Avançado" (o bot oficial vem antes); no Feishu e no DingTalk é o único, à vista. */
function EnvoltorioDoCanal({ deApp, aberto, resumo, children }: { deApp: boolean; aberto: boolean; resumo: string; children: ReactNode }) {
  if (deApp) return <section className="conn-secao conn-secao--app">{children}</section>;
  return <details className="conn-secao conn-secao--avancado" open={aberto || undefined}><summary>{resumo}</summary>{children}</details>;
}

/** GET /api/canais-oficiais/:canal: o bot oficial do Ergon no Telegram ou no Discord (pelo relé, sem criar bot). */
/**
 * O bot oficial: um clique ("Abrir no Telegram" / "Adicionar ao Discord") abre a plataforma com um link de uso único
 * (10 min) e a conta fica ligada a quem está aqui, sem código. Várias contas por pessoa; cada uma com Desligar. Antes de o
 * serviço ter a plataforma ligada, "ainda não disponível".
 */
export function BotOficial({ canal }: { canal: CanalDeBot }) {
  const t = useT();
  const st = useResource<EstadoBotOficial>(`/api/canais-oficiais/${canal}`, ['teams.changed']);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [aberto, setAberto] = useState(false);
  const e = st.data;
  if (!e) return null;
  const ligadas = contasLigadas(e);
  const abrir = async () => {
    setErr(null); setBusy(true);
    // a aba abre já no clique (bloqueador de pop-up), e o endereço chega depois
    const w = window.open('about:blank', '_blank');
    try {
      const r = await api.post<{ url: string }>(`/api/canais-oficiais/${canal}/start`, {});
      if (w) { w.opener = null; w.location.href = r.url; } else window.location.assign(r.url);
      setAberto(true);
    } catch (x) { w?.close(); setErr(x); } finally { setBusy(false); }
  };
  const desligar = async (id: string) => {
    setErr(null); setBusy(true);
    try { await api.del(`/api/canais-oficiais/${canal}/accounts/${id}`); st.reload(); } catch (x) { setErr(x); } finally { setBusy(false); }
  };
  return (
    <section className="conn-secao conn-bot-oficial" data-estado={telaDoBot(e)}>
      <p className="muted">{canal === 'telegram' ? t('conexoes.bot.intro.telegram') : t('conexoes.bot.intro.discord')}</p>
      {!mostraBotao(e)
        ? <p className="hint" role="status">{t('conexoes.bot.indisponivel')}</p>
        : peloCodigo(e)
          ? <DiscordPeloCodigo e={e} reload={st.reload} />
          : <div className="row row--wrap">
            <button className="btn btn--primary" disabled={busy} onClick={() => void abrir()}>{canal === 'telegram' ? t('conexoes.bot.abrirTelegram') : t('conexoes.bot.adicionarDiscord')}</button>
            {aberto && !ligadas.length && <span className="small muted" role="status">{canal === 'telegram' ? t('conexoes.bot.esperando.telegram') : t('conexoes.bot.esperando.discord')}</span>}
          </div>}
      {ligadas.length > 0 && <ul className="conn-contas">
        {ligadas.map((a) => <li key={a.id} className="row row--wrap">
          <Estado e={a.status === 'active' ? 'conectado' : 'pausado'} /> {/* i18n-ok: código do dicionário de estados */}
          <strong>{a.name || t('conexoes.canal.contaSemNome')}</strong>
          <span className="small muted">{t('conexoes.bot.desde', { quando: fmtDataHora(a.linkedAt) })}</span>
          <button className="btn btn--sm btn--ghost" disabled={busy} onClick={() => void desligar(a.id)}>{t('conexoes.canal.desligar')}</button>
        </li>)}
      </ul>}
      {err != null && <ErroCartao titulo={t('conexoes.erro.acao')} erro={err} />}
    </section>
  );
}

/**
 * O bot do Ergon no Discord pelo código (o caminho do bot no ar, quando o serviço não faz o "Adicionar ao Discord" com
 * state): adicionar o app à conta, mandar "oi" ao bot, digitar aqui o código que ele responde, conferir e ligar com a
 * senha. Uma conta do Discord não tem organização para conferir: ligar pede a escolha consciente.
 */
function DiscordPeloCodigo({ e, reload }: { e: EstadoBotOficial; reload: () => void }) {
  const t = useT();
  const [codigo, setCodigo] = useState('');
  const [previa, setPrevia] = useState<PreviaTeams | null>(null);
  const [senha, setSenha] = useState('');
  const [ciente, setCiente] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [pronto, setPronto] = useState<string | null>(null);
  const pedir = async () => {
    setErr(null); setBusy(true); setPronto(null);
    try { setPrevia(await api.post<PreviaTeams>('/api/teams-app/claim', { code: codigo, canal: 'discord' })); setCiente(false); }
    catch (x) { setErr(x); } finally { setBusy(false); }
  };
  const ligar = async () => {
    if (!previa) return;
    setErr(null); setBusy(true);
    try {
      await api.post('/api/teams-app/confirm', { claimId: previa.claimId, password: senha, ciente });
      setPronto(t('conexoes.discordBot.pronto', { nome: previa.teamsName }));
      setPrevia(null); setSenha(''); setCodigo(''); setCiente(false); reload();
    } catch (x) { setErr(x instanceof ApiError && x.code === 'invalid_login' ? t('conexoes.teams.senhaIncorreta') : x); } finally { setBusy(false); }
  };
  return (
    <div className="conn-discord-codigo">
      {pronto && <p className="ok" role="status">{pronto}</p>}
      {previa ? (
        <form className="confirm" onSubmit={(ev) => { ev.preventDefault(); void ligar(); }}>
          <p><b>{t('conexoes.discordBot.previa', { nome: previa.teamsName })}</b></p>
          <p className="hint">{t('conexoes.discordBot.nomeEscolhido')} {t('conexoes.discordBot.soOSeuCodigo')}</p>
          <p className="warn" role="alert">{t('conexoes.discordBot.previaAviso')}</p>
          <label className="check"><input type="checkbox" checked={ciente} disabled={busy} onChange={(ev) => setCiente(ev.target.checked)} /> {t('conexoes.discordBot.escolhaConsciente')}</label>
          <div className="row row--wrap">
            <input type="password" autoComplete="current-password" required placeholder={t('conexoes.teams.suaSenha')} aria-label={t('conexoes.teams.suaSenha')} value={senha} onChange={(ev) => setSenha(ev.target.value)} />
            <button className="btn btn--sm btn--primary" disabled={busy || !senha || !ciente}>{busy ? t('conexoes.acao.conferindo') : t('conexoes.teams.ligar')}</button>
            <button type="button" className="btn btn--sm btn--ghost" disabled={busy} onClick={() => { const c = previa; setPrevia(null); setSenha(''); setCiente(false); void api.post('/api/teams-app/cancel', { claimId: c.claimId }).catch(() => undefined); }}>{t('conexoes.acao.cancelar')}</button>
          </div>
        </form>
      ) : (
        <form onSubmit={(ev) => { ev.preventDefault(); void pedir(); }}>
          {e.installUrl && <p><a className="btn btn--primary" href={e.installUrl} target="_blank" rel="noreferrer noopener">{t('conexoes.discordBot.adicionar')}</a></p>}
          <ol className="small conn-passos">
            <li>{t('conexoes.discordBot.passo1')}</li>
            <li>{tn('conexoes.discordBot.passo2', { bot: <b>{e.botName || 'Ergon'}</b> })}</li>
            <li>{t('conexoes.discordBot.passo3')}</li>
          </ol>
          <div className="row row--wrap">
            <label className="field">{t('conexoes.teams.codigo')}<input value={codigo} onChange={(ev) => setCodigo(ev.target.value)} placeholder={t('conexoes.teams.codigoExemplo')} autoComplete="off" spellCheck={false} maxLength={20} /></label>
            <button className="btn btn--sm btn--primary" disabled={busy || codigo.replace(/[\s-]/g, '').length < 8}>{busy ? t('conexoes.acao.conferindo') : t('conexoes.teams.confirmar')}</button>
          </div>
          <p className="hint">{t('conexoes.discordBot.soDireta')}</p>
        </form>
      )}
      {err != null && <ErroCartao titulo={t('conexoes.erro.conectar')} erro={err} />}
    </div>
  );
}

/** GET /api/teams-app: conversar com a equipe pelo Teams (o app público, ligado por código). */
interface TeamsVinculo { id: string; teamsName: string | null; linkedAt: string; notices: boolean; status: 'active' | 'paused' | 'revoked'; revokedBy?: string }
interface EstadoTeams {
  available: boolean; reason?: string; connection: 'connected' | 'connecting' | 'offline'; enabled: boolean; bindings: TeamsVinculo[];
  teamsAppUrl?: string; problem?: string; relay?: { fromEnv: boolean; url: string | null };
}
interface PreviaTeams { claimId: string; teamsName: string; conta?: ContaDoTeams; organizacao?: string | null }
/** Por que a conta do Teams caiu: o código que vem do servidor → a chave do texto. */
const DESLIGADA_POR: Record<string, `conexoes.teams.desligadaPor.${'teams' | 'uninstall' | 'blocked' | 'relay'}`> = {
  teams: 'conexoes.teams.desligadaPor.teams', uninstall: 'conexoes.teams.desligadaPor.uninstall', blocked: 'conexoes.teams.desligadaPor.blocked', relay: 'conexoes.teams.desligadaPor.relay',
};
const dataCurta = (iso: string) => fmtData(iso, { day: '2-digit', month: '2-digit', year: 'numeric' });

/**
 * Conexões › Teams › "Conversar com a equipe pelo Teams": a pessoa fala com o app no Teams, o app mostra um código, ela
 * digita aqui, vê de quem é a conta e confirma com a senha. Daí em diante, o que ela escreve lá vai para a equipe e a
 * resposta volta lá; o que precisa dela também avisa lá (ligado por padrão).
 */
function TeamsConversa({ onClose }: { onClose?: () => void }) {
  const t = useT();
  const st = useResource<EstadoTeams>('/api/teams-app', ['teams.changed']);
  const [codigo, setCodigo] = useState('');
  const [previa, setPrevia] = useState<PreviaTeams | null>(null);
  const [senha, setSenha] = useState('');
  const [ciente, setCiente] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const [pronto, setPronto] = useState<string | null>(null);
  const [desligar, setDesligar] = useState<string | null>(null);
  // o serviço ainda prepara esta instalação (acabou de se registrar): a tela tenta de novo sozinha, sem erro
  const [preparando, setPreparando] = useState<number>(0);
  const d = st.data;
  const agir = async (fn: () => Promise<unknown>) => {
    setErr(null); setBusy(true);
    try { await fn(); st.reload(); } catch (x) { setErr(x instanceof ApiError && x.code === 'invalid_login' ? t('conexoes.teams.senhaIncorreta') : x); } finally { setBusy(false); }
  };
  const pedirPrevia = async (tentativa = 0): Promise<void> => {
    setErr(null); setBusy(true); setPronto(null);
    try {
      setPrevia(await api.post<PreviaTeams>('/api/teams-app/claim', { code: codigo })); setCiente(false); setPreparando(0);
    } catch (x) {
      // até uns 3 minutos esperando o serviço ficar pronto; depois, o aviso normal
      if (x instanceof ApiError && x.code === 'not_ready' && tentativa < 18) { setPreparando(tentativa + 1); setTimeout(() => void pedirPrevia(tentativa + 1), 10_000); return; }
      setPreparando(0); setErr(x);
    } finally { setBusy(false); }
  };
  // enquanto a resposta não chega (quase nunca: vem na pré-carga), a seção só guarda o lugar
  if (!d) return null;
  const ligados = d.bindings.filter((b) => b.status !== 'revoked');
  const caidos = d.bindings.filter((b) => b.status === 'revoked');
  const problema = problemaDoTeams(d.problem);
  const linha = linhaDoEstado(d.connection, d.problem);
  return (
    <article id="conn-equipe-teams" className={`card conn conn-detail ${ligados.length ? 'feature--on' : ''}`}>
      <header className="row"><BrandLogo kind="teams" name="Teams" size={32} /><strong>{t('conexoes.teams.titulo')}</strong>
        {d.available ? (d.connection === 'connected' ? <Estado e="conectado" /> : <span className="badge badge--warn">{t('conexoes.estado.semConexao')}</span>) : <span className="badge">{t('conexoes.estado.indisponivel')}</span>}
        {onClose && <button className="icon-btn conn-detail__x" onClick={onClose} aria-label={t('conexoes.acao.fechar')} title={t('conexoes.acao.fechar')}><Icon name="x" size={16} /></button>}</header>
      <p className="muted">{t('conexoes.teams.intro')}</p>
      {/* serviço do Teams ainda sem resposta (ou sem endereço): só o selo neutro, sem aviso */}
      {d.available && <>
        {problema && <p className="warn">{problema}</p>}
        {linha && <p className="small">{linha}</p>}
        {(ligados.length > 0 || caidos.length > 0) && (
          <label className="check"><input type="checkbox" checked={d.enabled} disabled={busy} onChange={(e) => void agir(() => api.post('/api/teams-app/enabled', { enabled: e.target.checked }))} /> {t('conexoes.teams.conversarPeloTeams')}</label>
        )}
        {ligados.length > 0 && (
          <ul className="conn-teams-lista">
            {ligados.map((b) => (
              <li key={b.id}>
                <div>{tn('conexoes.teams.ligadoEm', { nome: <b>{b.teamsName ?? t('conexoes.teams.contaDoTeams')}</b>, data: dataCurta(b.linkedAt) })}{b.status === 'paused' ? <span className="muted small"> {t('conexoes.teams.conversaDesligada')}</span> : null}</div>
                <label className="check"><input type="checkbox" checked={b.notices} disabled={busy} onChange={(e) => void agir(() => api.patch(`/api/teams-app/bindings/${b.id}`, { notices: e.target.checked }))} /> {t('conexoes.teams.avisar')}</label>
                {desligar === b.id
                  ? <div className="confirm">{t('conexoes.teams.desligarPergunta')}
                      <button className="btn btn--sm btn--primary" disabled={busy} onClick={() => void agir(async () => { await api.del(`/api/teams-app/bindings/${b.id}`); setDesligar(null); })}>{t('conexoes.teams.desligar')}</button>
                      <button className="btn btn--sm btn--ghost" onClick={() => setDesligar(null)}>{t('conexoes.acao.cancelar')}</button></div>
                  : <button className="btn btn--sm btn--ghost" onClick={() => setDesligar(b.id)}>{t('conexoes.teams.desligar')}</button>}
              </li>
            ))}
          </ul>
        )}
        {caidos.map((b) => (
          <p key={b.id} className="warn">{t('conexoes.teams.caida', { nome: b.teamsName ?? t('conexoes.teams.contaDoTeams'), motivo: DESLIGADA_POR[b.revokedBy ?? ''] ? t(DESLIGADA_POR[b.revokedBy ?? '']) : t('conexoes.teams.desligada') })}{' '}
            <button className="link link--inline" disabled={busy} onClick={() => void agir(() => api.del(`/api/teams-app/bindings/${b.id}`))}>{t('conexoes.teams.tirarDaLista')}</button></p>
        ))}
        {pronto && <p className="ok" role="status">{pronto}</p>}
        {previa ? (() => {
          // o nome não prova nada (é a própria conta do Teams que escolhe): a prévia diz de quem a conta é, conferida com a
          // conta Microsoft ligada a este Ergon, e o que não é a dela pede a escolha consciente antes do Ligar
          const pv = previaDaConta(previa.conta, previa.teamsName, previa.organizacao);
          return (
            <form className="confirm" onSubmit={(e) => {
              e.preventDefault();
              void agir(async () => {
                await api.post('/api/teams-app/confirm', { claimId: previa.claimId, password: senha, ...(pv.exigeEscolha ? { ciente } : {}) });
                setPronto(t('conexoes.teams.pronto', { nome: previa.teamsName }));
                setPrevia(null); setSenha(''); setCodigo(''); setCiente(false);
              });
            }}>
              <p><b>{pv.pergunta}</b></p>
              <p className="hint">{nomeEscolhido()} {soOSeuCodigo()}</p>
              {pv.aviso && <p className={pv.forte ? 'error' : 'warn'} role="alert">{pv.aviso}</p>}
              {pv.exigeEscolha && <label className="check"><input type="checkbox" checked={ciente} disabled={busy} onChange={(e) => setCiente(e.target.checked)} /> {escolhaConsciente()}</label>}
              <p className="hint">{t('conexoes.teams.quemEscreve')}</p>
              <div className="row row--wrap">
                <input type="password" autoComplete="current-password" required placeholder={t('conexoes.teams.suaSenha')} aria-label={t('conexoes.teams.suaSenha')} value={senha} onChange={(e) => setSenha(e.target.value)} />
                <button className="btn btn--sm btn--primary" disabled={busy || !senha || (pv.exigeEscolha && !ciente)}>{busy ? t('conexoes.acao.conferindo') : t('conexoes.teams.ligar')}</button>
                <button type="button" className="btn btn--sm btn--ghost" disabled={busy} onClick={() => { const c = previa; setPrevia(null); setSenha(''); setCiente(false); void api.post('/api/teams-app/cancel', { claimId: c.claimId }).catch(() => undefined); }}>{t('conexoes.acao.cancelar')}</button>
              </div>
            </form>
          );
        })() : (
          <form onSubmit={(e) => { e.preventDefault(); if (!preparando) void pedirPrevia(); }}>
            <ol className="small conn-passos">
              <li>{tn('conexoes.teams.passo1', { ergon: <b>Ergon</b> })}{d.teamsAppUrl && <> <a href={d.teamsAppUrl} target="_blank" rel="noreferrer noopener">{t('conexoes.teams.abrirNoTeams')}</a></>}</li>
              <li>{t('conexoes.teams.passo2')}</li>
              <li>{t('conexoes.teams.passo3')}</li>
            </ol>
            <div className="row row--wrap">
              <label className="field">{t('conexoes.teams.codigo')}<input value={codigo} onChange={(e) => setCodigo(e.target.value)} placeholder={t('conexoes.teams.codigoExemplo')} autoComplete="off" spellCheck={false} maxLength={20} /></label>
              <button className="btn btn--sm btn--primary" disabled={busy || preparando > 0 || codigo.replace(/[\s-]/g, '').length < 8}>{busy || preparando ? t('conexoes.acao.conferindo') : t('conexoes.teams.confirmar')}</button>
            </div>
            {preparando > 0 && <p className="small" role="status">{t('conexoes.teams.preparando')}</p>}
          </form>
        )}
      </>}
      {err != null && <ErroCartao titulo={t('conexoes.erro.acao')} erro={err} />}
      <details className="conn-secao conn-secao--detalhes"><summary>{t('conexoes.detalhes')}</summary>
        <ul className="small conn-detalhes">
          {d.available && <li>{soOSeuCodigo()}</li>}
          {d.available && <li>{t('conexoes.teams.soDireta')}</li>}
          <li><b>{t('conexoes.contas.teamsTitulo')}</b> {t('conexoes.contas.teamsTexto')}</li>
        </ul>
        {d.relay && !d.relay.fromEnv && <EnderecoTeams atual={d.relay.url} reload={st.reload} />}
      </details>
    </article>
  );
}

/** Ajuste da instalação (quem administra o Ergon neste computador): o endereço do serviço do Teams. */
function EnderecoTeams({ atual, reload }: { atual: string | null; reload: () => void }) {
  const t = useT();
  const [url, setUrl] = useState(atual ?? '');
  const [err, setErr] = useState<unknown>(null);
  return (
    <details className="small">
      <summary>{t('conexoes.teams.ajusteInstalacao')}</summary>
      <form className="row row--wrap" onSubmit={async (e) => {
        e.preventDefault(); setErr(null);
        try { await api.put('/api/teams-app/relay-url', { url: url.trim() || null }); reload(); } catch (x) { setErr(x); }
      }}>
        <label className="field">{t('conexoes.teams.endereco')}<input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" autoComplete="off" spellCheck={false} /></label>
        <button className="btn btn--sm">{t('conexoes.acao.salvar')}</button>
      </form>
      {err != null && <ErroCartao titulo={t('conexoes.erro.salvar')} erro={err} />}
    </details>
  );
}
