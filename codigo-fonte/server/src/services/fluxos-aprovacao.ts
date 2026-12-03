/**
 * Aprovação colaborativa (rc.50, item 14). Num workspace com várias pessoas, um cartão pode precisar de outras: delegar a
 * alguém, em sequência, o primeiro de um grupo, quórum ("2 de 3"), por papel ("um admin"), com prazo, substituto e quem só
 * fica ciente. Vale por regra do workspace (Configurações › Aprovações › Fluxos) ou só para um pedido (o avulso: "pede
 * para o Eduardo aprovar"), sem regra nenhuma.
 *
 * Sem fluxo, nada muda: quem é dono decide, como antes. Com fluxo, o clique de cada pessoa é um voto; o cartão só aplica
 * quando a última etapa fecha, e uma recusa encerra (ou, em "maioria", quando o quórum fica impossível). O avulso soma
 * etapas a um fluxo de regra, nunca tira. O fluxo da empresa vale acima do nível Livre: o que ela exige vira cartão.
 *
 * O cartão guarda a cópia do fluxo (etapas_aprovacao); cada voto fica em votos_aprovacao, com o canal (app, Teams,
 * Telegram…), para o registro exportável.
 */
import type { Db } from '../db/db.ts';
import { HttpError, id, now } from '../lib/util.ts';
import { audit, type Bus } from './bus.ts';
import { modeloDoCartao } from './cartao-modelo.ts';
import { toCsv } from './csv.ts';
import type { TipoCartao } from '../../../shared/cartao-modelo.ts';
import type { Grau } from '../../../shared/grau.ts';

export type Papel = 'owner' | 'admin' | 'editor' | 'viewer';
/** Quem pode aprovar numa etapa: uma pessoa, ou qualquer pessoa com o papel (dono ⊂ admin ⊂ editor). */
export type Quem = { pessoa: string } | { papel: 'dono' | 'admin' | 'editor' };
/** Uma etapa: os candidatos e quantos precisam aprovar (1 = "qualquer um de"; 'todos' = todos os nomeados). */
export interface Etapa { quem: Quem[]; precisa: number | 'todos' }
export interface Fluxo {
  etapas: Etapa[];
  /** 'recusa_encerra' (padrão): uma recusa encerra; 'maioria': só encerra quando o quórum fica impossível */
  veto?: 'recusa_encerra' | 'maioria';
  /** separação de funções: quem pediu não conta */
  separacao?: boolean;
  /** quem só recebe o aviso, sem decidir */
  ciente?: string[];
  /** sem resposta: lembrete depois de N horas; depois de M horas, o substituto também pode decidir a etapa */
  prazo?: { lembrarHoras?: number; subirHoras?: number; substituto?: string };
}
/** Que cartões a regra pega: os tipos (§13), quem pediu e o valor mínimo. Vazio = todos. */
/**
 * `graus` (rc.51): a classe de grau máximo (pagamento, senha, apagar de vez). É a "aprovação por escopo": "pagamentos que eu
 * pedir → eu aprovo" é uma regra com graus ['pagamento'], pedidoPor [eu] e quem [eu]; vale no app, nos canais e nas pontes.
 */
export interface Escopo { tipos?: TipoCartao[]; pedidoPor?: string[]; valorMin?: number; graus?: Grau[] }

/** Cartões que são resposta, não aprovação: ficam fora dos fluxos (pergunta, chave, senha, pedido de informação). */
const FORA = new Set(['question', 'info_request', 'segredo', 'permission', 'handoff', 'canal_externo']);
const ORDEM: Record<Papel, number> = { owner: 3, admin: 2, editor: 1, viewer: 0 };
const PRECISA: Record<'dono' | 'admin' | 'editor', number> = { dono: 3, admin: 2, editor: 1 };

export interface EstadoFluxo {
  proposalId: string; origem: 'regra' | 'avulso'; regraId: string | null; fluxo: Fluxo; pedidoPor: string | null;
  etapa: number; estado: 'aberto' | 'aprovado' | 'recusado'; etapaDesde: string; subiu: boolean;
}
interface Linha { proposal_id: string; origem: 'regra' | 'avulso'; regra_id: string | null; fluxo: string; pedido_por: string | null; etapa: number; estado: EstadoFluxo['estado']; etapa_desde: string; subiu: number; lembrado: number; workspace_id: string }

/** O que a tela e o agente veem do fluxo de um cartão. */
export interface Trilha {
  origem: 'regra' | 'avulso'; estado: EstadoFluxo['estado']; etapaAtual: number; possoDecidir: boolean;
  etapas: Array<{ precisa: number; aprovaram: number; candidatos: Array<{ id: string; nome: string }>;
    votos: Array<{ id: string; nome: string; voto: 'aprova' | 'recusa'; canal: string; comentario: string | null; em: string }> }>;
  faltam: string[]; cientes: string[]; resumo: string;
}

export interface FluxosDeps { db: Db; bus: Bus | null; papel?: (ws: string, userId: string) => Papel | null }

export class FluxosAprovacao {
  private d: FluxosDeps;
  constructor(d: FluxosDeps) { this.d = d; }

  // ---- pessoas e papéis ------------------------------------------------------------------------------------
  papel(ws: string, userId: string): Papel | null {
    const p = this.d.papel?.(ws, userId);
    if (p !== undefined) return p;
    const r = this.d.db.get<{ role: string }>('SELECT role FROM memberships WHERE workspace_id = ? AND user_id = ?', ws, userId)?.role;
    return r === 'owner' ? 'owner' : r ? 'editor' : null;
  }
  /** As pessoas do workspace, com o nome e o papel (para escolher quem aprova). */
  pessoas(ws: string): Array<{ id: string; nome: string; papel: Papel }> {
    return this.d.db.all<{ id: string; nome: string }>('SELECT u.id, u.display_name AS nome FROM memberships m JOIN users u ON u.id = m.user_id WHERE m.workspace_id = ? ORDER BY u.display_name', ws)
      .map((r) => ({ ...r, papel: this.papel(ws, r.id) ?? 'viewer' }));
  }
  private nome(userId: string): string { return this.d.db.get<{ n: string }>('SELECT display_name AS n FROM users WHERE id = ?', userId)?.n ?? 'alguém'; }

  /** Quem pode decidir a etapa agora: os nomeados e quem tem o papel; ausente passa ao substituto; quem pediu sai na separação. */
  private candidatos(ws: string, f: Fluxo, etapa: Etapa, pedidoPor: string | null, subiu: boolean): string[] {
    const membros = this.pessoas(ws);
    const set = new Set<string>();
    for (const q of etapa.quem) {
      if ('pessoa' in q) { if (membros.some((m) => m.id === q.pessoa)) set.add(q.pessoa); }
      else for (const m of membros) if (ORDEM[m.papel] >= PRECISA[q.papel]) set.add(m.id);
    }
    if (subiu && f.prazo?.substituto) set.add(f.prazo.substituto);
    const agora = now();
    for (const u of [...set]) {
      const a = this.d.db.get<{ substituto: string }>('SELECT substituto FROM ausencias_aprovacao WHERE workspace_id = ? AND user_id = ? AND ate > ?', ws, u, agora);
      if (a && membros.some((m) => m.id === a.substituto)) { set.delete(u); set.add(a.substituto); }
    }
    // quem só lê não decide
    for (const u of [...set]) if (this.papel(ws, u) === 'viewer' || !this.papel(ws, u)) set.delete(u);
    if (f.separacao && pedidoPor) set.delete(pedidoPor);
    return [...set];
  }
  private quantos(etapa: Etapa, cands: string[]): number { return etapa.precisa === 'todos' ? cands.length : etapa.precisa; }

  /** Recusa o fluxo impossível com o motivo em linguagem simples. */
  validar(ws: string, f: Fluxo, pedidoPor: string | null): void {
    const erro = (m: string) => new HttpError(400, 'fluxo_invalido', m);
    if (!Array.isArray(f.etapas) || !f.etapas.length) throw erro('O fluxo precisa de pelo menos uma etapa.');
    const membros = new Map(this.pessoas(ws).map((m) => [m.id, m]));
    const conferir = (u: string, onde: string) => { if (!membros.has(u)) throw erro(`${onde}: essa pessoa não é deste workspace.`); };
    f.etapas.forEach((e, i) => {
      const onde = `Etapa ${i + 1}`;
      if (!e.quem?.length) throw erro(`${onde}: diga quem aprova.`);
      for (const q of e.quem) {
        if ('pessoa' in q) {
          conferir(q.pessoa, onde);
          if (membros.get(q.pessoa)!.papel === 'viewer') throw erro(`${onde}: ${membros.get(q.pessoa)!.nome} só tem leitura neste workspace e não pode aprovar.`);
        }
      }
      if (e.precisa === 'todos' && e.quem.some((q) => !('pessoa' in q))) throw erro(`${onde}: "todos" vale só com pessoas nomeadas; para um papel, diga quantos.`);
      if (e.precisa !== 'todos' && (!Number.isInteger(e.precisa) || e.precisa < 1)) throw erro(`${onde}: o número de aprovações precisa ser 1 ou mais.`);
      const n = this.candidatos(ws, f, e, pedidoPor, false).length;
      const precisa = e.precisa === 'todos' ? n : e.precisa;
      if (!n || precisa > n) throw erro(`${onde}: pede ${precisa} aprovaç${precisa === 1 ? 'ão' : 'ões'}, mas só ${n} pessoa${n === 1 ? '' : 's'} pode${n === 1 ? '' : 'm'} aprovar${f.separacao ? ' (quem pediu não conta)' : ''}.`);
    });
    for (const u of f.ciente ?? []) conferir(u, 'Ciente');
    if (f.prazo?.substituto) conferir(f.prazo.substituto, 'Substituto');
  }

  // ---- regras ----------------------------------------------------------------------------------------------
  regras(ws: string): Array<{ id: string; nome: string; escopo: Escopo; fluxo: Fluxo; ativo: boolean }> {
    return this.d.db.all<{ id: string; nome: string; escopo: string; fluxo: string; ativo: number }>('SELECT id, nome, escopo, fluxo, ativo FROM fluxos_aprovacao WHERE workspace_id = ? ORDER BY created_at', ws)
      .map((r) => ({ id: r.id, nome: r.nome, escopo: JSON.parse(r.escopo) as Escopo, fluxo: JSON.parse(r.fluxo) as Fluxo, ativo: !!r.ativo }));
  }
  criarRegra(ws: string, userId: string, x: { nome: string; escopo: Escopo; fluxo: Fluxo }): string {
    this.validar(ws, x.fluxo, null);
    const rid = id('flx');
    this.d.db.run('INSERT INTO fluxos_aprovacao (id, workspace_id, nome, escopo, fluxo, ativo, criado_por, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?)',
      rid, ws, x.nome, JSON.stringify(x.escopo ?? {}), JSON.stringify(x.fluxo), userId, now(), now());
    audit(this.d.db, this.d.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'aprovacao.fluxo.criado', targetType: 'fluxo', targetId: rid, evidence: { nome: x.nome, escopo: x.escopo }, result: `fluxo de aprovação "${x.nome}" criado` });
    return rid;
  }
  editarRegra(ws: string, userId: string, rid: string, x: { nome?: string; escopo?: Escopo; fluxo?: Fluxo; ativo?: boolean }): void {
    const r = this.regras(ws).find((y) => y.id === rid);
    if (!r) throw new HttpError(404, 'not_found', 'fluxo não encontrado');
    if (x.fluxo) this.validar(ws, x.fluxo, null);
    this.d.db.run('UPDATE fluxos_aprovacao SET nome = ?, escopo = ?, fluxo = ?, ativo = ?, updated_at = ? WHERE id = ? AND workspace_id = ?',
      x.nome ?? r.nome, JSON.stringify(x.escopo ?? r.escopo), JSON.stringify(x.fluxo ?? r.fluxo), (x.ativo ?? r.ativo) ? 1 : 0, now(), rid, ws);
    audit(this.d.db, this.d.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'aprovacao.fluxo.editado', targetType: 'fluxo', targetId: rid, evidence: { nome: x.nome ?? r.nome }, result: `fluxo de aprovação "${x.nome ?? r.nome}" mudado` });
  }
  apagarRegra(ws: string, userId: string, rid: string): void {
    const r = this.regras(ws).find((y) => y.id === rid);
    if (!r) throw new HttpError(404, 'not_found', 'fluxo não encontrado');
    this.d.db.run('DELETE FROM fluxos_aprovacao WHERE id = ? AND workspace_id = ?', rid, ws);
    audit(this.d.db, this.d.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'aprovacao.fluxo.apagado', targetType: 'fluxo', targetId: rid, evidence: { nome: r.nome }, result: `fluxo de aprovação "${r.nome}" apagado (os cartões que já esperam seguem com ele)` });
  }

  /** A regra que vale para um cartão: a mais específica entre as que cobrem o tipo, quem pediu e o valor. */
  regraPara(ws: string, x: { tipo: TipoCartao; pedidoPor: string | null; valor: number | null; grau?: Grau | null }): { id: string; fluxo: Fluxo } | null {
    let melhor: { id: string; fluxo: Fluxo; peso: number } | null = null;
    for (const r of this.regras(ws)) {
      if (!r.ativo) continue;
      const e = r.escopo;
      if (e.tipos?.length && !e.tipos.includes(x.tipo)) continue;
      if (e.pedidoPor?.length && (!x.pedidoPor || !e.pedidoPor.includes(x.pedidoPor))) continue;
      if (e.valorMin !== undefined && (x.valor === null || x.valor < e.valorMin)) continue;
      if (e.graus?.length && (!x.grau || !e.graus.includes(x.grau))) continue;
      const peso = (e.tipos?.length ? 1 : 0) + (e.pedidoPor?.length ? 1 : 0) + (e.valorMin !== undefined ? 1 + e.valorMin / 1e9 : 0) + (e.graus?.length ? 1 : 0);
      if (!melhor || peso > melhor.peso) melhor = { id: r.id, fluxo: r.fluxo, peso };
    }
    return melhor ? { id: melhor.id, fluxo: melhor.fluxo } : null;
  }
  /** O nível Livre não pula o que a empresa exige: há fluxo para este tipo de cartão, pedido por esta pessoa? */
  exige(ws: string, tipo: TipoCartao, pedidoPor: string | null, valor: number | null = null, grau: Grau | null = null): boolean {
    return !!this.regraPara(ws, { tipo, pedidoPor, valor, grau });
  }

  // ---- o fluxo de um cartão --------------------------------------------------------------------------------
  private linha(ws: string, pid: string): Linha | undefined {
    return this.d.db.get<Linha>('SELECT * FROM etapas_aprovacao WHERE proposal_id = ? AND workspace_id = ?', pid, ws);
  }
  private estadoDe(l: Linha): EstadoFluxo {
    return { proposalId: l.proposal_id, origem: l.origem, regraId: l.regra_id, fluxo: JSON.parse(l.fluxo) as Fluxo, pedidoPor: l.pedido_por, etapa: l.etapa, estado: l.estado, etapaDesde: l.etapa_desde, subiu: !!l.subiu };
  }
  private cartao(ws: string, pid: string) {
    return this.d.db.get<{ kind: string; summary: string; payload: string | null; status: string; conversation_id: string | null }>(
      'SELECT kind, summary, payload, status, conversation_id FROM agent_proposals WHERE id = ? AND workspace_id = ?', pid, ws);
  }
  /** Quem pediu: o dono da conversa do cartão; sem conversa (card da equipe), quem é dono do workspace. */
  pedidoPor(ws: string, conversationId: string | null): string | null {
    const c = conversationId ? this.d.db.get<{ u: string | null }>('SELECT owner_user_id AS u FROM conversations WHERE id = ?', conversationId)?.u : null;
    return c ?? this.dono(ws);
  }
  private dono(ws: string): string | null {
    return this.d.db.get<{ u: string }>("SELECT user_id AS u FROM memberships WHERE workspace_id = ? AND role = 'owner' ORDER BY created_at LIMIT 1", ws)?.u ?? null;
  }
  /** O valor de um cartão (gastos de rotina somam os itens), para as regras "acima de…". */
  private valor(kind: string, payload: string | null): number | null {
    try {
      const p = payload ? JSON.parse(payload) as Record<string, unknown> : {};
      if (kind === 'ledger' && Array.isArray(p.items)) return (p.items as Array<{ valor?: number }>).reduce((s, i) => s + (Number(i.valor) || 0), 0);
      const v = Number(p.valor ?? p.amount ?? NaN);
      return Number.isFinite(v) ? v : null;
    } catch { return null; }
  }

  /**
   * O fluxo do cartão: o que já está gravado ou, na primeira vez que alguém olha ou decide, o da regra que cobre o
   * cartão. null: o cartão segue como antes (sem fluxo).
   */
  doCartao(ws: string, pid: string): EstadoFluxo | null {
    const l = this.linha(ws, pid);
    if (l) return this.estadoDe(l);
    const c = this.cartao(ws, pid);
    if (!c || c.status !== 'proposed' || FORA.has(c.kind)) return null;
    const pedidoPor = this.pedidoPor(ws, c.conversation_id);
    const modelo = modeloDoCartao(this.d.db, c);
    const regra = this.regraPara(ws, { tipo: modelo.tipo, pedidoPor, valor: this.valor(c.kind, c.payload), grau: modelo.grau ?? null });
    if (!regra) return null;
    this.d.db.run(`INSERT OR IGNORE INTO etapas_aprovacao (proposal_id, workspace_id, origem, regra_id, fluxo, pedido_por, etapa, estado, etapa_desde, created_at) VALUES (?, ?, 'regra', ?, ?, ?, 0, 'aberto', ?, ?)`,
      pid, ws, regra.id, JSON.stringify(regra.fluxo), pedidoPor, now(), now());
    return this.estadoDe(this.linha(ws, pid)!);
  }

  /**
   * O fluxo pedido só para este cartão (delegar, "Carlos e Petrusca", "primeiro a Ana, depois eu"). Quem pode: quem pediu
   * o cartão ou quem é dono. Com fluxo de regra, as etapas pedidas se somam às da regra (nunca tiram).
   */
  pedirA(ws: string, userId: string, pid: string, f: Fluxo): EstadoFluxo {
    const c = this.cartao(ws, pid);
    if (!c) throw new HttpError(404, 'not_found', 'cartão não encontrado');
    if (c.status !== 'proposed') throw new HttpError(409, 'decided', 'este cartão já foi decidido');
    if (FORA.has(c.kind)) throw new HttpError(400, 'fluxo_fora', 'Este cartão é uma resposta (pergunta, chave ou senha): só quem foi perguntado responde.');
    const pedidoPor = this.pedidoPor(ws, c.conversation_id);
    if (userId !== pedidoPor && this.papel(ws, userId) !== 'owner') throw new HttpError(403, 'forbidden', 'Só quem pediu este cartão (ou quem é dono do workspace) escolhe quem aprova.');
    this.validar(ws, f, pedidoPor);
    const atual = this.doCartao(ws, pid);
    const votos = Number(this.d.db.get<{ n: number }>('SELECT COUNT(*) AS n FROM votos_aprovacao WHERE proposal_id = ?', pid)?.n ?? 0);
    let fluxo: Fluxo;
    if (atual?.origem === 'regra') {
      // a regra da empresa fica; o pedido soma etapas depois das dela
      fluxo = { ...atual.fluxo, etapas: [...atual.fluxo.etapas, ...f.etapas], ciente: [...new Set([...(atual.fluxo.ciente ?? []), ...(f.ciente ?? [])])] };
    } else {
      if (atual && votos) throw new HttpError(409, 'fluxo_andando', 'Alguém já decidiu neste fluxo: ele não muda mais.');
      fluxo = f;
    }
    this.d.db.run(`INSERT INTO etapas_aprovacao (proposal_id, workspace_id, origem, regra_id, fluxo, pedido_por, etapa, estado, etapa_desde, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'aberto', ?, ?)
      ON CONFLICT(proposal_id) DO UPDATE SET fluxo = excluded.fluxo, origem = excluded.origem`,
      pid, ws, atual?.origem === 'regra' ? 'regra' : 'avulso', atual?.regraId ?? null, JSON.stringify(fluxo), pedidoPor, atual?.etapa ?? 0, now(), now());
    audit(this.d.db, this.d.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'aprovacao.fluxo.pedido', targetType: 'proposal', targetId: pid,
      evidence: { etapas: f.etapas.length, soma: atual?.origem === 'regra' }, result: `fluxo de aprovação deste pedido: ${this.descrever(ws, f)}` });
    this.d.bus?.publish(ws, 'decisions.changed', {});
    this.d.bus?.publish(ws, 'proposals.changed', {});
    return this.estadoDe(this.linha(ws, pid)!);
  }

  /** "Eduardo, depois 2 de (Carlos, Petrusca, Ana)" — para o registro e para o agente. */
  descrever(ws: string, f: Fluxo): string {
    return f.etapas.map((e) => {
      const nomes = e.quem.map((q) => ('pessoa' in q ? this.nome(q.pessoa) : q.papel === 'dono' ? 'quem é dono' : `um ${q.papel}`));
      if (nomes.length === 1 && e.precisa === 1) return nomes[0];
      if (e.precisa === 'todos') return `todos de (${nomes.join(', ')})`;
      return e.precisa === 1 ? `o primeiro de (${nomes.join(', ')})` : `${e.precisa} de (${nomes.join(', ')})`;
    }).join(', depois ');
  }

  /** Pode decidir agora (a etapa atual, sem ter votado nela)? */
  podeDecidir(ws: string, userId: string, e: EstadoFluxo): boolean {
    if (e.estado !== 'aberto') return false;
    const etapa = e.fluxo.etapas[e.etapa];
    if (!etapa || !this.candidatos(ws, e.fluxo, etapa, e.pedidoPor, e.subiu).includes(userId)) return false;
    return !this.d.db.get('SELECT 1 AS x FROM votos_aprovacao WHERE proposal_id = ? AND etapa = ? AND user_id = ?', e.proposalId, e.etapa, userId);
  }

  /**
   * Um voto. Devolve o estado depois dele: 'aberto' (falta gente), 'aprovado' (a última etapa fechou: aplicar) ou
   * 'recusado'. Quem não é da etapa atual recebe o motivo, com quem falta.
   */
  votar(ws: string, userId: string, pid: string, voto: 'aprova' | 'recusa', canal = 'app', comentario: string | null = null): { estado: EstadoFluxo['estado']; resumo: string; fluxo: EstadoFluxo } {
    return this.d.db.tx(() => {
      const e = this.doCartao(ws, pid);
      if (!e) throw new HttpError(400, 'sem_fluxo', 'Este cartão não tem fluxo de aprovação.');
      if (e.estado !== 'aberto') throw new HttpError(409, 'decided', 'este cartão já foi decidido');
      const etapa = e.fluxo.etapas[e.etapa];
      const cands = this.candidatos(ws, e.fluxo, etapa, e.pedidoPor, e.subiu);
      if (!cands.includes(userId)) {
        const t = this.trilha(ws, pid, userId)!;
        throw new HttpError(403, 'fora_do_fluxo', `Este cartão espera ${t.faltam.join(', ') || 'outra pessoa'} (${t.resumo}).`);
      }
      if (this.d.db.get('SELECT 1 AS x FROM votos_aprovacao WHERE proposal_id = ? AND etapa = ? AND user_id = ?', pid, e.etapa, userId)) throw new HttpError(409, 'ja_votou', 'Você já decidiu nesta etapa.');
      this.d.db.run('INSERT INTO votos_aprovacao (id, workspace_id, proposal_id, etapa, user_id, voto, canal, comentario, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
        id('vot'), ws, pid, e.etapa, userId, voto, canal, comentario, now());
      const votos = this.d.db.all<{ voto: string; user_id: string }>('SELECT voto, user_id FROM votos_aprovacao WHERE proposal_id = ? AND etapa = ?', pid, e.etapa)
        .filter((v) => cands.includes(v.user_id));
      const sim = votos.filter((v) => v.voto === 'aprova').length;
      const precisa = this.quantos(etapa, cands);
      const restantes = cands.length - votos.length;
      let estado: EstadoFluxo['estado'] = 'aberto'; let proxima = e.etapa;
      if (voto === 'recusa' && ((e.fluxo.veto ?? 'recusa_encerra') === 'recusa_encerra' || sim + restantes < precisa)) estado = 'recusado';
      else if (sim >= precisa) {
        if (e.etapa + 1 >= e.fluxo.etapas.length) estado = 'aprovado'; else proxima = e.etapa + 1;
      }
      this.d.db.run('UPDATE etapas_aprovacao SET estado = ?, etapa = ?, etapa_desde = CASE WHEN ? <> etapa THEN ? ELSE etapa_desde END, lembrado = CASE WHEN ? <> etapa THEN 0 ELSE lembrado END, subiu = CASE WHEN ? <> etapa THEN 0 ELSE subiu END WHERE proposal_id = ?',
        estado, proxima, proxima, now(), proxima, proxima, pid);
      const resumo = this.trilha(ws, pid, userId)!.resumo;
      audit(this.d.db, this.d.bus, { workspaceId: ws, actorType: 'user', actorId: userId, action: 'aprovacao.voto', targetType: 'proposal', targetId: pid,
        evidence: { voto, canal, etapa: e.etapa + 1 }, result: `${this.nome(userId)} ${voto === 'aprova' ? 'aprovou' : 'recusou'} (${canal}): ${resumo}` });
      this.d.bus?.publish(ws, 'decisions.changed', {});
      this.d.bus?.publish(ws, 'proposals.changed', {});
      return { estado, resumo, fluxo: this.estadoDe(this.linha(ws, pid)!) };
    });
  }

  /** Quem executa o cartão aprovado: quem pediu, se é dono; senão, quem é dono do workspace (o fluxo é a autorização). */
  executor(ws: string, e: EstadoFluxo): string {
    if (e.pedidoPor && this.papel(ws, e.pedidoPor) === 'owner') return e.pedidoPor;
    const d = this.dono(ws);
    if (!d) throw new HttpError(409, 'sem_dono', 'O workspace não tem dono para executar o cartão aprovado.');
    return d;
  }

  /** A trilha à vista no cartão: "1 de 2 aprovaram · falta Eduardo". */
  trilha(ws: string, pid: string, viewer: string | null): Trilha | null {
    const e = this.doCartao(ws, pid);
    if (!e) return null;
    const votos = this.d.db.all<{ etapa: number; user_id: string; voto: 'aprova' | 'recusa'; canal: string; comentario: string | null; created_at: string }>(
      'SELECT etapa, user_id, voto, canal, comentario, created_at FROM votos_aprovacao WHERE proposal_id = ? ORDER BY created_at, rowid', pid);
    const etapas = e.fluxo.etapas.map((et, i) => {
      const cands = this.candidatos(ws, e.fluxo, et, e.pedidoPor, i === e.etapa && e.subiu);
      const vs = votos.filter((v) => v.etapa === i);
      return { precisa: this.quantos(et, cands), aprovaram: vs.filter((v) => v.voto === 'aprova').length,
        candidatos: cands.map((u) => ({ id: u, nome: this.nome(u) })),
        votos: vs.map((v) => ({ id: v.user_id, nome: this.nome(v.user_id), voto: v.voto, canal: v.canal, comentario: v.comentario, em: v.created_at })) };
    });
    const atual = etapas[e.etapa];
    const faltam = e.estado === 'aberto' && atual ? atual.candidatos.filter((c) => !atual.votos.some((v) => v.id === c.id)).map((c) => c.nome) : [];
    const resumo = e.estado === 'aprovado' ? 'aprovado por todos que precisavam' : e.estado === 'recusado' ? `recusado por ${votos.filter((v) => v.voto === 'recusa').map((v) => this.nome(v.user_id)).join(', ')}`
      : `${atual.aprovaram} de ${atual.precisa} aprovaram${etapas.length > 1 ? ` (etapa ${e.etapa + 1} de ${etapas.length})` : ''} · falta ${atual.precisa - atual.aprovaram < faltam.length ? `${atual.precisa - atual.aprovaram} de: ${faltam.join(', ')}` : faltam.join(', ')}`;
    return { origem: e.origem, estado: e.estado, etapaAtual: e.etapa, possoDecidir: viewer ? this.podeDecidir(ws, viewer, e) : false, etapas, faltam,
      cientes: (e.fluxo.ciente ?? []).map((u) => this.nome(u)), resumo };
  }

  /** O cartão está na fila desta pessoa? (Aguardando você de quem é aprovador e não é dono.) */
  esperaPor(ws: string, userId: string): string[] {
    return this.d.db.all<Linha>("SELECT * FROM etapas_aprovacao WHERE workspace_id = ? AND estado = 'aberto'", ws)
      .filter((l) => this.podeDecidir(ws, userId, this.estadoDe(l))).map((l) => l.proposal_id);
  }

  // ---- prazos, ausência e registro -------------------------------------------------------------------------
  /** Sem resposta: o lembrete (uma vez por etapa) e, depois, o substituto também decide. Roda no relógio do servidor. */
  verificarPrazos(agora = Date.now()): { lembretes: number; subidas: number } {
    let lembretes = 0; let subidas = 0;
    for (const l of this.d.db.all<Linha>("SELECT * FROM etapas_aprovacao WHERE estado = 'aberto'")) {
      const f = JSON.parse(l.fluxo) as Fluxo;
      const horas = (agora - Date.parse(l.etapa_desde)) / 3_600_000;
      if (f.prazo?.lembrarHoras && !l.lembrado && horas >= f.prazo.lembrarHoras) {
        this.d.db.run('UPDATE etapas_aprovacao SET lembrado = 1 WHERE proposal_id = ?', l.proposal_id);
        const t = this.trilha(l.workspace_id, l.proposal_id, null);
        audit(this.d.db, this.d.bus, { workspaceId: l.workspace_id, actorType: 'system', actorId: 'ergon', action: 'aprovacao.lembrete', targetType: 'proposal', targetId: l.proposal_id, evidence: { faltam: t?.faltam ?? [] }, result: `lembrete: ${t?.resumo ?? ''}` });
        this.d.bus?.publish(l.workspace_id, 'aprovacoes.lembrete', { proposalId: l.proposal_id, faltam: t?.faltam ?? [] });
        lembretes++;
      }
      if (f.prazo?.subirHoras && f.prazo.substituto && !l.subiu && horas >= f.prazo.subirHoras) {
        this.d.db.run('UPDATE etapas_aprovacao SET subiu = 1 WHERE proposal_id = ?', l.proposal_id);
        audit(this.d.db, this.d.bus, { workspaceId: l.workspace_id, actorType: 'system', actorId: 'ergon', action: 'aprovacao.subiu', targetType: 'proposal', targetId: l.proposal_id, evidence: { substituto: f.prazo.substituto }, result: `sem resposta em ${f.prazo.subirHoras} h: ${this.nome(f.prazo.substituto)} também pode decidir` });
        this.d.bus?.publish(l.workspace_id, 'decisions.changed', {});
        subidas++;
      }
    }
    return { lembretes, subidas };
  }
  ausencia(ws: string, userId: string, x: { ate: string; substituto: string } | null): void {
    if (!x) { this.d.db.run('DELETE FROM ausencias_aprovacao WHERE workspace_id = ? AND user_id = ?', ws, userId); return; }
    if (x.substituto === userId) throw new HttpError(400, 'substituto', 'O substituto precisa ser outra pessoa.');
    if (!this.pessoas(ws).some((p) => p.id === x.substituto)) throw new HttpError(400, 'substituto', 'O substituto precisa ser deste workspace.');
    this.d.db.run('INSERT INTO ausencias_aprovacao (workspace_id, user_id, ate, substituto) VALUES (?, ?, ?, ?) ON CONFLICT(workspace_id, user_id) DO UPDATE SET ate = excluded.ate, substituto = excluded.substituto', ws, userId, x.ate, x.substituto);
  }
  /** O registro de auditoria (CSV): cada voto, quem, quando, por onde, e o cartão. */
  registroCsv(ws: string): string {
    const linhas = this.d.db.all<{ created_at: string; proposal_id: string; summary: string | null; etapa: number; nome: string | null; voto: string; canal: string; comentario: string | null }>(
      `SELECT v.created_at, v.proposal_id, p.summary, v.etapa, u.display_name AS nome, v.voto, v.canal, v.comentario FROM votos_aprovacao v
         LEFT JOIN agent_proposals p ON p.id = v.proposal_id LEFT JOIN users u ON u.id = v.user_id WHERE v.workspace_id = ? ORDER BY v.created_at, v.rowid`, ws);
    const resumo = (s: string | null) => (s ? s.split('\n')[0].slice(0, 200) : '');
    return toCsv([['quando', 'cartão', 'pedido', 'etapa', 'pessoa', 'decisão', 'por onde', 'comentário'],
      ...linhas.map((l) => [l.created_at, l.proposal_id, resumo(l.summary), l.etapa + 1, l.nome ?? '', l.voto === 'aprova' ? 'aprovou' : 'recusou', l.canal, l.comentario ?? ''])]);
  }
}
