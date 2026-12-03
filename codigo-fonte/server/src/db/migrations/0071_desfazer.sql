-- rc.50 (item 8): Ctrl+Z desfaz ações do Ergon. Uma pilha por pessoa, por 24 h: a rota que mudou, o antes e o depois
-- (o que a pessoa fez na tela e o que um agente fez a pedido dela, pela gestão). Desfazer roda a mesma rota com o
-- "antes" (as mesmas validações); refazer, com o "depois". Envio de e-mail ou mensagem nunca entra (não tem volta).
CREATE TABLE desfazer_acoes (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  metodo TEXT NOT NULL,
  rota TEXT NOT NULL,
  alvo_tipo TEXT NOT NULL,
  alvo_nome TEXT,
  antes TEXT NOT NULL,
  depois TEXT NOT NULL,
  estado TEXT NOT NULL CHECK (estado IN ('feito', 'desfeito')),
  created_at TEXT NOT NULL,
  mudou_em TEXT NOT NULL
);
CREATE INDEX desfazer_pessoa ON desfazer_acoes (workspace_id, user_id, estado, mudou_em);
