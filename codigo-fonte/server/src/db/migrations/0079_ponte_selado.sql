-- rc.51 (simbiose, frente F): a chave do canal selado de cada ponte (pareada pelo relé com o SDK), cifrada. Com ela, o
-- relé do Ergon World só repassa bytes que não consegue ler.
ALTER TABLE pontes ADD COLUMN e2e_chave TEXT;
