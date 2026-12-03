-- rc.51 (Livre ampliado, §1.1): selo "veio de fora" no card criado depois de ler conteúdo de fora (de onde veio)
ALTER TABLE tasks ADD COLUMN de_fora TEXT;
