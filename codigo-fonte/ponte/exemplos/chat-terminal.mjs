#!/usr/bin/env node
// Exemplo: conversar com a equipe pelo terminal.
//   ERGON_PONTE=http://127.0.0.1:8788 ERGON_TOKEN=ergp_… node chat-terminal.mjs
//   (sem token: node chat-terminal.mjs parear ABCD-2345   → mostra o token para guardar)
import readline from 'node:readline/promises';
import { Ponte } from '../sdk/js/ergon-ponte.mjs';

const endereco = process.env.ERGON_PONTE ?? 'http://127.0.0.1:8788';
if (process.argv[2] === 'parear') {
  const { token } = await Ponte.parear(endereco, process.argv[3] ?? '', { nome: 'Terminal', tipo: 'outro' });
  console.log(`Token (guarde em ERGON_TOKEN): ${token}`);
  process.exit(0);
}
const ponte = new Ponte(endereco, process.env.ERGON_TOKEN ?? '');
const eu = await ponte.eu();
console.log(`Conectado como ${eu.pessoa.nome}. Escreva e Enter; "sair" para sair.`);
const parar = new AbortController();
(async () => {
  for await (const e of ponte.eventos({ sinal: parar.signal })) {
    if (e.tipo === 'agente.disse' || e.tipo === 'agente.iniciativa') console.log(`\n${e.dados.agente.nome}: ${e.dados.texto}\n> `);
    if (e.tipo === 'aprovacao.pedida') console.log(`\n[Aguardando você] ${e.dados.titulo}\n> `);
  }
})().catch((x) => console.error(x.message));
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
for (;;) {
  const linha = (await rl.question('> ')).trim();
  if (linha === 'sair') break;
  if (!linha) continue;
  const r = await ponte.falar(linha).catch((x) => ({ erro: x.message }));
  if (r.erro) console.log(`Erro: ${r.erro}`);
  if (r.bloqueado) { console.log(r.mensagem); break; }
}
parar.abort(); rl.close();
