-- rc.51 (simbiose, onda 2, frente B): webhooks de saída das pontes (n8n, Node-RED, Zapier, Make, Home Assistant). Cada
-- evento da pessoa vai assinado (HMAC-SHA256 com carimbo de hora), com reenvio e recuo; depois de falhas seguidas, o
-- webhook desliga sozinho e a pessoa é avisada no app. Configurado só no app (Conexões › Pontes).
CREATE TABLE ponte_webhooks (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  ponte_id TEXT NOT NULL,
  url TEXT NOT NULL,
  -- o segredo da assinatura (cifrado); mostrado uma vez, ao criar
  segredo TEXT NOT NULL,
  -- os tipos de evento que vão (JSON; vazio = todos)
  eventos TEXT NOT NULL DEFAULT '[]',
  ativo INTEGER NOT NULL DEFAULT 1,
  -- o último evento entregue (ponte_eventos.id) e o reenvio
  cursor INTEGER NOT NULL DEFAULT 0,
  falhas INTEGER NOT NULL DEFAULT 0,
  proxima_em TEXT,
  ultimo_erro TEXT,
  ultima_entrega TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX ponte_webhooks_ponte ON ponte_webhooks (ponte_id);
