-- rc.50 (itens 4 e 7): trabalho contínuo e revisão configuráveis. Cada comando diz o que se olha (alvo), quanto contexto vai,
-- quem executa (um agente, ou um conselho de revisores) e quando avisar. A orientação não vira mais mensagem da pessoa:
-- o resultado volta como mensagem de quem executou, marcada com o comando (messages.comando).
ALTER TABLE comandos ADD COLUMN alvo_tipo TEXT;
ALTER TABLE comandos ADD COLUMN alvo_ref TEXT;
ALTER TABLE comandos ADD COLUMN contexto INTEGER;
ALTER TABLE comandos ADD COLUMN executor_id TEXT;
ALTER TABLE comandos ADD COLUMN conselho INTEGER NOT NULL DEFAULT 0;
ALTER TABLE comandos ADD COLUMN avisar TEXT;
ALTER TABLE comandos ADD COLUMN veredito TEXT;

-- a marca do comando numa mensagem: { cmd, tipo, rodada, total, quem, veredito }
ALTER TABLE messages ADD COLUMN comando TEXT;

-- "Meus papéis": cada pessoa escolhe quem revisa, checa e repete por ela (um agente; sem escolha, a função decide)
CREATE TABLE meus_papeis (
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  papel TEXT NOT NULL CHECK (papel IN ('revisor', 'checador', 'repetidor')),
  agent_id TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (workspace_id, user_id, papel)
);
