/**
 * O dicionário de estados (lib/estados.ts, rc.51 peça 2) nas Configurações e na conta: Saúde, Atualizações, contas de
 * IA, Segurança e Pessoas. Cada código das telas vira uma das onze palavras; "Esperando você" só onde a pessoa tem o que
 * fazer ali mesmo. Funções puras (testes em estados-ajustes.test.ts).
 */
import type { Estado } from './estados.ts';

/** A escala da Saúde (server/src/services/health.ts). */
export type NivelDeSaude = 'operacional' | 'limitado' | 'atencao' | 'indisponivel';

/** As partes da Saúde que têm o que fazer na própria tela (backup, liberar espaço, a cópia antiga, os cofres) ou em Conexões (contas). */
const COM_ACAO = new Set(['backup', 'disco', 'dados-antigos', 'cofres', 'contas', 'cofre']); // i18n-ok: ids das partes

/**
 * Uma parte da Saúde: operacional é "Feito" (substitui o "ok"); fora do ar é "Falhou"; limitado ou em atenção com o que
 * fazer é "Esperando você"; em atenção sem ação ali é "Falhou"; a equipe limitada (atualizando, sem IA) fica "Pausado";
 * o resto limitado (algumas execuções ou rotinas falharam) é "Falhou".
 */
export function estadoDaParte(id: string, nivel: NivelDeSaude): Estado {
  if (nivel === 'operacional') return 'feito'; // i18n-ok: códigos do dicionário de estados
  if (nivel === 'indisponivel') return 'falhou'; // i18n-ok: código
  if (COM_ACAO.has(id)) return 'voce';
  if (id === 'motor' && nivel === 'limitado') return 'pausado'; // i18n-ok: código
  return 'falhou'; // i18n-ok: código
}

/** O selo do cabeçalho da Saúde: o pior das partes (falhou > esperando você > pausado > feito). */
export function estadoDaSaude(partes: ReadonlyArray<{ id: string; estado: NivelDeSaude }>): Estado {
  const estados = partes.map((p) => estadoDaParte(p.id, p.estado));
  for (const e of ['falhou', 'voce', 'pausado'] as const) if (estados.includes(e)) return e; // i18n-ok: códigos
  return 'feito'; // i18n-ok: código
}

/**
 * Atualizações: versão nova é "Esperando você" (só anda com você); conferida e sem nada novo é "Feito"; conferindo é
 * "Em andamento"; sem consulta (desligada na instalação) é "Desligado"; nunca conferida, sem selo.
 */
export function estadoDaAtualizacao(v: { updateAvailable: boolean; latest: unknown; configured?: boolean }, conferindo = false): Estado | null {
  if (conferindo) return 'andamento';
  if (v.updateAvailable && v.latest) return 'voce';
  if (v.latest) return 'feito'; // i18n-ok: código
  if (v.configured === false) return 'desligado';
  return null;
}

/** Conta de IA: conectada ou desligada (o detalhe do porquê fica ao lado, em texto). */
export const estadoDaConta = (conectada: boolean): Estado => (conectada ? 'conectado' : 'desligado');

/** A reserva pela senha do Ergon World (Segurança): em uso, a refazer (a senha mudou lá) ou não usada. */
export function estadoDaReservaWorld(w: { stale?: boolean } | null | undefined): Estado {
  if (!w) return 'desligado';
  return w.stale ? 'voce' : 'conectado';
}

/** Uma pessoa (Pessoas): quem nunca entrou está "Na fila"; quem já entrou não ganha selo (o normal). */
export const estadoDaPessoa = (p: { lastSeen: string | null }): Estado | null => (p.lastSeen ? null : 'fila');
