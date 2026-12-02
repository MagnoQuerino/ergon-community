# Suporte e integridade

Princípio: **a assinatura é sempre suportada; o app modificado, não.** Cobrança, conta, Sync, Jobs e Ergon AI são do
Ergon, rode o cliente que rodar. O app modificado e as pontes são da comunidade (Discussions).

## Selo da build (Ajuda › Esta instalação)

Cada versão oficial sai com `build-manifesto.json` na raiz da imagem: a soma SHA-256 de cada arquivo do app (`shared/`,
`server/src/`, `server/catalogo/`, `server/assets/`, `web/dist/` e os `package.json`) e uma assinatura Ed25519 da
release. Ao abrir, o app confere a si mesmo e mostra:

- **Build oficial ✓** — assinatura de uma chave conhecida e todos os arquivos batem;
- **Build modificada** — algum arquivo diferente, a mais ou faltando (a Ajuda lista até 20), ou assinatura que não confere;
- **Sem verificação** — sem manifesto (montada em casa) ou o app sem chave pública.

O selo serve para a triagem do suporte, **não para segurança**: um app modificado pode mentir sobre si mesmo. Nada no
World decide permissão, preço ou saldo por ele.

### Chave da release (uma vez, pelo responsável pela release)

```bash
node codigo-fonte/scripts/chave-da-build.mjs ~/ergon-build.pem
```

1. Ponha o conteúdo de `~/ergon-build.pem` no segredo `ERGON_BUILD_SIGNING_KEY` do repositório no GitHub e guarde o
   arquivo offline (fora do computador do dia a dia).
2. Cole a linha impressa em `BUILD_KEYS`, em `codigo-fonte/server/src/services/build.ts`.

Sem o segredo, a imagem sai sem manifesto ("Sem verificação"); sem a chave pública no app, nunca aparece "oficial".

## Cabeçalho `Ergon-Client`

Toda chamada ao World leva, só para estatística e suporte:

```
Ergon-Client: community/1.1.0-rc.51; build=oficial; pontes=2; liberdade_total=0; modo_limpo=0
```

O World não muda comportamento por ele.

## Modo limpo ("Testar sem pontes e mods")

Botão em Ajuda › Esta instalação (só a pessoa dona, pela tela) ou na partida com `ERGON_MODO_LIMPO=1`. Enquanto ligado,
**sem apagar nada**:

- as pontes param (a Ponte responde 503 `modo_limpo`; não pareia);
- pacotes não verificados (tema, efeitos, bichinhos, aparência) deixam de ser aplicados;
- competências enviadas ou da Loja saem dos agentes (ficam as de fábrica e as do Treinar);
- aplicativos conectados pela própria pessoa (MCP próprio) ficam bloqueados no motor;
- liberdade total (acesso total da equipe e o computador em "total") volta a pedir a cada ação.

Desligar devolve tudo como estava. O suporte pergunta: "reproduz no modo limpo?". Se reproduz, é nosso.

## Política de suporte

Suporte técnico para a build oficial, ou para problema que reproduz no modo limpo. Pontes e forks recebem ajuda da
comunidade. Problema de cobrança e conta: sempre nosso. Os dados técnicos do relato (opcionais) levam `build`,
`pontesAtivas` e `modoLimpo`.
