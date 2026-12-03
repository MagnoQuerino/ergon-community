-- rc.51 (Livre ampliado, §1.2): a execução de rotina (ou o trabalho) que fez a mudança sozinha, pela gestão. A tela da
-- rotina mostra o que cada execução fez sem cartão, com Desfazer onde houver.
ALTER TABLE desfazer_acoes ADD COLUMN run_id TEXT;
CREATE INDEX desfazer_run ON desfazer_acoes (run_id);
