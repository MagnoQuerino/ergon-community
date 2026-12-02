-- rc.51 (simbiose, onda 2, frente C): as permissões pela ponte. Usar pela ponte é usar o app; o grau máximo (pagamento,
-- senha, apagar de vez) sai com o PIN digitado ou, na ponte "Sem PIN", só com o pedido; a gestão da segurança fica no app.

-- 5 erros de PIN seguidos trancam o grau máximo daquela ponte até a pessoa destrancar no app
ALTER TABLE pontes ADD COLUMN pin_erros INTEGER NOT NULL DEFAULT 0;
ALTER TABLE pontes ADD COLUMN grau_trancado_em TEXT;
-- "Sem PIN" confirmado no app, com a senha e a frase de consentimento (quando e por quem)
ALTER TABLE pontes ADD COLUMN sem_pin_confirmado_em TEXT;
-- as faces que esta ponte usa (rest e eventos ligadas; websocket, mcp, openai e webhooks ligam no app)
ALTER TABLE pontes ADD COLUMN faces TEXT NOT NULL DEFAULT '["rest","eventos"]';

-- o PIN da pessoa (um para todas as pontes dela no workspace): o sal e a chave derivada por scrypt, cifrada. O PIN em si
-- nunca é guardado nem trafega: a ponte prova que o conhece respondendo a um desafio (HMAC com a chave derivada)
CREATE TABLE ponte_pin (
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  sal TEXT NOT NULL,
  chave TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (workspace_id, user_id)
);

-- "bloquear sistema": trava o Ergon para aquela pessoa (app, pontes, canais) até ela entrar de novo no app com a senha.
-- Não para nada em andamento (rotinas e cards da equipe seguem)
CREATE TABLE bloqueios_pessoa (
  user_id TEXT PRIMARY KEY,
  workspace_id TEXT,
  origem TEXT NOT NULL,
  bloqueado_em TEXT NOT NULL
);

-- os comandos de segurança que a pessoa criou ("Jarvis, protocolo zero"), além de "Ergon, bloquear sistema" e
-- "<coordenador>, bloquear sistema", que valem sempre
CREATE TABLE comandos_seguranca (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  frase TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX comandos_seguranca_pessoa ON comandos_seguranca (user_id);
