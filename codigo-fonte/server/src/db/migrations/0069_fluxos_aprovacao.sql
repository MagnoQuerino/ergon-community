-- rc.50 (item 14): aprovação colaborativa. Um cartão pode precisar de outras pessoas (delegar, em sequência, qualquer um
-- de, quórum, por papel), por regra do workspace ou só para aquele pedido. Aditiva: sem fluxo, vale o de antes (quem
-- pediu, ou quem é dono, decide).

-- as regras: o escopo (que cartões) e o fluxo (quem aprova, em que ordem, quantos)
CREATE TABLE fluxos_aprovacao (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  nome TEXT NOT NULL,
  escopo TEXT NOT NULL,
  fluxo TEXT NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1,
  criado_por TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX fluxos_aprovacao_ws ON fluxos_aprovacao (workspace_id, ativo);

-- o fluxo de um cartão: a cópia do que valia quando ele nasceu (mudar a regra depois não muda o que já anda)
CREATE TABLE etapas_aprovacao (
  proposal_id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  origem TEXT NOT NULL CHECK (origem IN ('regra', 'avulso', 'nenhum')),
  regra_id TEXT,
  fluxo TEXT NOT NULL,
  pedido_por TEXT,
  etapa INTEGER NOT NULL DEFAULT 0,
  estado TEXT NOT NULL CHECK (estado IN ('aberto', 'aprovado', 'recusado')),
  etapa_desde TEXT NOT NULL,
  lembrado INTEGER NOT NULL DEFAULT 0,
  subiu INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);
CREATE INDEX etapas_aprovacao_aberto ON etapas_aprovacao (workspace_id, estado);

-- cada voto: quem, por onde e quando (o registro exportável)
CREATE TABLE votos_aprovacao (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  proposal_id TEXT NOT NULL,
  etapa INTEGER NOT NULL,
  user_id TEXT NOT NULL,
  voto TEXT NOT NULL CHECK (voto IN ('aprova', 'recusa')),
  canal TEXT NOT NULL,
  comentario TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX votos_aprovacao_cartao ON votos_aprovacao (proposal_id, etapa);

-- ausência marcada (férias): quem substitui e até quando
CREATE TABLE ausencias_aprovacao (
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  ate TEXT NOT NULL,
  substituto TEXT NOT NULL,
  PRIMARY KEY (workspace_id, user_id)
);
