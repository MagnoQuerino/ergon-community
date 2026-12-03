/**
 * Resposta falada curta (rc.50, item 2): no modo voz, a voz lê o começo de uma resposta longa (até umas três frases) e
 * diz que o resto está na tela. A mesma regra para a voz da equipe (servidor, /api/recursos/voz/falar) e para a voz do
 * sistema (navegador, lib/fala.ts). Quem quiser a leitura inteira desliga no painel de voz.
 */
export const RESTO_NA_TELA: Record<string, string> = {
  'pt-BR': 'O resto está na tela.', pt: 'O resto está na tela.',
  en: 'The rest is on the screen.', 'en-IN': 'The rest is on the screen.',
  'zh-CN': '其余内容在屏幕上。', hi: 'बाकी स्क्रीन पर है।',
};
/** até quanto lê (caracteres), e no máximo quantas frases */
export const FALA_CURTA_MAX = 420;
export const FALA_CURTA_FRASES = 3;

/** O trecho que a voz lê: as primeiras frases até o teto e, se cortou, o aviso. */
export function trechoParaFalar(texto: string, idioma: string, max = FALA_CURTA_MAX): { texto: string; cortado: boolean } {
  const limpo = String(texto ?? '').replace(/\s+/g, ' ').trim();
  if (limpo.length <= max) return { texto: limpo, cortado: false };
  const frases = limpo.split(/(?<=[.!?…。！？])\s*/).filter(Boolean);
  let out = '';
  for (const f of frases.slice(0, FALA_CURTA_FRASES)) {
    if (out && out.length + f.length + 1 > max) break;
    out = out ? `${out} ${f}` : f;
  }
  if (!out) out = `${limpo.slice(0, max).replace(/\s+\S*$/, '')}…`;
  if (out.length > max * 1.5) out = `${out.slice(0, max).replace(/\s+\S*$/, '')}…`;
  const aviso = RESTO_NA_TELA[idioma] ?? RESTO_NA_TELA[idioma.split('-')[0]] ?? RESTO_NA_TELA.en;
  return { texto: `${out} ${aviso}`, cortado: true };
}
