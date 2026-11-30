-- rc.50 (item 5): o perfil de voz de cada agente (shared/vozes.ts, PerfilVoz em JSON): gênero, voz-base, mistura e ritmo.
-- Vazio: o Ergon escolhe na primeira fala (a da equipe de partida pelo personagem; os outros, uma que ninguém usa).
ALTER TABLE agents ADD COLUMN voz TEXT;
