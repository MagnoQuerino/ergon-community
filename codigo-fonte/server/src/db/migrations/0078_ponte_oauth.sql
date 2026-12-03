-- rc.51 (simbiose, onda 3, frente G): OAuth 2.1 local na porta da ponte (PKCE, registro dinâmico de cliente). Autorizar
-- um aplicativo é parear uma ponte: o token aparece em Conexões › Pontes e se revoga como qualquer outra.
CREATE TABLE oauth_clientes (
  client_id TEXT PRIMARY KEY,
  nome TEXT NOT NULL,
  redirect_uris TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE TABLE oauth_codigos (
  codigo_hash TEXT PRIMARY KEY,
  client_id TEXT NOT NULL,
  redirect_uri TEXT NOT NULL,
  desafio TEXT NOT NULL,
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  expira_em TEXT NOT NULL,
  usado_em TEXT
);
CREATE TABLE oauth_renovacao (
  token_hash TEXT PRIMARY KEY,
  ponte_id TEXT NOT NULL,
  client_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  revogado_em TEXT
);
CREATE INDEX oauth_renovacao_ponte ON oauth_renovacao (ponte_id);
