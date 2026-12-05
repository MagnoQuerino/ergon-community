-- rc.55: capilaridade. Conversa particular entre duas pessoas e cartões compartilhados com qualquer conteúdo do órgão.

-- Conversa particular: uma sala (sala = 1) de duas pessoas, sem agente, uma só por dupla (o id sai da dupla e do
-- workspace, igual nos dois aparelhos). oculta_em: a pessoa daqui tirou da lista (só aqui; mensagem nova traz de volta).
ALTER TABLE conversations ADD COLUMN particular INTEGER NOT NULL DEFAULT 0;
ALTER TABLE conversations ADD COLUMN oculta_em TEXT;
CREATE INDEX conversations_particulares ON conversations(workspace_id, particular) WHERE particular = 1;

-- O cartão compartilhado numa mensagem (JSON cifrado: o conteúdo como estava, montado pelo aparelho de quem compartilhou)
-- e a versão dele (o cartão vivo muda quando o original muda; retirado, fica só a marca).
ALTER TABLE messages ADD COLUMN cartao TEXT;
ALTER TABLE messages ADD COLUMN cartao_at TEXT;
-- Ajuste de rotina proposto por um agente na sala (JSON cifrado: rotina, nome, texto) e quando o dono aplicou aqui.
ALTER TABLE messages ADD COLUMN ajuste TEXT;
ALTER TABLE messages ADD COLUMN ajuste_aplicado_em TEXT;

-- Os cartões que nasceram aqui e seguem vivos: o aparelho de quem compartilhou confere o original e atualiza o cartão.
-- extra: o que mais identifica o original (a conversa das mensagens, a sala da decisão). parado_em: retirado ou o
-- original sumiu (o cartão fica como estava).
CREATE TABLE cartoes_vivos (
  message_id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  tipo TEXT NOT NULL,
  ref TEXT NOT NULL,
  extra TEXT,
  por_user_id TEXT NOT NULL,
  hash TEXT NOT NULL,
  created_at TEXT NOT NULL,
  conferido_em TEXT,
  parado_em TEXT
);
CREATE INDEX cartoes_vivos_ref ON cartoes_vivos(workspace_id, tipo, ref);
