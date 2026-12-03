-- rc.50 (item 3): o nível de aprovações. O padrão das instalações novas é "livre" (services/nivel-aprovacoes.ts); quem já
-- usa o Ergon fica no comportamento de antes ("equilibrado") e recebe a oferta do Livre na tela: não mudamos as travas de
-- ninguém sem ela saber.
INSERT OR IGNORE INTO workspace_settings (workspace_id, key, value, updated_at)
  SELECT id, 'aprovacoes.nivel', 'equilibrado', strftime('%Y-%m-%dT%H:%M:%fZ', 'now') FROM workspaces;
