-- rc.54: as decisões fixadas nas salas viajam entre os aparelhos dos membros (world/sync-salas.ts). Soltar uma decisão
-- deixa de apagar a linha: ela fica marcada (solta_em), para que o "soltei" também chegue aos outros aparelhos. `at` é
-- a última mudança (fixar ou soltar): entre dois aparelhos, vale a mais nova.
ALTER TABLE salas_decisoes ADD COLUMN solta_em TEXT;
ALTER TABLE salas_decisoes ADD COLUMN at TEXT;
UPDATE salas_decisoes SET at = created_at WHERE at IS NULL;
