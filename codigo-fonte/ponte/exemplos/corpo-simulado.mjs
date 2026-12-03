#!/usr/bin/env node
// Exemplo: um corpo simulado. Um bot num mapa de texto que segue, coleta e defende — com a mente no Ergon.
// O reflexo (andar no mapa) é daqui; a decisão (o que fazer) é do agente encarnado.
//   ERGON_PONTE=http://127.0.0.1:8788 ERGON_TOKEN=ergp_… node corpo-simulado.mjs [agente]
import { Ponte } from '../sdk/js/ergon-ponte.mjs';

const ponte = new Ponte(process.env.ERGON_PONTE ?? 'http://127.0.0.1:8788', process.env.ERGON_TOKEN ?? '');
const mundo = { bot: [5, 5], jogador: [8, 3], madeira: 0, portao: 'fechado' };
const mapa = () => {
  const linhas = [];
  for (let y = 0; y < 10; y++) {
    let l = '';
    for (let x = 0; x < 16; x++) l += mundo.bot[0] === x && mundo.bot[1] === y ? 'B' : mundo.jogador[0] === x && mundo.jogador[1] === y ? 'J' : x === 15 && y === 0 ? 'P' : '.';
    linhas.push(l);
  }
  return `${linhas.join('\n')}\nmadeira: ${mundo.madeira} · portão: ${mundo.portao}`;
};
await ponte.declararFerramentas([
  { nome: 'olhar', descricao: 'o que está em volta (o mapa)', classe: 'leitura' },
  { nome: 'seguir', descricao: 'vai até o jogador', classe: 'escrita' },
  { nome: 'coletar', descricao: 'coleta madeira', parametros: { type: 'object', properties: { quantidade: { type: 'integer', minimum: 1, maximum: 10 } } }, classe: 'escrita' },
  { nome: 'defender', descricao: 'fecha e guarda o portão (P)', classe: 'escrita' },
]);
await ponte.encarnar(process.argv[2] ?? 'Hipátia');
console.log(mapa());
// a cada 20 s, algo acontece no mundo; um ataque é relevante (acorda a mente)
setInterval(() => {
  mundo.jogador = [Math.floor(Math.random() * 16), Math.floor(Math.random() * 10)];
  const ataque = Math.random() < 0.3;
  void ponte.eventoDoCorpo(ataque ? 'atacado' : 'jogador_andou', { texto: ataque ? 'um zumbi no portão norte' : `jogador em ${mundo.jogador}`, relevante: ataque });
}, 20_000);
await ponte.atenderCorpo(async (ferramenta, a) => {
  if (ferramenta === 'olhar') return { mapa: mapa() };
  if (ferramenta === 'seguir') { mundo.bot = [...mundo.jogador]; }
  else if (ferramenta === 'coletar') { mundo.madeira += Math.min(10, Number(a.quantidade ?? 1)); }
  else if (ferramenta === 'defender') { mundo.bot = [15, 0]; mundo.portao = 'guardado'; }
  else throw new Error(`não sei ${ferramenta}`);
  console.log(`\n${ferramenta}\n${mapa()}`);
  return { ok: true, bot: mundo.bot, madeira: mundo.madeira, portao: mundo.portao };
}, { aoEvento: (e) => { if (e.tipo === 'agente.disse') console.log(`\n${e.dados.agente.nome}: ${e.dados.texto}`); } });
