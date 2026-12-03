/**
 * As vozes dos agentes (rc.50, item 5): Kokoro-82M (Apache 2.0), leve em CPU, com vozes nos cinco idiomas do Ergon. Cada
 * agente tem um perfil de voz que não depende do idioma: o gênero, qual voz-base dele (na lista do idioma da hora), uma
 * mistura opcional com outra voz (a média dos vetores de estilo: um timbre novo, sem clonar ninguém) e o ritmo. No idioma
 * da pessoa, o perfil vira a voz concreta (resolverVoz). Ordem de recurso na ponte: Kokoro → Piper → voz online → a voz do
 * sistema; nunca fica mudo.
 *
 * Vozes do Kokoro v1.0 (voices-v1.0.bin). Licença: Apache 2.0 (hexgrad/Kokoro-82M); o NOTICE do Ergon cita.
 */
export type Genero = 'f' | 'm';
export interface PerfilVoz {
  genero: Genero;
  /** a posição da voz-base na lista do idioma (a lista é pequena em alguns idiomas: dá a volta) */
  base: number;
  /** a mistura: uma voz da lista MISTURAS e o peso dela (0 a 0,45; acima disso o sotaque de outra língua aparece) */
  mistura: string | null;
  peso: number;
  /** ritmo da fala (0,8 a 1,2) */
  velocidade: number;
}

export const VOZES_KOKORO: Record<'pt' | 'en' | 'zh' | 'hi', Record<Genero, readonly string[]>> = {
  pt: { f: ['pf_dora'], m: ['pm_alex', 'pm_santa'] },
  en: { f: ['af_heart', 'af_bella', 'af_nicole', 'af_sarah', 'bf_emma', 'bf_isabella'], m: ['am_michael', 'am_adam', 'am_fenrir', 'am_puck', 'bm_george', 'bm_lewis'] },
  zh: { f: ['zf_xiaobei', 'zf_xiaoni', 'zf_xiaoxiao', 'zf_xiaoyi'], m: ['zm_yunjian', 'zm_yunxi', 'zm_yunxia', 'zm_yunyang'] },
  hi: { f: ['hf_alpha', 'hf_beta'], m: ['hm_omega', 'hm_psi'] },
};
/** vozes que entram na mistura (do mesmo gênero da base): o que muda o timbre */
export const MISTURAS: Record<Genero, readonly string[]> = {
  f: ['af_bella', 'af_nicole', 'af_sarah', 'bf_emma', 'bf_isabella', 'af_heart', 'af_sky', 'bf_alice'],
  m: ['am_michael', 'am_adam', 'am_fenrir', 'am_onyx', 'am_puck', 'bm_george', 'bm_lewis', 'bm_daniel', 'bm_fable', 'am_echo'],
};
/** o código de idioma do Kokoro para cada idioma do Ergon */
export const LINGUA_KOKORO: Record<string, string> = { pt: 'pt-br', en: 'en-us', zh: 'cmn', hi: 'hi' };

/**
 * A equipe de partida: uma voz pensada para cada personagem (diferença de timbre, não só de tom). Aristóteles grave e
 * calmo; Hipátia clara e rápida; Sócrates questionador, um pouco mais vivo; Diógenes áspero…
 */
export const VOZES_DA_EQUIPE: Record<string, PerfilVoz> = {
  aristoteles: { genero: 'm', base: 1, mistura: 'am_onyx', peso: 0.3, velocidade: 0.92 },
  platao: { genero: 'm', base: 0, mistura: 'bm_george', peso: 0.3, velocidade: 0.95 },
  socrates: { genero: 'm', base: 0, mistura: 'am_puck', peso: 0.25, velocidade: 1.05 },
  diogenes: { genero: 'm', base: 1, mistura: 'am_fenrir', peso: 0.4, velocidade: 1.02 },
  hesiodo: { genero: 'm', base: 1, mistura: 'bm_fable', peso: 0.3, velocidade: 0.97 },
  herodoto: { genero: 'm', base: 0, mistura: 'bm_daniel', peso: 0.35, velocidade: 1.0 },
  fidias: { genero: 'm', base: 0, mistura: 'am_adam', peso: 0.3, velocidade: 0.98 },
  arquimedes: { genero: 'm', base: 1, mistura: 'am_echo', peso: 0.3, velocidade: 1.08 },
  euclides: { genero: 'm', base: 0, mistura: 'bm_lewis', peso: 0.3, velocidade: 0.96 },
  hipodamo: { genero: 'm', base: 1, mistura: 'am_michael', peso: 0.25, velocidade: 1.0 },
  aspasia: { genero: 'f', base: 0, mistura: 'af_nicole', peso: 0.3, velocidade: 1.0 },
  hipatia: { genero: 'f', base: 0, mistura: 'af_bella', peso: 0.25, velocidade: 1.1 },
};

const lingua = (idioma: string): 'pt' | 'en' | 'zh' | 'hi' => {
  const l = String(idioma ?? '').toLowerCase().split(/[-_]/)[0];
  return l === 'en' || l === 'zh' || l === 'hi' ? l : 'pt';
};
/** A voz concreta no idioma: a base, a mistura (ou nada) e o ritmo, prontos para a ponte. */
export function resolverVoz(p: PerfilVoz, idioma: string): { base: string; mistura: { voz: string; peso: number } | null; velocidade: number; lingua: string } {
  const l = lingua(idioma);
  const lista = VOZES_KOKORO[l][p.genero];
  const mistura = p.mistura && MISTURAS[p.genero].includes(p.mistura) && p.peso > 0 ? { voz: p.mistura, peso: Math.min(0.45, p.peso) } : null;
  return { base: lista[Math.abs(Math.trunc(p.base)) % lista.length], mistura, velocidade: Math.min(1.2, Math.max(0.8, p.velocidade)), lingua: LINGUA_KOKORO[l] };
}

/** O perfil é válido? (o que vem da tela ou de um pacote .ergon) */
export function perfilValido(x: unknown): x is PerfilVoz {
  const p = x as PerfilVoz;
  return !!p && (p.genero === 'f' || p.genero === 'm') && Number.isInteger(p.base) && p.base >= 0 && p.base < 20
    && (p.mistura === null || MISTURAS[p.genero]?.includes(p.mistura)) && typeof p.peso === 'number' && p.peso >= 0 && p.peso <= 0.45
    && typeof p.velocidade === 'number' && p.velocidade >= 0.8 && p.velocidade <= 1.2;
}

/** Uma chave para comparar perfis ("ninguém da equipe com a mesma voz"). */
export const chaveDaVoz = (p: PerfilVoz): string => `${p.genero}|${p.base % 6}|${p.mistura ?? '-'}|${p.peso.toFixed(2)}|${p.velocidade.toFixed(2)}`;

/**
 * Uma voz nova que nenhum outro agente da equipe usa: percorre as combinações a partir de uma semente (o nome do
 * agente, para sair sempre a mesma), pulando as já usadas.
 */
export function vozNova(semente: number, usadas: ReadonlySet<string>, genero?: Genero): PerfilVoz {
  const generos: Genero[] = genero ? [genero] : semente % 2 ? ['f', 'm'] : ['m', 'f'];
  const velocidades = [1.0, 0.94, 1.06, 0.9, 1.1];
  const pesos = [0.25, 0.35, 0.15, 0.4];
  for (let i = 0; i < 2000; i++) {
    const g = generos[i % generos.length];
    const k = semente + i * 7;
    const p: PerfilVoz = { genero: g, base: k % 3, mistura: MISTURAS[g][k % MISTURAS[g].length], peso: pesos[(k >> 2) % pesos.length], velocidade: velocidades[(k >> 3) % velocidades.length] };
    if (!usadas.has(chaveDaVoz(p))) return p;
  }
  return { genero: generos[0], base: semente % 3, mistura: null, peso: 0, velocidade: 1 };
}
