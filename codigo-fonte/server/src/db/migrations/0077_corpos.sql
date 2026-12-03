-- rc.51 (simbiose, onda 3, frente D): corpos. Mente no Ergon, reflexo na ponte. A ponte declara as ferramentas do corpo
-- (seguir, defender, mover o braço), o agente encarnado usa, e o que acontece no corpo volta como evento.

-- o agente que ocupa o corpo desta ponte (um agente, um corpo por vez) e o orçamento de despertares por eventos do corpo
ALTER TABLE pontes ADD COLUMN corpo_agente TEXT;
ALTER TABLE pontes ADD COLUMN orcamento_hora INTEGER NOT NULL DEFAULT 30;
ALTER TABLE pontes ADD COLUMN orcamento_dia INTEGER NOT NULL DEFAULT 200;

-- as ferramentas do corpo, declaradas pela ponte; "sempre perguntar" é escolha da pessoa no app (desligado por padrão:
-- a liberdade é o padrão do Ergon, decisão de 02/12)
CREATE TABLE ponte_ferramentas (
  ponte_id TEXT NOT NULL,
  nome TEXT NOT NULL,
  descricao TEXT NOT NULL,
  parametros TEXT NOT NULL DEFAULT '{}',
  classe TEXT NOT NULL DEFAULT 'escrita' CHECK (classe IN ('leitura', 'escrita', 'envio')),
  fisico INTEGER NOT NULL DEFAULT 0,
  sempre_perguntar INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (ponte_id, nome)
);

-- cada chamada do agente a uma ferramenta do corpo (a ponte recebe pelo evento corpo.chamada e responde)
CREATE TABLE ponte_chamadas (
  id TEXT PRIMARY KEY,
  workspace_id TEXT NOT NULL,
  ponte_id TEXT NOT NULL,
  agent_id TEXT NOT NULL,
  ferramenta TEXT NOT NULL,
  argumentos TEXT,
  estado TEXT NOT NULL DEFAULT 'pendente' CHECK (estado IN ('pendente', 'feita', 'falhou', 'expirou')),
  resultado TEXT,
  created_at TEXT NOT NULL,
  respondida_em TEXT
);
CREATE INDEX ponte_chamadas_ponte ON ponte_chamadas (ponte_id, estado);
