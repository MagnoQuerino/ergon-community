import type { Agent, AgentTool, ModelCatalog, ModelEntry } from '../lib/types.ts';
import { fmtNumero, t, useT } from '../i18n/index.ts';
import { FichaLinhas, ModeloDaFicha } from './FichaAgente.tsx';

export const TOOL_BADGE: Record<AgentTool['status'], string> = {
  'disponível': 'badge--ok', 'parcial': 'badge--warn', 'desligada': 'badge--plan', 'bloqueada': 'badge--plan', 'preparado': 'badge--sim', 'planejado': 'badge--plan',
  'atualizando': 'badge--warn',
};
const TIER_LABEL = {
  grátis: 'equipe.faixa.gratis', econômico: 'equipe.faixa.economico', intermediário: 'equipe.faixa.intermediario', ponta: 'equipe.faixa.ponta',
} as const satisfies Record<NonNullable<ModelEntry['tier']>, string>;

/** Nome curto de um modelo ("anthropic/claude-sonnet-5.5" → "Claude Sonnet 5.5"), igual ao do servidor. */
export function modelName(id: string | null, catalog?: ModelCatalog | null, provider?: string | null): string {
  if (!id) return t('equipe.modelo.padraoDaConta');
  for (const p of catalog?.providers ?? []) { const m = p.models.find((x) => x.id === id); if (m) return m.label; }
  // o Ergon AI tem nome de marca: os apelidos e os ids antigos (deepseek-*, gravados antes da rc.33) nunca aparecem crus
  if (id === 'ergon-ai-sinapse') return 'Ergon AI Sinapse'; // i18n-ok: nome de produto
  if (/^ergon-ai(\/|$)/.test(id) || (!!provider && /^(custom:)?ergon-ai$/.test(provider))) return 'Ergon AI'; // i18n-ok: nome de produto
  const base = id.split(':')[0];
  return (base.includes('/') ? base.split('/').slice(1).join('/') : base).split(/[-_]/).filter(Boolean)
    .map((w) => (/^gpt$/i.test(w) ? 'GPT' : w[0].toUpperCase() + w.slice(1))).join(' ');
}

/** O que o perfil mostra: só existe no perfil completo (GET /api/agents/:id), não nas linhas leves das listas. */
export type ProfileFields = Pick<Agent, 'bio' | 'skills' | 'tools' | 'model' | 'model_hint'>;

/**
 * Perfil do agente na conversa (rc.51, padronização, ponto 8): a mesma ficha de todo lugar (components/FichaAgente.tsx),
 * com o que a conversa já tem — história, modelo, ferramentas em chips com os ícones do catálogo e métodos.
 */
export function AgentProfile({ agent, compact }: { agent: ProfileFields; compact?: boolean }) {
  if (!agent.bio && !agent.skills.length && !agent.tools.length) return null;
  return (
    <div className={`profile ${compact ? 'profile--compact' : ''}`}>
      <FichaLinhas d={{ bio: agent.bio, modelo: <ModeloDaFicha model={agent.model} hint={compact ? null : agent.model_hint} />, ferramentas: agent.tools, metodos: agent.skills }} />
    </div>
  );
}

/** Seletor de modelo: "padrão da conta" + modelos das contas conectadas, com faixa e preço publicado. */
export function ModelSelect({ catalog, value, provider, onChange, allowDefault = true, id, defaultLabel }: {
  catalog: ModelCatalog | null; value: string | null; provider: string | null; allowDefault?: boolean; id?: string;
  /** o texto da opção "sem escolha" (nos modelos por tarefa: "Usar o principal"); sem ele, "Padrão da conta" */
  defaultLabel?: string;
  onChange: (model: string | null, provider: string | null) => void;
}) {
  const t = useT();
  const key = value ? `${provider ?? ''}::${value}` : '';
  const dinheiro = (v: number) => fmtNumero(v, { minimumFractionDigits: 2 });
  const tier = (x: ModelEntry['tier']) => (x && TIER_LABEL[x] ? t(TIER_LABEL[x]) : x);
  const price = (m: ModelEntry) =>
    // i18n-ok: 'grátis' é o código da faixa que o servidor manda, não texto de tela
    m.tier === 'grátis' ? t('equipe.faixa.gratis') : m.input !== null ? t('equipe.modelo.preco', { entrada: dinheiro(m.input), saida: m.output !== null ? dinheiro(m.output) : '?' }) : '';
  return (
    <select id={id} value={key} onChange={(e) => { const v = e.target.value; if (!v) onChange(null, null); else { const [p, ...rest] = v.split('::'); onChange(rest.join('::'), p); } }}>
      {allowDefault && <option value="">{defaultLabel ?? (catalog?.default.model ? t('equipe.modelo.padraoDaContaCom', { modelo: catalog.default.label }) : t('equipe.modelo.padraoDaContaOpcao'))}</option>}
      {catalog?.providers.map((p) => (
        <optgroup key={p.id} label={p.billing === 'subscription' ? t('equipe.modelo.assinatura', { nome: p.name }) : p.name}>
          {p.models.map((m) => (
            // i18n-ok: 'grátis' é o código da faixa que o servidor manda (o preço já diz "grátis" uma vez), não texto de tela
            <option key={m.id} value={`${p.id}::${m.id}`}>{m.label}{m.description ? ` — ${m.description}` : ''}{m.vendor ? ` · ${m.vendor}` : ''}{m.tier && m.tier !== 'grátis' ? ` · ${tier(m.tier)}` : ''}{price(m) ? ` · ${price(m)}` : ''}</option>
          ))}
        </optgroup>
      ))}
      {value && !catalog?.providers.some((p) => p.models.some((m) => m.id === value)) && <option value={key}>{t('equipe.modelo.naoConectada', { modelo: modelName(value, null, provider) })}</option>}
    </select>
  );
}
