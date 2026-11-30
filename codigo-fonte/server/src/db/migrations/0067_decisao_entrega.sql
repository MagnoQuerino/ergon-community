-- rc.50 (item 1): uma decisão, uma retomada. A decisão de um cartão chegava duas vezes ao agente quando a pessoa decidia
-- perto do fim do prazo do motor: o turno que esperava buscava o resultado e respondia, e o Ergon (achando que o motor já
-- não esperava) abria também uma continuação, que respondia de novo (relato de 22/11). Quem leva a decisão ao agente fica
-- registrado aqui: o turno ('turno') ou a continuação ('continuacao'); 'pendente' = o turno ainda anda e pode buscar.
CREATE TABLE decisao_entrega (
  proposal_id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  run_id TEXT,
  estado TEXT NOT NULL CHECK (estado IN ('pendente', 'turno', 'continuacao')),
  -- o aviso que a continuação entrega (cifrado; só enquanto pendente)
  aviso TEXT,
  user_id TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX decisao_entrega_run ON decisao_entrega (run_id, estado);
