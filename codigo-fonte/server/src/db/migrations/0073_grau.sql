-- rc.51: a classe de grau máximo (shared/grau.ts: pagamento, senha, apagar de vez) em cada ação nas contas conectadas,
-- marcada pelo catálogo do conector (nunca pelo agente). O cartão, os fluxos de aprovação por classe e o registro leem daqui.
ALTER TABLE conexao_acoes ADD COLUMN grau TEXT;
