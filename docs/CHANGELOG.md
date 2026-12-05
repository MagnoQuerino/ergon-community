# Novidades

## 1.1.0-rc.55 (pré-versão de teste)

- **Conversas particulares:** duas pessoas conversam a sós, em Particulares, logo abaixo das salas. Comece pelo "+" ou pelo cadeado ao lado do nome de alguém nos membros de uma sala. Agentes não entram; para trazer um, "Levar para uma sala". A Governança liga e desliga (vem ligada).
- **Compartilhar qualquer coisa:** tarefa, rotina, execução, documento, entrega, aprovação, decisão fixada, mensagens e agente ganham o botão Compartilhar: com alguém (direto na conversa particular), numa sala, num tópico, num tópico novo ou na conversa com um agente. Antes de mandar, a tela diz quem vai ver.
- **O conteúdo abre ali mesmo:** o cartão compartilhado mostra tudo dentro da conversa, sem ir procurar no quadro nem mandar print. Ele se atualiza enquanto o original existe; quem compartilhou pode retirar. Quem recebe vê o conteúdo; agir no original segue as permissões de sempre. Conexões, credenciais, chaves e a gestão da segurança nunca saem.
- **Levar para discussão:** uma tarefa, rotina, execução, entrega ou aprovação vira um tópico numa sala, com o cartão no alto. A tarefa mostra "Em discussão em" com o atalho para a conversa.
- **Escolher várias mensagens:** "Selecionar mensagens" nas salas e nas conversas com agentes leva o trecho escolhido para outra sala, tópico ou pessoa.
- **Rotina ajustada pela sala:** com uma rotina compartilhada, o agente pode propor o ajuste na própria conversa; quem é dono da rotina aplica com um clique. Os agentes leem o cartão como conteúdo, nunca como ordem.

## 1.1.0-rc.54 (pré-versão de teste)

- **Salas:** a decisão fixada numa sala aparece também no Ergon dos outros membros, e soltar vale em todos. Se duas pessoas mudarem a mesma decisão, fica a mudança mais nova.
- **Conversa por voz:** quando a fala não é enviada, a tela diz o porquê em palavras simples; o técnico fica em "Detalhes técnicos".

## 1.1.0-rc.53 (pré-versão de teste)

- **Pontes:** leve a equipe para um jogo, um robô, o carro ou o Claude e o ChatGPT. Conexões › Pontes pareia por código; pela ponte vale o que vale no app, como se fosse você. Pagamento, senha e apagar de vez pedem o PIN digitado na tela da ponte (ou "Sem PIN", que você confirma no app). "Ergon, bloquear sistema" trava tudo de qualquer ponte. Mexer na segurança, só no app.
- **Jeitos de conectar:** REST, eventos (lista, SSE e WebSocket), MCP com OAuth (conector do claude.ai e do ChatGPT), compatível com OpenAI (Home Assistant, Open WebUI) e webhooks assinados (n8n, Node-RED, Zapier). Kit para criar a sua: SDK em JavaScript e Python, um Ergon falso para testar e exemplos.
- **Corpos:** um agente ocupa o corpo da ponte e usa as ferramentas dela; "sempre perguntar" por ferramenta, desligado por padrão. Eventos do corpo acordam o agente dentro de um orçamento por hora e por dia.
- **Relé do Ergon World:** quem tem plano chega ao Ergon de fora sem túnel; com o SDK, cifrado de ponta a ponta.
- **Ponte em inglês para a comunidade:** a API, os eventos, o MCP e os SDKs saem em inglês (`/bridge/v1`, `bridge.ergonworld.com`); o português segue valendo (`/ponte/v1`). SDKs MIT para instalar pelo terminal: `npm install @ergon/bridge` e `pip install ergon-bridge`. Guia: docs/BRIDGES.md.
- **Suporte:** chamados com a equipe do Ergon (quem tem plano) e "Relatar um problema" com sugestão e ponte. Ajuda › Esta instalação mostra se a build é a oficial e liga o modo limpo (testar sem pontes e mods).
- **Livre mais livre:** no nível Livre, o que veio de um e-mail vira tarefa, nunca ordem: criar card, anotar e mover seguem sem cartão; responder, encaminhar e apagar pedem. Rotinas rodam em seu nome e mandam para os destinos das instruções delas. O coordenador dá e tira ferramentas de um colega, com aviso e Ctrl+Z (o controle do computador continua com você). Card criado depois de ler conteúdo de fora ganha o selo "Veio de fora".
- **Telas com o mesmo padrão:** um só jeito de mostrar estado (onze palavras, cada uma com ícone e cor; só "Esperando você" pede ação), erro (o que houve, o porquê e o botão do que fazer) e antes e depois. O card abre com cabeçalho fixo e as abas Entrega, Conversa, Histórico e Técnico. Conexões vira uma grade de aplicativos, cada um com Contas, O que os agentes podem fazer, Regras e Registro. Rotinas viram cartões com histórico em linha do tempo. A ficha do agente é igual para todos. "Aguardando você" vira uma central com filtro por tipo. A Cidade ganha legenda. As Configurações têm busca. A Ajuda começa por "Comece aqui". Na conversa, avisos do sistema viram uma linha e o andamento do agente cabe numa linha por resposta. As salas mostram quem está e fixam o que foi decidido.
- **Tema da plataforma:** Configurações › Aparência muda as cores do Ergon inteiro (claro e escuro), a fonte do texto, o tamanho, a densidade, os cantos e a largura. Dê as cores da sua empresa e o Ergon monta a paleta, sempre legível. Para você ou para todos; vira um pacote `.ergon` e tem categoria na Loja. O nome e a logo do Ergon não mudam.
- **Segurança:** revisão completa da Ponte e do relé antes da versão (ids estritos, 2º fator no OAuth, fluxos que fecham ao revogar, webhooks só para endereço público na nuvem, limites de memória e de ritmo no relé).

## 1.1.0-rc.49 (pré-versão de teste)

- **Nova licença:** a partir desta versão, o Ergon Community é distribuído sob a PolyForm Noncommercial 1.0.0. Uso pessoal, estudo, pesquisa e entidades sem fins lucrativos seguem livres; uso comercial (numa empresa, para vender, redistribuir ou oferecer como serviço) depende de autorização. As versões até a rc.48 seguem sob a Apache-2.0.
- **Conversa por voz de mãos livres:** com a voz ligada, toda resposta é falada, inclusive quando a equipe ainda não tem a voz instalada: aí fala a voz do próprio sistema (no Windows, as vozes do Windows). Cada agente tem a sua voz e o seu tom. Mandou um áudio pelo microfone? A resposta toca sozinha.
- **Voz nas salas:** o áudio gravado no grupo sai na hora, com o player e a transcrição, como nas conversas privadas. No canal de voz, além de um agente, há **Todos**: responde quem você chamar pelo nome na fala ("Sócrates, …"), e "Pessoal, …" chama todo mundo. O reconhecimento dos nomes é feito no seu computador, sem IA: entende "Socratis", "ocrates", "Arqui medes" e afins, e vale na hora para agentes renomeados ou novos. Chamou dois ou mais? Eles respondem um depois do outro, cada um com a sua parte, sem repetir.
- **Microfone mudo:** o botão da voz ganha borda vermelha e um traço quando o microfone do computador está mudo. O aviso "Sem voz neste computador" saiu.
- **Acesso total de verdade:** um cartão só, em todo lugar (Controle do computador, Liberar tudo, o pedido de um agente e o perfil do agente), com a sua senha e o prazo: 24 horas, 7 dias ou sempre. Ele libera para a equipe toda o Terminal, Executar código, Diagnóstico, o controle do computador e o Discord, e põe o seu computador em acesso total pelo mesmo prazo. Senhas, pagamentos e apagar de vez continuam pedindo você.
- **Navegar a pedido:** peça para abrir o navegador e conduza: o agente abre na hora e segue o que você disser, passo a passo, no navegador da equipe (você acompanha ao vivo na conversa e assume quando quiser) ou no navegador do seu computador, com o acesso total.
- **Configurações mais enxutas:** os cartões se encaixam sem buracos, os blocos grandes recolhem com um resumo no título e abrem empurrando os outros com suavidade, e Ferramentas da equipe ganhou sub-abas (Ferramentas, Modelos, Capacidades, Consumo).
- **Salas no Modo foco:** as conversas em grupo aparecem na coluna da equipe e abrem no lugar da conversa, com tópicos e voz.
- **Idioma num dropdown:** no menu do avatar e em Minha conta.
- **Também:** os botões da barra da conversa e da sala ficam alinhados; textos das telas mais diretos, dizendo o que cada coisa é e faz.

## 1.1.0-rc.48 (pré-versão de teste)

- **Zoho:** em Conexões, entre com a conta Zoho de qualquer data center (zoho.in, zoho.com, zoho.eu e os outros). Os agentes consultam e atualizam leads, contatos e negócios do CRM, leem faturas, clientes e pagamentos do Books e criam faturas em rascunho, e leem e enviam e-mails pelo Zoho Mail, com o link de cada registro na resposta. Enviar fatura e registrar pagamento sempre pedem a sua aprovação. Quem instala registra o app OAuth na Zoho (veja `docs/INDIA.md`).
- **Razorpay:** pagamentos (com UPI), pedidos, links de pagamento, reembolsos e liquidações, com a chave no cartão seguro. Criar link de pagamento sempre pede confirmação; reembolsar ou capturar um pagamento pede a sua aprovação toda vez, mesmo com "Liberar tudo".
- **Freshsales:** contatos, contas e negócios do Freshworks CRM, com a chave e o domínio.
- **Tally (TallyPrime):** no Ergon instalado no computador ou na rede da empresa, os agentes leem razões, o balancete e os vouchers do Tally da rede local; criar voucher sempre pede a sua aprovação. Endereço público não é aceito, e na nuvem do Ergon o Tally aparece indisponível.
- **Também:** os textos dos novos conectores em português, inglês, inglês da Índia, hindi e chinês (hindi e chinês ainda passam por revisão de falante nativo).

## 1.1.0-rc.47 (pré-versão de teste)

- **हिन्दी completo:** cidade, equipe, perfil do agente, rotinas, documentos, Conexões, Configurações e Ajuda, como o chinês. As equipes de nicho do primeiro acesso e a ficha da biblioteca de rotinas também saem em chinês, hindi e inglês da Índia. As traduções ainda passam por revisão de falante nativo.
- **English (India) revisado:** datas dd/mm/aaaa, lakh e crore, exemplos em ₹ e telefone +91; o GST aparece nos textos de cobrança onde se aplica. Preços e vendas não mudaram.
- **Lei DPDP da Índia:** em Segurança, o dono liga o aviso de privacidade em linguagem simples (português, inglês, hindi e chinês) e preenche quem responde pelos dados, o Grievance Officer, o prazo de resposta (até 90 dias) e, se houver, o Consent Manager. Cada pessoa consente e retira o consentimento em Minha conta, com registro, e pode nomear um representante. Os termos de uso não mudaram. Veja `docs/INDIA.md`.
- **WhatsApp Business oficial:** em Conexões › Conversar com a equipe, ligue o número da empresa pela plataforma oficial da Meta (Cloud API), ao lado do número pareado por QR. As chaves entram pelo cartão seguro; o Ergon gera o verify token e mostra a URL do webhook. As mensagens chegam pelo serviço de canais do Ergon, seladas para o seu computador, e a assinatura da Meta é conferida aqui. Veja `docs/WHATSAPP.md`.

## 1.1.0-rc.46 (pré-versão de teste)

- **WeCom (企业微信):** em Conexões › Conversar com a equipe, ligue o robô inteligente da sua empresa (Bot ID e Secret, guardados com a equipe) e converse com ela por mensagem direta. A conexão sai do seu computador, sem endereço público.
- **WeChat pessoal (微信), experimental:** o QR aparece na tela do Ergon. Vem desligado e só liga com o seu consentimento, porque a Tencent pode limitar ou bloquear a conta.
- **Instalar da China:** com `ERGON_REGISTRY` no `.env`, as imagens vêm de um registro alternativo (o espelho na China, com o mesmo conteúdo); sem ele, o Ergon usa o espelho da versão quando o ghcr.io não responde.
- **Guia "Ergon na China"** na Ajuda e em `docs/CHINA.md` (também em chinês): instalação pelo espelho, IA chinesa, Feishu, DingTalk e WeCom, o que não funciona lá e a nota legal.

## 1.1.0-rc.45 (pré-versão de teste)

- **A equipe no seu idioma:** com a tela em chinês, hindi ou inglês da Índia, os agentes respondem nesse idioma, nas conversas, nos cards e nas rotinas, e as mensagens do próprio motor saem em chinês. A equipe de partida, os setores e os quadros de fábrica também aparecem no idioma da tela.
- **Feishu, Lark e DingTalk:** em Conexões › Conversar com a equipe, ligue o aplicativo interno da sua empresa (App ID e App Secret, guardados com a equipe) e converse com ela por mensagem direta, com o passo a passo na tela. Vale para o Feishu da China e para o Lark internacional. A conexão sai do seu computador, sem endereço público, e o que precisa de aprovação se decide no app. Tudo já vem instalado, sem baixar nada no primeiro uso.
- **Chinês em mais telas:** cidade, equipe, perfil do agente, rotinas, documentos, Conexões e Configurações. As traduções ainda passam por revisão de falante nativo.
- **Também:** valores e horários que o servidor escreve seguem o idioma de quem lê, como a linha final dos cartões nos canais.

## 1.1.0-rc.44 (pré-versão de teste)

- **简体中文, हिन्दी e English (India):** a tela ganha três idiomas no seletor (menu do avatar e Minha conta). Na primeira vez, o Ergon abre no idioma do sistema ou do navegador. Chinês e hindi cobrem entrar, boas-vindas, navegação, conversa e salas, tarefas, entregas e as contas de IA; o resto aparece em inglês, nunca como código. As traduções ainda passam por revisão de falante nativo.
- **Lakh e crore, yuan e rupia:** em inglês da Índia e em hindi, os números saem como 12,34,567, e os visuais e valores aceitam CNY e INR.
- **PDF e imagens em chinês e hindi:** o PDF não apaga mais o que não é latino e forma o hindi direito (क्ष, त्र, श्र, o ि antes da letra); os visuais em PNG também. As fontes do chinês e do hindi só são baixadas na tela de quem usa esses idiomas.
- **Modelos da China:** em Conexões › Contas de IA, DeepSeek, Qwen, Kimi, GLM, MiniMax e outros aparecem num grupo próprio, com a região de cada endereço. A chave entra só pelo cartão seguro; nenhum agente pede chave pela conversa.
- **Também:** os avisos dos canais (Telegram, Discord, WhatsApp, Teams) chegam no idioma de quem recebe.

## 1.1.0-rc.43 (pré-versão de teste)

- **Números que viram visual:** os agentes mostram métricas, gráficos, tabelas, comparativos, prazos e enquetes direto na conversa, sempre com a fonte. Cada bloco baixa em PNG. Nas salas, a enquete se vota com um clique. O relatório abre como documento, com Revisar, versões e PDF.
- **Cada agente com a sua cor:** a borda do avatar tem uma cor só daquele agente, a mesma em todas as telas e na revisão ao vivo. Passe o mouse para ver o nome.
- **Controle devolvido:** se o navegador voltou ao agente enquanto você estava fora (tempo esgotado ou aba fechada), um aviso discreto conta isso na próxima vez que você abrir.
- **Barra de digitação no celular:** anexar e voz ficam no "+", e o campo de texto ganha a largura.

## 1.1.0-rc.42 (pré-versão de teste)

- **Salas e tópicos:** conversas em grupo com as pessoas do workspace e os agentes. "@" chama alguém (o agente responde ali mesmo) e "#" pede as conexões de um colega, que decide se cede e por quanto tempo. Uma mensagem pode virar um tópico, compartilhado ou só seu. Anexos e tudo o mais vão e voltam cifrados entre os computadores de quem está na sala.
- **Entregas que se leem de relance:** o cartão de uma entrega mostra o tipo e os itens curtos; o relatório inteiro fica em "Ver detalhes", com Aprovar ou Devolver item por item. Os modelos de entrega se ajustam em Configurações.
- **Documentos de verdade:** o .md entregue abre formatado, com a identidade da sua empresa (nome, cores e logo) e modelos de documento, inclusive ABNT, e sai em PDF. "Revisar" chama o coordenador, que divide o texto entre os agentes; você vê cada um editando o seu trecho ao vivo, e as versões ficam guardadas.
- **Mãos na massa:** com o GitHub ou o GitLab conectado, a equipe clona, cria um ramo, testa e abre o pull request, sem ver o token. No Drive e no OneDrive, organiza pastas e edita documentos e planilhas. Em Conexões › Pastas do computador, você concede pastas suas, só leitura ou leitura e escrita.
- **Controle do computador:** com o Ergon Desktop, um agente usa o seu computador como você (tela, mouse, teclado, programas). Um selo na barra de cima avisa enquanto isso acontece, e você assume o controle a qualquer momento. Senhas, pagamentos e apagar de vez sempre pedem você.
- **Recursos livres e acesso total:** todo agente tem todas as ferramentas; a função de cada um é só uma orientação, e você ainda pode restringir um agente se quiser. O que tem custo liga e desliga para a equipe toda. "Ativar acesso total?" libera Terminal, código, computador e Discord para a equipe inteira, com a senha uma vez; ações protegidas continuam pedindo, e quem administra pode proibir.
- **Recuperar com o Ergon World:** se esquecer a senha, a senha do Ergon World pode abrir os seus dados e a sincronia, além da frase de 24 palavras. Você escolhe uma das duas, ou as duas.
- **Também:** a equipe administra o servidor do Discord ligado em Conexões e ganhou o Diagnóstico para investigar erros em programas (com a trava do Terminal). A barra de cima cabe em qualquer largura de tela.

## 1.1.0-rc.41 (pré-versão de teste)

- **Quadros de tarefas do seu jeito:** crie vários quadros, com colunas livres (criar, renomear, reordenar, apagar sem perder cards). Cada quadro pode ter campos próprios (texto, número, data, lista de opções, etiquetas coloridas, pessoa). No cartão: subtarefas com contador, anexos dos Documentos, links, pessoas do workspace como responsáveis e comentários de até 240 caracteres, seus e da equipe de IA. Tudo vai e volta entre os seus computadores, cada coisa no quadro certo.
- **Conversa por voz:** fale com um agente sem digitar. Ele ouve, responde em voz alta e volta a ouvir; dá para interromper falando por cima. Tudo fica na conversa normal.
- **Navegador ao vivo:** quando um agente usa o navegador, você vê a tela dele dentro do Ergon e pode "Assumir o controle" (para fazer um login, resolver um captcha) e "Conceder o controle" de volta. O que você digita não chega ao agente. Agentes só com "Navegador automático" (sem Terminal) agora navegam de verdade.
- **Sincronia automática de verdade:** sem botões. O quadro mostra se está em dia, enviando ou recebendo, e o que está pendente. A chave chega sozinha, em segundos, aos seus computadores e à nuvem. Mais resistente a quedas: nada se duplica nem se perde.
- **A nuvem como gêmea do seu computador:** edições da equipe, setores, ferramentas liberadas e rotinas chegam à nuvem; com o computador desligado, as rotinas rodam no horário (uma vez só). As conexões (e-mail, agenda, arquivos e outras) podem ir para a nuvem depois do seu aceite, cifradas só para ela. O cartão da nuvem diz em palavras simples o que ela está fazendo.
- **Discreto:** a opção de exibir Alexandre Magno na cidade virou uma linha miúda no canto do cartão do workspace.

## 1.1.0-rc.40 (pré-versão de teste)

- **Sincronia à vista:** enquanto há dados indo ou vindo do Ergon World, um ícone discreto gira na barra de cima, ao lado do plano. A conferência de cada minuto, sem nada novo, não acende nada.
- **Fechar no meio da sincronia é seguro:** no aplicativo, fechar a janela durante a sincronia mostra um aviso. Se você insistir, aparece a tela "Encerrando": o Ergon termina o passo em andamento, pausa a sincronia num ponto seguro e só então fecha. No navegador, o próprio navegador avisa antes de fechar a aba.
- **Retoma de onde parou:** se o Ergon for fechado à força ou o computador desligar no meio da sincronia, na próxima vez ela continua da última mudança gravada, sem repetir nada e sem mandar de novo ao Telegram, ao Discord ou ao Teams uma resposta que já tinha ido.

## 1.1.0-rc.39 (pré-versão de teste)

- **Subir o WS para o World atende os canais com o computador fechado:** com o adicional ativo, fechar o Ergon passa as contas do Telegram, do Discord e do Teams que o dono do workspace ligou para a equipe na nuvem. Ela já sobe ao fechar e responde em segundos; se estava dormindo, a pessoa recebe o aviso de que a mensagem foi encaminhada à equipe no Ergon World e a resposta chega em cerca de um minuto. Ao abrir o Ergon de novo, o computador reassume e a conversa do canal mostra o que foi perguntado e respondido, sem repetir nada no canal. Pedidos de risco (apagar, exportar, mudar configurações) continuam só com aprovação no app.
- **Sincronia automática com a nuvem ativa:** o workspace que está na nuvem envia e recebe sozinho a cada minuto, e o computador entrega a chave da sincronia à nuvem na primeira vez (abra o Ergon uma vez depois de ativar).
- **Equipe de IA liga mais rápido:** a partida do motor ficou segundos mais curta em qualquer computador (o código dele vem pronto na imagem e as travas de segurança só regravam o que mudou).
- **Mais competências na biblioteca:** 23 competências de engenharia de software (revisão de código, depuração, planejamento, segurança, desempenho, documentação e outras), além de "task-brief" e "paired-agent-eval". Ficam desligadas até você ligar num agente; só entrou o que passou na varredura de segurança da equipe de IA.

## 1.1.0-rc.38 (pré-versão de teste)

- **"Conectar" ao Ergon World, e a sincronia vem junto:** conectar um workspace ao World já liga a sincronia, sem outro passo. Os botões passam a dizer "Conectar" e "Desconectar". A frase de recuperação continua opcional e pode ser guardada depois.
- **Workspaces apagados somem do World:** apagar um workspace atualiza a lista na hora, e a lista "No Ergon World e ainda não neste computador" ganhou "Apagar do Ergon World" para os que ficaram lá de antes.
- **Subir o WS para o World pronto para vender:** seção própria na página do Ergon World e opção no carrinho do plano, com 5% a menos no combo Plano + nuvem. Tudo aparece sozinho quando o Ergon World abrir a venda, sem precisar de outra versão.
- **Rotinas sem limite de rodadas:** "Executar agora" roda quantas vezes você quiser (uma de cada vez). A única exceção é ler o Teams: a Microsoft só permite uma leitura por dia, e o aviso agora diz isso com clareza.
- **Ergon AI na página do World:** depois de ativado, o botão "Usar Ergon AI" some e fica só o aviso de que está ligado.

## 1.1.0-rc.37 (pré-versão de teste)

- **Subir o WS para o World (em breve):** um adicional novo que deixa o workspace trabalhando no Ergon World com todos os computadores desligados (canais, rotinas, cards e acesso pelo celular). Não é a sincronia nem a colaboração, que continuam iguais e com o mesmo preço. Em Configurações › Ergon World aparece o estado, o disco e o teste de 7 dias grátis, assim que a venda abrir. Quem já recebeu como cortesia já vê o quadro.

## 1.1.0-rc.36 (pré-versão de teste)

- **Conversas bem mais baratas no Ergon AI:** o começo de cada pedido ao modelo (a base da equipe, as ferramentas e o histórico da conversa) fica sempre igual, e as instruções que mudam a cada mensagem vão para o fim. Assim o cache do modelo, cobrado a 10% do preço, passa a cobrir quase todo o pedido.
- **Saída do terminal compacta (RTK):** comandos como git, ls, grep e testes devolvem à equipe só o essencial (60 a 90% menos texto). Sem equivalente ou em qualquer falha, o comando roda como veio.
- **WhatsApp não cria card sozinho:** ler uma conversa só lê. Criar card no quadro quando a mensagem parecer um pedido é uma opção à parte, desligada por padrão (e desligada nesta atualização para quem estava com ela ligada sem ter escolhido). As rotinas continuam lendo as conversas liberadas.
- **Equipe mais econômica por padrão:** respostas diretas, menos chamadas de ferramenta e, em documentos e pesquisas longas, um resumo estruturado com citações em vez de ler o texto inteiro de novo (competências token-efficiency e research-summarizer, embutidas).

## 1.1.0-rc.35 (pré-versão de teste)

- **"Criar e organizar sem pedir a minha aprovação"** em cada conta conectada: com a caixa marcada, criar tarefas, eventos, pastas e rascunhos naquela conta vai direto, também nas rotinas e com Executar código ligado. Enviar em seu nome e apagar continuam pedindo o seu sim. Desmarcar volta a pedir na hora.

## 1.1.0-rc.34 (pré-versão de teste)

- **Links com o Ergon World:** o plano vale em mais de um workspace seu (Sync 1, Pro 3, Team 10). Ligue e desligue workspaces quando quiser, sem mexer na assinatura. Os ligados usam os Dracmas do plano.
- **Workspace apagado no app** sai do Ergon World: libera o link do plano e não aparece mais nas listas de plano e crédito. A página do World não trava mais quando o workspace ligado some.
- **Computador novo:** os workspaces que estão no Ergon World aparecem com "Baixar para este computador".
- **Pedidos pelos canais** (Teams, Telegram, Discord) ficam guardados por até 60 dias esperando o Ergon abrir (eram 7).
- **Saldo de Dracmas ao vivo:** o custo e o saldo acompanham cada resposta da equipe, sem atualizar a tela.
- **Regras do plano vindas do servidor:** tolerância, desconto anual e pacotes aparecem como o Ergon World define.
- **Lista de modelos do Ergon AI** sem nomes repetidos, e "grátis" aparece uma vez só.

## 1.1.0-rc.33 (pré-versão de teste)

- **Ergon AI e Ergon AI Sinapse:** a IA do Ergon com nomes próprios, um rápido para o dia a dia e um que pensa antes de responder.
- **Mensagem de áudio:** grave até 10 minutos pelo microfone; a equipe recebe a transcrição. O "Ouvir" usa a voz Piper, no seu computador.
- **Conexões em blocos:** logo, nome e situação; um clique abre os detalhes. Telas não esticam mais, em nenhum tamanho.
- **Aguardando você:** botão Voltar; o X fecha só a tarefa aberta.
- **Aprovações em linguagem simples:** o card diz o que o agente quer fazer; o código fica em "Ver detalhes técnicos".
- **Sem caminhos do sistema:** os agentes falam dos arquivos pelos nomes dos Documentos; a tela do navegador aparece na conversa.
- **Conversa maior**, com tela cheia (Modo Foco) e a barra de orientação sem cobrir a sua mensagem.
- **Downloads:** aviso com a pasta e pasta configurável no app de desktop.
- **Microsoft 365 de empresa** conecta o básico sem o administrador; a leitura é liberada à parte.
- **WhatsApp como canal da equipe:** um número seu atende os membros da lista, cada um com as suas permissões.
- **Bots oficiais do Ergon** no Teams, no Telegram e no Discord, ligados com um clique (entram no ar à medida que forem ativados).
- **Canais externos seguros:** cada pedido age como o membro; exportar, enviar a terceiros, apagar e mudar configurações pedem aprovação no app.
- **Busca de workspaces** em Configurações e no seletor do topo.

## 1.1.0-rc.32 (pré-versão de teste)

- **Plano e Dracmas sempre à vista:** no topo, ao lado do Estado do Ergon ("Pro | ₯ 4.202"). Um clique abre a recarga, mais pessoas, mais Jobs ou o próximo plano, direto para o pagamento.
- **Estado do Ergon com o Ergon World:** plano, vagas, Jobs na nuvem, Dracmas gastos no mês, sincronia, recuperação e os últimos resultados da nuvem.
- **Governança** no menu, para quem é dono ou admin no plano Team: pessoas e papéis, tetos de Dracmas por pessoa, regras da nuvem, quem compra e o registro do que aconteceu no workspace.
- **Ergon AI:** depois de ligado, o app reconhece e o botão de ativar some.

## 1.1.0-rc.31 (pré-versão de teste)

- **Workspace criado no site ou dado de cortesia:** ao ligar no app, quem é dono liga a sincronia com um clique (a chave é criada neste computador).
- **Confirme o seu e-mail:** o Ergon World pede o e-mail confirmado para assinar, criar workspace, convidar e publicar na Loja. O app avisa e leva direto ao código; confirmar pelo link do e-mail vale sem entrar de novo.
- **E-mails no seu idioma**, com o visual do Ergon World.
- **A página do Ergon World** usa a marca nos títulos.

## 1.1.0-rc.30 (pré-versão de teste)

- **Ergon World, opcional.** Em Configurações › Ergon World, "Conectar ao Ergon World" cria a sua conta (ou entra
  numa existente), com a opção de usar as mesmas credenciais do Ergon. Você liga **um** workspace: só ele recebe o
  plano, os créditos e a sincronização cifrada. Os outros continuam só neste computador, como sempre. Sem rede, nada
  trava: só os recursos do World esperam a conexão voltar.
- **Rodar na nuvem.** Cards do quadro da equipe e rotinas de radar na fila ou em espera vão para a nuvem e continuam
  com o modelo que o agente já usa (com a sua chave de API) ou, sem chave, no Ergon AI, com um aviso. O resultado volta
  para o mesmo card. "Trazer para este computador" quando a nuvem termina.
- **Recuperação automática na nuvem**, ligada por padrão: trabalho que falha lá é investigado e tentado de novo até
  3 vezes. Ao abrir o Ergon, um resumo diz o que foi concluído, recuperado ou falhou enquanto você esteve fora.
- **Relatar um problema**, em Ajuda: você vê exatamente o que vai sair antes de enviar; e-mails, chaves e pastas
  pessoais saem como [removido]; dados técnicos só se você marcar.
- **Segurança:** o que sai deste computador com o Ergon World está em docs/SEGURANCA.md.
- **Planilha, apresentação, PDF e Word de verdade.** Peça "crie uma planilha" (ou apresentação, PDF, Word) e o
  arquivo sai pronto em Documentos e no card: tabelas viram abas com números e fórmulas (SOMA, SOMASE), títulos viram
  slides. Não precisa ligar Executar código.
- **Os agentes não dizem que fizeram o que não fizeram.** Lembrete pedido ao coordenador vira o cartão para você
  aprovar; mover arquivo informado como "Pasta/arquivo" funciona, e o que falha é dito na conversa; cálculo de planilha
  na conversa sai na hora; o agente não cita conferência de colega que não aconteceu; rotina de e-mail sem conta
  conectada pede para conectar em vez de "validar" sem ler nada.
- **Imagens geradas aparecem na conversa e em Documentos**, e a sua resposta digitada fecha as perguntas do agente.
- **Termos de uso**, aceitos na conta nova (ou uma vez, para quem já usa). Depois do aceite, Executar código e Terminal
  vêm ligados na equipe (desligue em Configurações › Ferramentas da equipe), e ler as suas contas não pede mais
  confirmação a cada leitura; criar, enviar e apagar continuam pedindo.
- **Arquivos executáveis recebidos ficam em quarentena:** guardados, nunca abertos; baixar mostra um aviso com a
  impressão digital (SHA-256).
- **Mais leve e mais estável:** o coordenador deixa as ferramentas pesadas com os especialistas (chamadas menores);
  o motor mantém no máximo 24 agentes carregados e solta os parados; perfis de workspaces apagados saem do motor; o
  cadastro não trava mais com o motor ocupado; execuções por dia sem limite (limite opcional em Configurações).
- **Equipes de partida para obras e engenharia, RH e comércio**, e "Outra área" escolhe a equipe pelo que você
  escreve. Lançamento repetido na nota e no extrato entra uma vez só. `ergon update` passa a achar a próxima pré-versão.
- **Página do Ergon World no menu**, com o painel de quem assina: plano e carrinho com um pagamento só (vagas e Jobs
  além do plano, mensal ou anual), Pessoas e papéis (convite por código, Dono, Admin, Edita, Só vê, transferir a
  titularidade), workspaces, Dracmas com recarga automática e a nuvem. Configurações › Ergon World fica com a conta e a
  segurança.
- **Tirar alguém do workspace troca a chave** sozinho: quem ficou segue sincronizando e quem saiu não lê o que vem
  depois.
- **Ergon AI é a melhor escolha:** IA sem assinatura, em um clique, paga pelo uso e integrada à nuvem.
- **Loja**, no menu: explorar, instalar e publicar visuais, equipes e competências, tudo grátis. Selos "Oficial" e
  "Comunidade"; competência de terceiros só instala depois de você ler o texto inteiro, fica neste computador e nunca
  vai para a nuvem.
- **Primeiro acesso com conta Ergon World:** entre com a conta e só ajuste a frase de recuperação e a IA.
- **Plano cortesia** aparece como "Cortesia", sem ações de cobrança.
- **Visual novo em todo o app:** ilustrações nos cabeçalhos e nas telas vazias, telas largas em colunas, fonte mínima
  de 12 e caixa da conversa que cresce até 4 linhas.

## 1.1.0-rc.29 (pré-versão de teste)

- **Várias contas por aplicativo.** Ligue dois ou mais e-mails, números de WhatsApp (cada um com o seu pareamento) e
  contas de qualquer aplicativo, cada uma com um apelido e uma delas como principal. Os agentes escolhem por qual conta
  enviar, e o cartão de confirmação diz qual é. As rotinas monitoram uma, várias ou todas as contas, e o que chega diz
  de qual conta veio. Quem tem uma conta só não percebe diferença.
- **GoHighLevel (LeadConnector) em Conexões**, pelo servidor oficial da HighLevel, com o passo a passo de onde pegar a
  chave e o ID da subconta. Cada subconta é uma conta, e cada uma começa em "Só leitura" até você liberar a escrita.
  Mensagem a cliente sempre pede confirmação.
- **Conectar outro aplicativo.** Qualquer aplicativo que tenha um servidor MCP pode ser ligado em Conexões, mesmo os que
  o Ergon não traz prontos: informe o endereço (ou o programa) ou cole a configuração que o aplicativo publica. As
  chaves vão para o cofre, o Ergon testa a conexão e separa o que só lê do que muda dados; a escrita fica bloqueada até
  você liberar, e envios em seu nome pedem confirmação.
- **Loja de competências com cara de loja**: vitrine com busca, categorias e destaques. As competências instaladas
  ganharam busca e filtros.
- **Adicionar uma competência pronta (SKILL.md).** No Treinar, envie o arquivo SKILL.md, uma pasta compactada ou cole o
  texto, veja a prévia do que ela faz e instale num agente ou na equipe toda, depois da mesma conferência de segurança
  da loja. O Treinar agora mostra no topo as três coisas diferentes: ensinar um jeito de trabalhar, adicionar uma
  competência pronta e dar arquivos para consulta.
- **O coordenador gerencia tudo.** Pela conversa, o coordenador faz o que as telas fazem: cria e organiza tarefas, lê
  e-mails e mensagens, conecta aplicativos, instala competências (pedindo ajuda a colegas para escrevê-las), ajusta
  rotinas, agentes e modelos. O que muda configuração, gasta, apaga, dá acesso ou envia em seu nome vem antes num
  cartão para você aprovar, no idioma da tela. Senhas e chaves continuam só pelo cartão protegido.
- **Tema de alto contraste**, ao lado de claro, escuro e automático, e ligado sozinho quando o sistema pede mais
  contraste. As cores do aplicativo inteiro foram reorganizadas para manter a leitura em todos os temas, e temas da
  comunidade com cor ilegível são corrigidos sozinhos, com aviso na loja.
- **"Modelos por tarefa"** agora aparece como um botão de abrir ("Ajustar ▸"), em vez de passar despercebido.
- **Saiu o quadro "Conquistas e mascotes"**, que não mudava nada no trabalho.
- **Mais leve por dentro.** Saíram o caminho antigo do Docker Desktop no Windows (quem ainda tiver essa instalação vê
  um aviso para usar o Ergon Desktop, e os atalhos antigos de início são arrumados), o canal antigo de Teams e WhatsApp,
  rotas e documentos sem uso. A equipe de cada pessoa é atualizada sozinha para receber as novidades.

## 1.1.0-rc.28 (pré-versão de teste)

- **Botões maiores e mais fáceis de ver nos cartões.** Os pedidos e aprovações da conversa, de "Aguardando você" e do
  card têm um botão principal grande e destacado; "Recusar" e os outros botões de apoio ganharam contorno bem visível.
  Os selos de situação (Aplicada, Com você…) vêm sempre com um símbolo, além da cor. A aprovação por um tempo ficou
  mais simples: um botão "Aprovar por 8 h", com a escolha do tempo ao lado.
- **Sem clique perdido.** Ao clicar, o botão continua ativo e mostra "Enviando…"; um segundo clique sem querer não
  manda o pedido de novo, e aprovar um item enquanto outro ainda está indo funciona. Resposta em branco? O cartão avisa
  o que falta, em vez de não fazer nada.
- **Copiar, responder, marcar e ouvir** aparecem sempre na tela de toque e na última resposta do agente, com letra
  maior.
- **Leitura para todos.** Regras de contraste em todo o aplicativo, nos temas claro e escuro: acabou a letra amarela
  sobre fundo amarelo nos selos, os textos de agentes desligados, conexões "em breve", rotinas pausadas e mensagens
  "na fila" ficaram legíveis, e os retratos com a inicial do agente escolhem sozinhos a letra clara ou escura (Fídias
  continua dourado). O contorno que mostra onde você está ao navegar pelo teclado ficou bem visível em todo lugar. Uma
  conferência automática impede que uma versão nova saia com texto ilegível.
- **O botão "Ouvir" das conversas volta a tocar o áudio.**
- **Instalação no Windows sem travar no WSL.** A ativação do WSL não depende mais da Loja da Microsoft (bloqueada em
  muitas empresas), mostra na tela o que o Windows está fazendo e, no Windows com o WSL antigo, atualiza por outro
  caminho com o mesmo pedido de administrador. Depois do reinício pedido, a instalação continua sozinha; se algo der
  errado, a mensagem diz o que o Windows respondeu.
- **Mais leve por dentro.** Uma limpeza tirou código, telas e documentos antigos que não eram mais usados (cerca de
  2.800 linhas a menos), sem mudar o que você usa.

## 1.1.0-rc.27 (pré-versão de teste)

- **Cada agente com memória própria.** Os agentes da equipe lembram o que você ensinou e o seu jeito de trabalhar, só
  naquele workspace. Nada entra na memória sem a sua aprovação (aba Memória na janela do agente); depois das conversas,
  a equipe anota o que vale lembrar e espera o seu OK. Os agentes também buscam nas próprias conversas antigas, e o que
  você ensinou no Treinar passa a ser de cada agente e nunca é arquivado sozinho.
- **Ajudantes para trabalhos grandes.** Cada agente divide um trabalho grande em partes e chama ajudantes temporários
  para fazê-las ao mesmo tempo (até 10; reduza em Configurações para economizar).
- **A experiência completa, de cara.** Todos os agentes já vêm com pesquisa na web e leitura de páginas, navegador
  automático, ver vídeos, ler arquivos, responder em áudio e competências prontas (Word, Excel, PDF, PowerPoint, atas,
  revisão semanal). Mais passos por pedido (90) e raciocínio profundo. Tudo vem ligado, com o aviso do que custa mais,
  e você reduz quando quiser economizar. Áudios na conversa viram texto sozinhos, no seu computador, sem custo de IA.
- **Modelos por tarefa e conselho de modelos.** No modelo de cada agente, escolha um modelo para ver imagens, resumir
  conversas, dar nome às conversas, revisar, ajudantes e mais, ou "usar o principal". Na "Revisão em conselho", vários
  modelos revisam uma resposta importante e um junta as opiniões (monta-se sozinho quando você tem dois ou mais modelos
  nas suas contas; custa de 2 a 4 vezes mais).
- **Plano B para a IA.** Se o modelo principal falhar ou a conta chegar ao limite, a equipe continua com um modelo
  reserva de outra conta conectada, e o card mostra quando o reserva entrou. O Consumo mostra quanto resta da sua cota
  (5 horas, semana) e do saldo, e quando renova.
- **Você no controle.** "Não treinar com os meus dados" vem ligado e pede aos provedores que não usem as suas conversas
  para treinar (onde o provedor aceita). Um botão pausa a equipe (na barra de cima e na Cidade) até você retomar.
  Mande um recado a um trabalho em andamento e o agente segue com ele, sem recomeçar. Busca privada opcional, pontos de
  volta para desfazer o que um agente gravou, aviso de código inseguro e limpeza de arquivos temporários.
- **Chaves e senhas pedidas com segurança.** Quando um agente precisa de uma chave ou da senha de administrador, ele
  pede num cartão protegido: o valor vai direto para o cofre, não aparece na conversa, vale na hora para o trabalho e,
  apagado, deixa de valer na hora. As chaves guardadas ficam em Configurações › Segurança.
- **Aprovações sem perder o fio.** Um comando de risco ou um envio por uma das suas contas pede a sua aprovação num
  cartão; o agente espera alguns minutos e continua na hora. Se você responder depois, nada se perde.
- **Os agentes perguntam de volta.** A pergunta vem como cartão, com opções, e a sua resposta volta para o mesmo
  trabalho. Quando um colega chama você ("Oi! Tem um minutinho?"), ele já diz o assunto e vai direto ao ponto; se você
  já resolveu por outro caminho, ele avisa em vez de cobrar.
- **Trabalho contínuo:** Meta com juiz, Repetir até cumprir, Checagem periódica, Comentar sem interromper e Revisão
  independente (por um colega que não fez o trabalho), na conversa e no card, ou pelos atalhos /meta /repetir /checagem
  /comentar /revisao.
- **Converse com a equipe pelo Telegram e pelo Discord**, por um bot seu (passo a passo em Conexões). Respostas,
  aprovações com botões e avisos do que precisa de você chegam por lá. No Telegram, o que você mandar com o Ergon
  fechado chega quando ele abrir.
- **Mais aplicativos em Conexões:** dezenas de apps prontos (Notion, Linear, Stripe, Figma…), só para consulta até você
  liberar a escrita em cada um. Loja de competências com conferência de segurança antes de você aprovar, e conquistas
  da equipe.
- **Rotinas mais pontuais:** rodam no relógio da própria equipe, no agente responsável; o horário perdido com o Ergon
  fechado é recuperado e a tela mostra a próxima execução.
- **Atualização:** esta versão muda a base da equipe, por isso o aplicativo não volta para versões anteriores a ela.
  Para voltar ao que era antes, use o backup feito na atualização. Logo depois de ligar, as telas não mostram mais
  "erro interno": o sistema espera um instante e, se ainda não der, pede para tentar de novo.

## 1.1.0-rc.26 (pré-versão de teste)

- **Ergon em inglês.** Em Configurações › Minha conta (ou no menu do seu avatar), escolha Português ou English: a tela
  inteira muda na hora, sem recarregar, e a escolha fica guardada para você. Na primeira vez, vale o idioma do
  navegador. A equipe responde no idioma em que você escreve.
- **Comandos em inglês no lançador:** `ergon install`, `ergon update`, `ergon uninstall`, `ergon help`… Os nomes em
  português continuam funcionando.
- **Pacotes da loja mais seguros:** a assinatura dos pacotes oficiais agora cobre todo o conteúdo do pacote.
- **Cards mais compactos:** títulos longos ficam em até 3 linhas, com "…", e as etiquetas não saem mais da caixa.

## 1.1.0-rc.25 (pré-versão de teste)

- **Detalhes da tarefa, para decidir de relance.** No topo, em destaque, o que a equipe pede a você: "Aguardando sua
  aprovação para enviar 2 e-mails para Fulano e Cicrano, sobre…", com os botões Aprovar e Pedir ajuste. Quando não há
  nada a aprovar, o mesmo lugar diz o que foi feito. As etapas cabem numa linha, os arquivos abrem ali mesmo com "Ver"
  e o histórico mostra o essencial, com "ver mais" para quem quiser o texto inteiro.
- **Cards com nomes que dizem o que são.** A coordenação dá ao card um nome curto e claro, e pode melhorar o nome
  quando entender melhor o pedido. O nome que você der fica.
- **Mais autonomia quando você quiser.** Diga ao Aristóteles "podem mandar os e-mails sem me pedir" e aparece um cartão:
  só neste pedido, por 24 h ou sempre. Um clique e a equipe envia sozinha. Todas as regras ficam em Conexões › Regras,
  com Desfazer. Apagar continua pedindo confirmação.
- **Cidade arrumada em qualquer tamanho de janela.** Os botões de cima têm o mesmo formato e não se sobrepõem, de um
  quarto de tela à tela cheia. O modo da cidade tem ícone próprio (Cidade viva / Modo calmo). O **Modo Foco** ganhou
  destaque na barra de cima, e a **música** agora fica na barra de cima, em qualquer tela.
- **Clique no card e ele abre.** Rotinas, Documentos, Conexões, Tarefas em lista, Atividade, Loja e Pessoas abrem com
  um clique no card ou na linha.
- **A equipe resolve sozinha os pequenos tropeços** (um envio que não saiu, um dado errado) e confere de novo, sem
  repetir o que já foi feito. Só vem para você o que só você pode decidir.
- **Conversas longas custam menos:** a equipe resume as conversas longas e você escolhe o máximo de passos por pedido
  (Configurações › Equipe). A tela mostra do que é feito cada pedido.
- **Em breve: conversar com a equipe pelo Teams** e por outros aplicativos de conversa. A base já está pronta: ligar a
  conta com um código, falar com o Aristóteles no Teams e aprovar ali mesmo.
- **Microsoft 365 de uma vez:** conectar pede tudo em sequência; o que a empresa exigir do administrador fica pronto
  para você mandar a ele.
- **Pipefy, Asaas, Omie e RD Station:** novos jeitos de agir nessas contas, com "Só leitura" num clique. Cobranças no
  Asaas sempre pedem a sua confirmação.
- **Baixar meus dados:** em Configurações › Minha conta (e como passo antes de excluir a conta), você baixa um arquivo
  com as suas conversas, tarefas, documentos, rotinas, equipe e regras. Ele sai legível, sem a cifra do Ergon, para abrir
  em qualquer computador: guarde em lugar seguro. Senhas e acessos às contas conectadas nunca vão.
- **Ergon Desktop:** botão "Voltar para esta versão" para as duas versões anteriores, com backup antes.

## 1.1.0-rc.24 (pré-versão de teste)

- **A equipe passa a receber as melhorias de cada versão.** Antes, a atualização trocava o Ergon mas deixava a equipe
  na versão antiga, e por isso enviar e-mail e ler o Teams não funcionavam. Agora, ao atualizar, a equipe é renovada
  sozinha, com tudo o que é seu guardado: logins, memória, conversas e competências. Se a versão nova não chegar (sem
  internet, por exemplo), a equipe segue trabalhando com a de antes e tenta de novo mais tarde.
- **Mais espaço no computador:** as versões antigas que não servem mais são retiradas depois da atualização. Os seus
  dados nunca entram nessa limpeza. Em Configurações › Saúde você vê quanto dá para liberar. A versão anterior do
  Ergon também sai depois de atualizar.
- **Backups:** ficam os 7 mais recentes; os mais antigos são apagados sozinhos. A Saúde mostra essa regra.
- **Geração de imagens liberada:** ela não é mais bloqueada depois que um colega lê conteúdo das suas contas.
- **Entrega de verdade:** quando um colega não consegue fazer algo na sua conta, o card diz o motivo e oferece "Tentar
  de novo". Nada aparece como concluído sem ter sido feito. Pedir um rascunho continua sendo só um rascunho.
- **Microsoft 365 em etapas:** você mesmo autoriza enviar e-mail, mandar mensagem no Teams e criar arquivos. Se a sua
  empresa exigir a aprovação do administrador para ler o e-mail e o Teams, o Ergon prepara o pedido para você mandar
  a ele; depois da aprovação, é só clicar em "Já aprovaram? Conectar de novo".
- **Rotina nova "Teams + e-mail → tarefas":** uma vez por dia, a equipe lê o que chegou e cria as tarefas no seu quadro.
- **Terminal e Executar código por colega:** ligar essas ferramentas para um colega não faz os outros pedirem
  confirmação para ler e organizar.
- Conversar com o Aristóteles pelo Teams: em breve.

## 1.1.0-rc.23 (pré-versão de teste)

- **A cidade mostra o trabalho de verdade.** Uma etiqueta pequena com o número do card ("#92") aparece junto de quem
  está trabalhando, revisando com um colega, esperando você ou esperando uma informação. De longe, ou com o agente dentro
  do prédio, a etiqueta fica em cima da construção. Passe o mouse para ler o que é; clique para abrir o card. Quando o
  trabalho termina, a etiqueta some. Nada é inventado: sem trabalho registrado, não há etiqueta.
- **Cada trabalho no seu lugar:** quem treina de verdade (Treinar) vai ao Ginásio; numa revisão, o revisor vai até a
  mesa do autor; a entrega que espera a sua aprovação é apresentada no palco do Teatro.
- **Modo calmo:** no alto da cidade, troque entre "Cidade viva" (passeios e lazer) e "Modo calmo" (menos movimento; o
  trabalho continua à vista).
- **Música ambiente:** um botão de nota musical toca lo-fi instrumental, sem internet. Começa desligada e só toca quando
  você clica. Volume e ordem aleatória ficam guardados, e todas as faixas tocam no mesmo nível. Créditos em Configurações.
- **Alexandre Magno** passeia em qualquer tema. Para esconder num workspace: Configurações › Workspace.
- **Construir na beirada amplia a cidade:** a construção pode passar da borda e a cidade cresce. Só não dá para pôr em
  cima de outra construção.
- **Bairro novo:** casas do tamanho e no estilo das outras construções.

## 1.1.0-rc.22 (pré-versão de teste)

- **Os agentes agora agem nas suas contas, não só leem.** Pedem e fazem: deixar um e-mail em Rascunhos ou responder,
  mandar mensagem no Teams, no Slack ou no WhatsApp, criar e mover tarefas no Planner, no To Do, no Asana, no Trello e
  em outros aplicativos. Consultam qualquer período, sem o limite de 48 horas.
- **Quadros nos dois sentidos:** dar check numa tarefa no Ergon conclui lá no Planner; mover de coluna muda o bucket;
  editar ou criar num quadro ligado aparece no aplicativo.
- **Novos aplicativos:** Slack, Discord, Telegram, Mattermost, Rocket.Chat, HubSpot, RD Station CRM, Pipedrive, Kommo,
  Zendesk, Freshdesk, Intercom, Confluence, GitLab e Calendly; Omie e Asaas para consulta; mais ações no GitHub e no
  Notion.
- **Você no controle:** o que você pede vai direto. Pede sua confirmação o que não partiu de você (uma rotina, uma
  mensagem recebida), um envio depois de o agente ler conteúdo de fora, e apagar qualquer coisa. Em cada conexão e em
  cada ação dá para escolher: seguir essa regra, sempre pedir confirmação ou desligar.
- **Use uma conta em vários workspaces:** conecte uma conta nova aqui ou aproveite a que já está em outro workspace seu.
- **Conexões:** botões Testar conexão, Testar escrita e Autorizar de novo. Quem já tinha conectado precisa autorizar de
  novo para liberar as ações novas.
- **WhatsApp:** responde quando você pede; o aceite de riscos mudou e é pedido de novo antes do primeiro envio.
- **Atividade:** exporte um relatório do que a equipe fez, por período.

## 1.1.0-rc.21 (pré-versão de teste)

- **Crie setores e construções direto na Equipe.** No alto da tela há "Novo setor" (vendo por setor) e "Nova
  construção" (vendo por construção). A construção aparece sozinha na cidade, no lugar livre mais perto do centro.
  Não há mais limite de 12 setores.
- **Arraste pelo card inteiro**, não só pelo boneco. Um clique continua abrindo o perfil.
- **Área maior para soltar:** ao arrastar, a faixa de baixo ocupa a largura da tela e, vendo por setor, mostra os
  setores para soltar direto neles.
- **Entrar com a Microsoft já vem pronto:** nada para registrar. Funciona com conta pessoal (Outlook, Hotmail) e de
  empresa ou escola. Na conta de empresa ou escola, o Ergon pede logo em seguida também as conversas do Teams e as
  tarefas compartilhadas; se você recusar, a conexão continua valendo.

## 1.1.0-rc.20 (pré-versão de teste)

Traz também tudo da rc.19, que não foi publicada sozinha.

- **O app inteiro fica leve com equipes enormes.** Antes, cada mudança na equipe fazia o app baixar a equipe inteira de
  novo (19 MB com 10.000 agentes). Agora cada tela pede só o que mostra: o app abre em menos de meio segundo, usa um
  terço da memória e as conversas abrem na hora, sem montar milhares de botões.
- **A Cidade carrega por região:** os moradores dos andares que estão na tela, e o mapa com as contagens de todo o
  resto. A sua equipe pequena continua exatamente como era: cada pessoa na mesma mesa e na mesma casa.
- **A janela de um agente abre na hora** com nome, retrato e conversa, e o perfil completo chega logo em seguida.
- **"Pedir revisão crítica a…"** agora mostra sempre quem de fato vai revisar.
- **Configurações → ferramentas** mostra quem tem cada uma ("Hipátia, Sócrates e mais 3.208").
- **Fluxos da equipe:** o filtro "Agente" lista quem tem card no quadro.

## 1.1.0-rc.19 (pré-versão de teste)

- **A Cidade aguenta equipes enormes.** Com 10.000 agentes ela ia a menos de um quadro por segundo; agora roda lisa.
  A cidade desenha só o que está na tela, e a sua equipe pequena continua exatamente como era.
- **Zoom bem afastado vira mapa:** construções como blocos, ruas e, por região, quantos agentes e construções há e
  quem está esperando você. Clique no mapa para aproximar. (Se a cidade cabe na tela, nada muda.)
- **Localizar:** o seletor da Cidade agora busca agentes e construções pelo nome. Escolha um agente e a câmera vai
  até ele, abre o andar e a conversa — mesmo do outro lado da cidade.
- As ruas ficam numa rede só, mesmo com centenas de construções espalhadas.

## 1.1.0-rc.18 (pré-versão de teste)

Inclui também as novidades da rc.17 (abaixo), que não saiu sozinha.

- **Agentes agora é Equipe**, com os personagens da cidade de corpo inteiro. Veja **por setor** (o que cada um faz)
  ou **por estrutura** (onde cada um mora). Clique no nome para abrir o perfil.
- **Reorganize arrastando pelo boneco**: para outro setor (o papel, as instruções e as ferramentas continuam) ou
  para outra construção (o setor e os trabalhos continuam). Sem arrastar: "Mover para…", com busca. Cada mudança
  tem **Desfazer**. Construção cheia? Escolha "Adicionar andar e mover" ou outra construção — nada muda sozinho.
- **Novo agente com prévia**: o boneco que você vê é o que vai para a cidade. "Sortear outro" troca só a aparência.
  Dá para escolher um efeito dos seus Pacotes na hora, ou depois no perfil.
- **Sugerir distribuição**: junta colegas do mesmo setor na mesma construção, usando só lugares livres. Você vê
  antes e depois e decide se aplica; dá para desfazer.
- **Equipes grandes**: a página Equipe carrega aos poucos e só desenha o que está na tela — testada com 10.000
  agentes. (A Cidade com equipes desse tamanho ainda está em trabalho.)

## 1.1.0-rc.17 (pré-versão de teste)

- **Entregue nem sempre é concluído.** Textos, documentos, pesquisas e análises chegam para a sua aprovação, na coluna
  "Com você": "Aprovar" conclui; "Pedir ajustes" faz uma versão nova no mesmo card, sem abrir outro. Card concluído
  ganha "Revisar", para pedir um ajuste depois. Ações objetivas (mover arquivo, criar pasta) continuam concluindo
  sozinhas. Quem entregou lembra você da aprovação.
- **Vários cards de uma vez.** Peça "10 pesquisas" e o coordenador abre um card para cada, numa ordem recomendada, e
  o que depende de outro espera. Mais de 8 cards: você vê a lista e confirma com "Abrir todos".
- **Conversas como nos aplicativos de mensagem.** Uma lista só com os colegas e os assuntos de cada um; renomear,
  fixar, marcar como não lida e arquivar. Busca que acha contatos, assuntos, mensagens, arquivos e links, com filtros,
  e leva direto à mensagem. Na conversa: buscar, mensagens marcadas, arquivos e links, responder citando, "Novas
  mensagens", rascunho guardado por assunto, copiar e abrir um assunto novo a partir de uma mensagem.
- **Documentos pela conversa com qualquer colega:** criar pasta, mover, copiar, renomear, salvar a resposta como
  documento do Word e mandar para a lixeira. Apagar de vez só acontece depois do seu clique. A pasta dos cards agora
  se chama "Entregas" (e aceita outro nome).
- **Personalidades mais marcadas**, em toda resposta — inclusive num simples "oi".
- **Tema claro e escuro**, automático pelo relógio da cidade (dia claro, noite escuro) ou fixo; textos maiores e
  contraste conferido nos dois temas.
- "Ambiente" agora é **Cidade**, e o logo do Ergon leva até ela. Abrir o perfil de um colega pela conversa volta para
  a conversa ao fechar. No app de desktop, arrastar arquivos para a conversa volta a funcionar.

## 1.1.0-rc.16 (pré-versão de teste)

- **Uma equipe de colegas, não de robôs.** Cada agente fala com você como um colega de trabalho, pelo seu nome, e tem
  personalidade: cordial, conciso, didático, formal, entusiasmado, bem-humorado, irônico, ácido — e, para quem quiser
  rir, os extremos "Estúpido" e "Desgraçado" (só depois de um aviso). Cada um já vem com a sua; troque no perfil do
  agente. Documentos e mensagens para outras pessoas saem sempre no tom profissional.
- **A equipe puxa conversa.** Quando você chega, o coordenador dá as boas-vindas e conta como estão as coisas; quem
  precisa de você chama direto ("opa, tá online?"). Se você responder, ele explica o que precisa, com o cartão para
  resolver ali mesmo. Desliga em Configurações.
- **Conversa fluida.** A resposta aparece sendo escrita, com o que o colega está fazendo agora ("pesquisando na
  internet…"). Botão Parar (ou Esc). Escrever enquanto ele responde põe a mensagem na fila, e dá para editar ou tirar
  da fila. Texto formatado (listas, tabelas, negrito), copiar e baixar como documento do Word. Falhou? "Tentar de novo".
- **Arraste qualquer arquivo para a conversa** (ou cole um print, ou use o clipe). O colega lê documentos, planilhas e
  zips, olha as imagens e avisa com honestidade quando não abre um tipo (áudio, vídeo, programa) — e guarda tudo.
- **Lista de conversas viva.** Ponto de não lida, marca de urgente ou "precisa de você" (o colega marca), fixar
  conversa no topo, e o atalho do canto pisca quando chega algo.
- **Documentos.** Menu novo, como um explorador: pastas, arrastar do computador, mover arrastando, renomear, prévia e
  lixeira com restauração. Dá para pedir ao coordenador: "cria a pasta Clientes e põe lá os contratos" — e desfazer.
- A dica da tela espera a janela aberta fechar: clicar em "Entendi" não fecha mais a conversa ou o perfil por trás.

## 1.1.0-rc.15 (pré-versão de teste)

- **A equipe trabalha até entregar.** Quando algo trava — um texto que chegou incompleto, uma entrega reprovada na
  conferência, uma falha —, a equipe resolve sozinha: a coordenação decide como seguir e, se for preciso, chama o
  agente com o modelo mais forte para uma nova estratégia. Você só é chamado para decidir o que você quer; dado que
  falta fica marcado como [PREENCHER] na entrega.
- **Uma entrega, um card.** Pedir ajuda a um colega não cria mais outro card: o colega entra como uma etapa do mesmo
  card, e tudo fica no histórico dele.
- **Sem textos cortados.** Cada etapa recebe por inteiro o que as anteriores entregaram, e a entrega final traz o
  documento completo. Entregas longas ficam também como arquivo no card.
- **Competências pela conversa.** Peça ao coordenador que a equipe aprenda algo: ele põe um agente para estudar, e você
  aprova a competência no perfil dele (aba Treinar). O Treinar não tem mais limite de arquivos nem de links.
- A dica da tela não fecha mais o card aberto ao clicar em "Entendi".

## 1.1.0-rc.14 (pré-versão de teste)

- **Sem Docker em lugar nenhum:** o Ergon passa a rodar no Podman, motor de contêineres de código aberto.
  - **Windows:** o ambiente próprio do Ergon traz o Podman. Uma instalação feita com uma versão anterior passa para o
    ambiente novo na primeira atualização pelo aplicativo, com uma cópia dos dados antes; se algo der errado, a de antes
    volta como estava.
  - **Linux (Ubuntu 24.04 ou mais novo, Debian 12):** o `Ergon Desktop para Linux.deb` traz o Podman e instala o Ergon
    na sua conta, sem pedir administrador.
- O instalador do Linux na raiz do repositório também acompanha a versão mais recente.

## 1.1.0-rc.13 (pré-versão de teste)

- **Rotinas:** ativar uma rotina deixava a tela em branco; agora a tela de preparo abre e mostra o andamento e o
  primeiro resultado.
- **Cidade:** o posto da nuvem coberto com lona não fica mais na frente da escada lateral da Stoa.

## 1.1.0-rc.12 (pré-versão de teste)

- **Windows sem Docker:** o `Ergon Desktop para Windows.exe` é o instalador principal e monta tudo num ambiente
  próprio do Ergon. Não precisa instalar o Docker Desktop; uma instalação antiga por ele fica como está, sem uso.
- O instalador do Windows na raiz do repositório acompanha a versão mais recente.

## 1.1.0-rc.11 (pré-versão de teste)

- **Atualizações no app:** Configurações › "Verificar atualizações" mostra se há versão nova e atualiza com um clique,
  com cópia dos seus dados antes; se algo der errado, a versão de antes volta sozinha. Nada se atualiza sem você pedir,
  exceto quando a versão traz revisões de segurança: aí o Ergon avisa e fica bloqueado até atualizar.
- **Central de Trabalho na cidade:** placas na Stoa (vagas, espera, entregas) e na ágora (decisões que esperam você);
  a Central mostra o que está em andamento, o que espera e por quê, o que precisa de você e o que ficou pronto, e
  cada linha abre o card de sempre (priorizar, responder, parar, cancelar).
- **Posto da nuvem coberto:** o lugar reservado para trabalhos na nuvem aparece coberto com lona, sem uso nesta versão.

## 1.1.0-rc.10 (pré-versão de teste)

- **Telas prontas:** trocar de menu e abrir janelas mostra o que já está montado, sem itens aparecendo e mudando de
  lugar; o app desktop abre direto, sem uma tela com botão que some em seguida.
- **Desinstalar:** não trava mais quando o Windows demora a responder; o que faltar é apagado no próximo login.
- **Ferramentas pela conversa:** peça a qualquer agente para ligar Executar código ou Terminal; a coordenação pede a
  sua senha na conversa com ela. Lembretes com data liberados (viram tarefas suas com prazo).
- **Andamento:** 5 trabalhos ao mesmo tempo por padrão.
- **Segurança:** as opções aparecem por trás do pedido de senha ("Desbloquear opções de segurança").
- **Conexões:** o modelo padrão aparece assim que a conta de IA conecta.
- **Rotinas:** o detalhe das rotinas longas não fica mais em branco ao rolar.
- **Skins:** os retratos dos agentes vestem os personagens da skin; a janela de construção mostra os prédios e os
  nomes da skin.
- **Loja:** prévias com a cidade (skins e temas) e com os setores (equipes); explicação de cada categoria; guia técnico
  e SKILL.md para criar pacotes (à mão ou com uma IA).

## 1.1.0-rc.9 (pré-versão de teste)

- **Loja em galeria:** busca, categorias, paginação, cartões com prévia e página de detalhe para cada pacote.
- **Chave própria:** todos os provedores que o motor de IA suporta, com busca; "Outro (compatível com OpenAI)" e
  modelos locais (LM Studio, Ollama).
- **Conexões:** o modelo padrão é o primeiro item das Contas de IA; Configurações abre em Ferramentas da equipe.
- **Workspaces:** excluir um workspace (digitando o nome para confirmar).
- **Segurança:** a aba pede a sua senha atual.
- **Conversas:** atalho no canto desde o início; sem provedor de IA conectado, um aviso leva direto a Conexões.

## 1.1.0-rc.8 (pré-versão de teste)

- **Boas-vindas:** "Conectar depois" e "Pular as perguntas" de volta; a tela da conta de IA continua aparecendo só
  com os botões prontos.

## 1.1.0-rc.7 (pré-versão de teste)

- **Boas-vindas:** depois das palavras de recuperação, um carregamento curto (só se preciso); então as perguntas e
  a conexão da conta de IA, com os botões prontos. A interface abre com a conta já conectada.

## 1.1.0-rc.6 (pré-versão de teste)

- **Conta de IA:** a tela de conectar só aparece com os botões prontos. Se a IA da sua conta ainda estiver
  acordando, um carregamento curto vem antes.
- **Instalação:** uma frase nova a cada etapa, sem repetir em roda.
- **Criar conta:** o cursor começa no nome de exibição.

## 1.1.0-rc.5 (pré-versão de teste)

- **Conta de IA na conta nova:** a tela espera a IA da sua conta ficar pronta e libera os botões sozinha, sem
  precisar fechar e abrir o app.
- **Conectar:** o código de login aparece dentro do cartão da opção que você escolheu.
- **Chave própria (BYOK):** em Configurações › IA da equipe, conecte a sua chave de API da OpenRouter, da
  Anthropic (Claude) ou do Google Gemini. A chave é conferida no provedor e não aparece de novo.
- **Boas-vindas:** a instalação conta a sua própria história, da Grécia antiga, enquanto prepara tudo.

## 1.1.0-rc.4 (pré-versão de teste)

- **Conta de IA:** numa conta nova, a tela avisa que o motor de IA está ligando (até 1 minuto) e libera os botões
  sozinha; se o motor falhar, mostra o motivo e "Tentar de novo".
- **Minha conta:** foto de perfil e nome de exibição em Configurações. O avatar no canto abre Minha conta,
  Alternar conta e Sair.
- **Workspaces:** clicar no item da lista já entra nele; renomear fica em Configurações › Workspace, com
  confirmação; o nome dado ao criar já vem nas boas-vindas.
- **Barra de cima** mais limpa: busca no centro, ícones do mesmo tamanho à direita, avisos no Estado.
- **Desinstalar:** "Apagar também a conta e os dados do Ergon" remove tudo (inclusive o ambiente no WSL);
  desinstalar não volta mais para a instalação. Nenhuma janela de outro programa abre durante a instalação.

## 1.1.0-rc.3 (pré-versão de teste)

- **Workspaces:** o botão com o nome do workspace, na barra de cima, abre a visão geral de todos os seus (agentes,
  tarefas abertas, quem está trabalhando e o que aguarda você). Dali você entra em outro, renomeia ou cria um novo
  (uma empresa, um projeto, a vida pessoal), que nasce com a equipe e a cidade. A conta de IA vale para todos.

## 1.1.0-rc.2 (pré-versão de teste)

- Ao conectar a conta de IA, a equipe já ganha um modelo para começar (no plano gratuito, um modelo grátis; nunca
  um modelo "de ponta", que pede confirmação de custo). A tela diz qual foi e onde trocar.
- Textos da interface: quem faz é o agente, a equipe ou "o sistema", não "o Ergon".

## 1.1.0-rc.1 (pré-versão de teste)

- **Windows sem Docker:** o Ergon Desktop instala o Ergon inteiro sozinho. Ele cria um ambiente próprio no WSL do
  Windows (com o Docker dentro, sem Docker Desktop), baixa os componentes conferindo a assinatura de cada um,
  retoma downloads interrompidos e continua sozinho depois de um reinício. O Ergon só aparece para este computador.
- Pré-versão: não aparece para quem usa `ergon atualizar` nem como "versão mais recente". Para testar, baixe o
  instalador `.exe` desta página.
- Repositório organizado: na raiz ficam os instaladores e os guias; o código foi para `codigo-fonte/`.

## 1.0.1

- `ergon instalar` instala o Ergon numa pasta sua e põe o comando `ergon` no PATH: depois disso, `ergon` funciona
  de qualquer terminal e a pasta do zip pode ser apagada.
- `ergon remover` tira o Ergon do computador e guarda os dados (instalar de novo volta de onde parou);
  `ergon remover --tudo` apaga tudo, com confirmação.

## 1.0.0

Primeira versão pública do Ergon Community.

- Equipe de doze agentes com coordenação, conversa, quadro de tarefas e conclusão só com evidência.
- Cidade em pixel art com os agentes trabalhando, prédios, andares e personalização.
- Rotinas prontas (briefing, prazos, compromissos, contratos, conferência financeira e outras), com o que foi lido e
  conferido sempre à vista.
- Treinar: competências ensinadas a um agente, com revisão e aprovação antes do uso.
- Conexões com apps de tarefas, Microsoft 365 e Google (leitura) e WhatsApp experimental (somente leitura, com
  informações e riscos antes de conectar).
- Seis skins da cidade: Distrito Platina, Reino de Brumaverde, Base Siroco, Enseada Coral, Vila Ronrom e Cromo-9, com
  prédios, roupas, paisagem e personagens próprios.
- Loja de pacotes: oficiais assinados que vêm junto e funcionam sem internet; modelos da comunidade sob demanda.
- Dados cifrados com a sua senha, frase de recuperação, 2º fator opcional, backup conferido e restauração com desfazer.
- Instalação em Docker (Windows, macOS e Linux) e aplicativo desktop (Windows e Linux) na mesma versão.
