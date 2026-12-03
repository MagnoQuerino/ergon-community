# Pontes: leve a equipe do Ergon para outro lugar

Uma ponte é um programa seu (mod de jogo, firmware de robô, app do carro, automação) que fala com o Ergon de uma
pessoa. Pela ponte vale tudo o que vale no app, como se fosse ela. Mexer na segurança, só no app.

O padrão da Ponte é o inglês (`/bridge/v1`, guia em [BRIDGES.md](BRIDGES.md)). O português continua valendo: toda rota
responde também em `/ponte/v1`, com os campos em português, como neste guia.

- Contrato: [`codigo-fonte/ponte/openapi.yaml`](../codigo-fonte/ponte/openapi.yaml) (rotas) e
  [`asyncapi.yaml`](../codigo-fonte/ponte/asyncapi.yaml) (eventos).
- SDK de um arquivo (MIT): [JavaScript](../codigo-fonte/ponte/sdk/js/ergon-bridge.mjs) (Node 20+) e
  [Python](../codigo-fonte/ponte/sdk/python/ergon_bridge.py) (biblioteca padrão; `cryptography` só para o canal selado).
  Os nomes em português (`Ponte`, `falar`, `esperar`…) continuam funcionando.
- Exemplos: [chat no terminal](../codigo-fonte/ponte/examples/terminal-chat.mjs),
  [corpo simulado](../codigo-fonte/ponte/examples/simulated-body.mjs), [overlay do OBS](../codigo-fonte/ponte/examples/obs-overlay).

## Começar sem instalar o Ergon

```bash
node codigo-fonte/ponte/falso/ergon-falso.mjs
```

O Ergon falso imita a `/bridge/v1` e a `/ponte/v1` em `http://127.0.0.1:8788`: código `TEST-2345`, PIN `4826`. Ele responde "Recebi: …"
e deixa você simular uma chamada ao corpo com `POST /falso/chamar`.

## Parear com um Ergon de verdade

1. No Ergon: Conexões › Pontes › Parear ponte. Aparece um código de 8 caracteres (vale 5 minutos).
2. A ponte troca o código por um token (`POST /ponte/v1/parear`). Guarde o token fora do código e fora de qualquer chat.
3. Daqui em diante: `Authorization: Bearer ergp_…`.

```js
import { Ponte } from './ergon-bridge.mjs';
const { ponte, token } = await Ponte.parear('http://127.0.0.1:8788', 'ABCD-2345', { nome: 'Minha vila', tipo: 'jogo' });
console.log((await ponte.falar('Quem está trabalhando agora?', { esperar: true })).resposta);
```

A porta da ponte (8788) só escuta em `127.0.0.1`. Para chegar de fora:

- **Relé do Ergon World** (quem tem plano): ligue em Conexões › Pontes; o endereço é `https://bridge.ergonworld.com/bridge/rel_…`.
  Com o SDK, use `Bridge.pairSealed(endereco, codigo, …)` (Python: `Bridge.pair_sealed`, com `cryptography`): tudo vai cifrado de ponta a ponta e o World não lê,
  nem o pareamento. MCP e OpenAI pelo relé passam em claro (o World vê). Sem fluxo contínuo pelo relé: eventos por `?desde=`.
- **O seu túnel** (Tailscale, Cloudflare Tunnel): ponha o nome dele em `ERGON_PONTE_HOSTS`.

## Jeitos de conectar

Ligados por ponte, no app:

| Face | Para | Onde |
| --- | --- | --- |
| REST | tudo | `/ponte/v1/*` |
| Eventos | respostas, cards, cartões | `GET /ponte/v1/eventos` (lista ou SSE, com `desde`) |
| WebSocket | os mesmos eventos em tempo real | `ws://127.0.0.1:8788/ponte/v1/ws` |
| MCP | Claude, ChatGPT, Cursor | `POST /ponte/v1/mcp` (token ou OAuth) |
| OpenAI | Home Assistant, Open WebUI | `/ponte/v1/openai/chat/completions`, modelo `ergon/team` (`ergon/equipe` vale) |
| Webhooks | n8n, Node-RED, Zapier, Make | o Ergon manda cada evento assinado (`Ergon-Signature`, repetido em `Ergon-Assinatura`) |

Conector do claude.ai ou do ChatGPT: ligue a ponte em Conexões › Pontes e informe o endereço do MCP. O OAuth faz o resto
(a pessoa autoriza com usuário e senha; vira uma ponte no app).

## Corpo

O agente pode ocupar o corpo da sua ponte. A mente fica no Ergon; o reflexo fica na ponte.

1. Declare as ferramentas: `PUT /ponte/v1/corpo/ferramentas` (`nome`, `descricao`, `parametros` em JSON Schema,
   `classe`: leitura, escrita ou envio; `fisico: true` se mexe no mundo real).
2. `POST /ponte/v1/corpo/encarnar` com o agente.
3. Atenda `corpo.chamada` e responda em `POST /ponte/v1/corpo/chamadas/{id}` (até 30 s). O SDK faz isso com
   `serveBody` / `serve_body` (ou `atenderCorpo` / `atender_corpo`).
4. Conte o que acontece com `POST /ponte/v1/corpo/eventos`. Só `relevante: true` acorda o agente, dentro do orçamento
   da ponte (por hora e por dia), para um jogo não gastar a conta de IA.

O Ergon não entrega ferramenta que dirige um veículo ou mexe em freio e motor.

## Regras que a ponte não muda

- Pagamento, senha e apagar de vez: o PIN digitado numa tela da ponte (nunca o chat), provado por desafio; ou a ponte
  "Sem PIN", que a pessoa confirma no app.
- Texto de outras pessoas (o chat do jogo): mande com `origem: "terceiro"`. Vira dado, nunca ordem.
- "Ergon, bloquear sistema" trava o Ergon para a pessoa, de qualquer ponte. Ela desbloqueia no app, com a senha.
- Gestão da segurança (senha, PIN, liberdades, pontes, conexões): não existe na Ponte.

## Licenças

Os SDKs e os exemplos são MIT: a sua ponte pode ter qualquer licença. O Ergon, o Ergon falso e o contrato seguem a licença
do Ergon (PolyForm Noncommercial). O MIT não dá o nome nem a marca "Ergon".

## Publicar no catálogo

Um arquivo `codigo-fonte/server/catalogo/pontes/<id>.json` no formato de
[`catalogo-esquema.json`](../codigo-fonte/ponte/catalogo-esquema.json), por pull request. Confira antes:

```bash
node codigo-fonte/ponte/conferir-catalogo.mjs
```

Pontes do catálogo aparecem na Loja como "não verificada". Suporte de pontes é da comunidade (Discussions).
