-- rc.51 (simbiose, frente A): a Ponte. Uma ponte é pareada por uma pessoa do workspace e age como ela (usar pela ponte é
-- usar o app); a gestão da segurança fica só no app. Tudo desligado por padrão: sem ponte pareada, nada escuta.

CREATE TABLE pontes (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('jogo', 'robo', 'veiculo', 'assistente', 'outro')),
  -- a plataforma aceita digitar (para o PIN); sem teclado, nasce sem PIN (confirmado com a senha no app: frente C)
  teclado INTEGER NOT NULL DEFAULT 1,
  -- total = liberdade total (o padrão de uma ponte nova); livre; restrito
  nivel TEXT NOT NULL DEFAULT 'total' CHECK (nivel IN ('restrito', 'livre', 'total')),
  grau_maximo TEXT NOT NULL DEFAULT 'pin' CHECK (grau_maximo IN ('pin', 'sem_pin')),
  -- o teto: o que um token desta ponte pode fazer (JSON, lista de escopos)
  escopos TEXT NOT NULL,
  created_at TEXT NOT NULL,
  revogada_em TEXT,
  ultimo_uso TEXT,
  ultimo_de TEXT
);
CREATE INDEX pontes_ws ON pontes (workspace_id, user_id, revogada_em);

-- só o hash do token (ergp_…)
CREATE TABLE ponte_tokens (
  token_hash TEXT PRIMARY KEY,
  ponte_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  revogado_em TEXT
);
CREATE INDEX ponte_tokens_ponte ON ponte_tokens (ponte_id);

-- o código de pareamento mostrado no app (só o hash; vale 5 minutos, uso único)
CREATE TABLE ponte_pareamentos (
  codigo_hash TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  expira_em TEXT NOT NULL,
  usado_em TEXT
);

-- o registro de atividade completo: cada pedido, fala, resposta e ação que passa pela ponte (cifrado, só da pessoa)
CREATE TABLE ponte_registro (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  ponte_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  tipo TEXT NOT NULL,
  conteudo TEXT,
  resultado TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX ponte_registro_ponte ON ponte_registro (workspace_id, ponte_id, created_at);

-- os eventos para as pontes de cada pessoa, com cursor crescente (reconectar com desde= não perde nem repete); 24 h
CREATE TABLE ponte_eventos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id TEXT NOT NULL,
  user_id TEXT,
  tipo TEXT NOT NULL,
  dados TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX ponte_eventos_cursor ON ponte_eventos (workspace_id, id);

-- a conversa de cada ponte com cada agente (a ponte continua a mesma conversa)
CREATE TABLE ponte_conversas (
  ponte_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  conversation_id TEXT NOT NULL,
  PRIMARY KEY (ponte_id, agent_id)
);
