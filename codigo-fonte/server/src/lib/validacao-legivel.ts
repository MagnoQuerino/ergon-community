/**
 * Erro de validação de uma rota em linguagem simples (rc.50). O Fastify recusa um corpo fora do esquema com a mensagem do
 * Ajv ("body/extra must NOT have more than 600 characters"), que chegava assim, em inglês e com o caminho técnico, à
 * pessoa e ao agente. Aqui cada recusa vira uma frase em português que diz o campo, o que está errado e o limite, para o
 * agente corrigir sozinho e a pessoa entender sem ler código.
 */

/** O pedaço do erro do Ajv que usamos (ErrorObject do ajv, sem depender do tipo dele). */
export interface ErroDeEsquema {
  instancePath?: string;
  keyword?: string;
  params?: Record<string, unknown>;
  message?: string;
}

/** "/extra" → "extra"; "/ajustes/2/texto" → "ajustes › item 3 › texto"; vazio → "o pedido". */
function campo(caminho: string | undefined, extra?: string): string {
  const partes = (caminho ?? '').split('/').filter(Boolean).map((p) => (/^\d+$/.test(p) ? `item ${Number(p) + 1}` : p));
  if (extra) partes.push(extra);
  return partes.length ? `"${partes.join(' › ')}"` : 'o pedido';
}

/** Uma recusa em uma frase. */
export function explicarErro(e: ErroDeEsquema, valor?: unknown): string {
  const p = e.params ?? {};
  const limite = p.limit as number | undefined;
  switch (e.keyword) {
    case 'maxLength': {
      const tem = typeof valor === 'string' ? ` tem ${valor.length} caracteres;` : '';
      return `o campo ${campo(e.instancePath)}${tem} o máximo é ${limite} caracteres`;
    }
    case 'minLength': return limite === 1 ? `o campo ${campo(e.instancePath)} não pode ficar vazio` : `o campo ${campo(e.instancePath)} precisa de pelo menos ${limite} caracteres`;
    case 'maxItems': return `a lista ${campo(e.instancePath)} aceita até ${limite} itens`;
    case 'minItems': return `a lista ${campo(e.instancePath)} precisa de pelo menos ${limite} ${limite === 1 ? 'item' : 'itens'}`;
    case 'maximum': return `o campo ${campo(e.instancePath)} vai até ${limite}`;
    case 'minimum': return `o campo ${campo(e.instancePath)} começa em ${limite}`;
    case 'required': return `falta o campo ${campo(e.instancePath, String(p.missingProperty ?? ''))}`;
    case 'additionalProperties': return `o campo ${campo(e.instancePath, String(p.additionalProperty ?? ''))} não existe nesta ação`;
    case 'enum': {
      const ok = Array.isArray(p.allowedValues) ? (p.allowedValues as unknown[]).map((v) => JSON.stringify(v)).join(', ') : '';
      return `o campo ${campo(e.instancePath)} só aceita: ${ok}`;
    }
    case 'type': return `o campo ${campo(e.instancePath)} precisa ser ${TIPOS[String(p.type)] ?? String(p.type)}`;
    case 'pattern': case 'format': return `o campo ${campo(e.instancePath)} não está no formato esperado`;
    case 'const': return `o campo ${campo(e.instancePath)} só aceita ${JSON.stringify(p.allowedValue)}`;
    default: return `o campo ${campo(e.instancePath)} não foi aceito (${e.message ?? 'fora do esperado'})`;
  }
}

const TIPOS: Record<string, string> = { string: 'texto', number: 'número', integer: 'número inteiro', boolean: 'sim ou não', array: 'uma lista', object: 'um conjunto de campos', null: 'vazio' };

/** O valor do campo no corpo, pelo caminho do erro (para dizer o tamanho atual). */
function valorEm(corpo: unknown, caminho: string | undefined): unknown {
  let v: unknown = corpo;
  for (const p of (caminho ?? '').split('/').filter(Boolean)) {
    if (!v || typeof v !== 'object') return undefined;
    v = (v as Record<string, unknown>)[p];
  }
  return v;
}

/** Todas as recusas numa frase só ("Não foi aceito: …; …"). */
export function explicarValidacao(erros: readonly ErroDeEsquema[] | undefined, corpo?: unknown): string {
  const frases = [...new Set((erros ?? []).map((e) => explicarErro(e, valorEm(corpo, e.instancePath))))];
  if (!frases.length) return 'O pedido não foi aceito: algum campo está fora do esperado.';
  return `O pedido não foi aceito: ${frases.join('; ')}.`;
}
