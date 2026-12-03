-- rc.51 (padronização, pontos 1 e 11): o aviso do sistema na conversa passa a levar um código com os valores
-- ({ c, v }, cifrado como o conteúdo): a tela escreve a frase no idioma dela; o conteúdo continua com o texto em
-- português, para quem lê sem a tela (os canais, a cópia na nuvem, o histórico que vai ao agente) e para as
-- mensagens de antes, que seguem aparecendo como texto.
ALTER TABLE messages ADD COLUMN aviso TEXT;

-- Salas: o que foi decidido, fixado no alto da sala (uma mensagem marcada como decisão por quem está nela).
CREATE TABLE salas_decisoes (
  conversation_id TEXT NOT NULL,
  message_id TEXT NOT NULL,
  workspace_id TEXT NOT NULL REFERENCES workspaces(id),
  por_chave TEXT NOT NULL,
  por_nome TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (conversation_id, message_id)
);
CREATE INDEX salas_decisoes_ws ON salas_decisoes (workspace_id);
