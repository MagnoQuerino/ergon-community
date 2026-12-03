/**
 * O aviso do sistema na conversa, na tela (rc.51, padronização, ponto 1): o código e os valores que o servidor grava
 * (shared/avisos-conversa.ts) viram uma linha de evento — o tipo (ícone e cor), uma frase do dicionário
 * (`conversas.aviso.<codigo>`) e o que abre no clique (a lista, o porquê, o trecho). Mensagem de antes, sem código: o
 * texto de sempre (ChatPanel, systemKind).
 */
import { AVISOS, lerAviso, type Aviso, type CodigoAviso, type DefAviso } from '../../../shared/avisos-conversa.ts';
import type { TipoCartao } from '../../../shared/cartao-modelo.ts';

export { lerAviso, type Aviso, type CodigoAviso };

/** O tradutor (t de i18n/index.ts), aqui com a chave montada na hora. */
type Tradutor = (chave: string, valores?: Record<string, string | number>) => string;

export interface LinhaDoAviso {
  tipo: TipoCartao; frase: string;
  /** o que abre no clique, linha a linha (vazio: a linha não abre) */
  corpo: string[];
  /** um problema: o ícone de falha, no vermelho */
  falhou: boolean;
  /** a ação da linha: abrir Conexões (a conta ligada) ou tentar de novo (a resposta que não veio) */
  acao: 'conexoes' | 'tentar' | null;
}

const texto = (v: string | number | undefined): string => (v === undefined ? '' : String(v)).trim();
const linhas = (v: string | number | undefined): string[] => texto(v).split('\n').map((l) => l.trim()).filter(Boolean);

/** A chave da frase: alguns avisos têm a forma sem o nome (quem administra, a conta sem nome, a equipe inteira). */
function chaveDaFrase(a: Aviso): string {
  const v = a.v;
  if (a.c === 'pedidoPassado' && !texto(v.para)) return 'pedidoPassadoEquipe';
  if (a.c === 'pedidoAprovadoNoApp' && !texto(v.quem)) return 'pedidoAprovadoNoAppAdmin';
  if ((a.c === 'primeiraMensagem' || a.c === 'primeiraMensagemEquipe') && !texto(v.nome)) return `${a.c}SemNome`;
  return a.c;
}

/** Os valores que vão na frase (o plural pelo `n`; o resto como veio). */
function valoresDaFrase(a: Aviso): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [k, x] of Object.entries(a.v)) out[k] = k === 'n' ? Number(x) || 0 : x;
  return out;
}

/**
 * A linha do aviso: `t` traduz, `fmtQuando` escreve a data no idioma da tela. O que vem do trabalho (nomes, títulos,
 * o porquê) vai como veio; o que é do Ergon (a dica de como seguir), do dicionário.
 */
export function linhaDoAviso(a: Aviso, t: Tradutor, fmtQuando: (iso: string) => string): LinhaDoAviso {
  const def: DefAviso = AVISOS[a.c];
  const frase = t(`conversas.aviso.${chaveDaFrase(a)}`, valoresDaFrase(a));
  const corpo: string[] = [...linhas(a.v.lista), ...(texto(a.v.trecho) ? [`“${texto(a.v.trecho)}”`] : []), ...linhas(a.v.motivo)];
  let acao: LinhaDoAviso['acao'] = null;
  switch (a.c) {
    case 'aprovouSemContinuar': case 'recusouSemContinuar': case 'regraSemContinuar': case 'acaoFeitaSemContinuar': case 'acaoNaoFeitaSemContinuar': case 'decisaoSemContinuar':
      corpo.push(t('conversas.aviso.escrevaParaSeguir')); break;
    case 'linksNaoEstudados': corpo.push(t(a.v.porque === 'naoFoiVoce' ? 'conversas.aviso.linksNaoFoiVoce' : 'conversas.aviso.linksDeFora')); break;
    case 'comecouAEstudar': corpo.push(t('conversas.aviso.estudoNoPerfil')); break;
    case 'colegaNaoParticipou': corpo.push(t('conversas.aviso.semConferencia')); break;
    case 'primeiraMensagem': case 'primeiraMensagemEquipe':
      if (texto(a.v.quando)) corpo.push(t('conversas.aviso.ligadaEm', { quando: fmtQuando(texto(a.v.quando)) }));
      acao = 'conexoes'; break;
    case 'falhou': acao = 'tentar'; break;
    default: break;
  }
  return { tipo: def.tipo, frase, corpo, falhou: !!def.falhou, acao };
}
