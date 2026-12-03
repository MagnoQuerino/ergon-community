-- rc.50 (item 11): aprovar pelo tipo do comando, não pelo texto exato. Cada conta nova do agente era um programa diferente
-- e pedia outro cartão (relato de 23/11). A pessoa libera "programas que só calculam" (conferidos pelo código:
-- aprovacao-cartao.ts, soCalculaSeguro) nesta conversa, por 24 h, sempre para um agente ou sempre para a equipe.
CREATE TABLE liberacoes_tipo (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('calcula')),
  escopo TEXT NOT NULL CHECK (escopo IN ('conversa', 'agente', 'equipe')),
  -- conversa: a sessão do motor (sessionKeyFor); agente: o agente; equipe: nenhum dos dois
  sessao TEXT,
  agent_id TEXT,
  -- null = sem prazo
  expires_at TEXT,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX liberacoes_tipo_ws ON liberacoes_tipo (workspace_id, tipo);
