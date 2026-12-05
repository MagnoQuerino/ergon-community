// A partição da tela em áreas, para várias equipes traduzirem ao mesmo tempo sem pisar umas nas outras: cada arquivo de
// tela pertence a UMA área, e a equipe da área só mexe nos arquivos dela, em pt/<area>.ts e en/<area>.ts. Os caminhos
// são a partir de web/src.
import type { NomeDaArea } from './pt/index.ts';

export const PARTICAO: { readonly [A in NomeDaArea]: readonly string[] } = {
  // a barra de cima, o menu, o avatar, a música, o workspace, o tema e as peças comuns
  geral: [
    'App.tsx', 'components/CommandPalette.tsx', 'components/WsCard.tsx', 'components/MusicButton.tsx', 'components/AccountMenu.tsx', 'components/Workspaces.tsx',
    'components/SeletorIdioma.tsx', 'components/ConfirmPopup.tsx', 'components/VirtualGrid.tsx', 'components/TextoLongo.tsx', 'components/Markdown.tsx',
    'components/FileViewer.tsx', 'components/ComputadorControle.tsx', 'components/Bloco.tsx', 'lib/theme.ts', 'lib/music.ts', 'lib/api.ts', 'lib/files.ts', 'lib/surface.ts', 'brand/Brand.tsx', 'brand/logo.ts',
    // rc.54: telas que já usavam a área e não estavam aqui
    'components/AvisoDeDownload.tsx', 'components/Estado.tsx', 'components/ErroCartao.tsx', 'components/OQueMuda.tsx', 'components/PainelDetalhes.tsx',
  ],
  // a Cidade, o Modo Foco, a Central de Trabalho e os rótulos desenhados na cidade
  cidade: [
    'views/AmbienteView.tsx', 'views/FocoView.tsx', 'components/CentralTrabalho.tsx', 'components/CityBar.tsx', 'components/StructureCard.tsx',
    'iso/engine.ts', 'iso/IsoScene.tsx', 'iso/architecture.ts', 'iso/cityThumb.ts', 'iso/theme.ts', 'lib/barra.ts', 'lib/ambient.ts',
    'world/areas.ts', 'world/buildings.ts', 'world/pack.ts',
    // rc.54: telas que já usavam a área e não estavam aqui
    'components/LegendaCidade.tsx',
  ],
  // os quadros (Tarefas e Fluxos da equipe), as colunas e mover cards
  quadro: ['components/Board.tsx', 'components/GerirQuadro.tsx', 'components/CamposDoQuadro.tsx', 'lib/cartao-tela.ts', 'views/TarefasView.tsx', 'views/EquipeView.tsx', 'components/MoveTray.tsx', 'lib/dragMove.ts', 'lib/work.ts'],
  // o card aberto
  tarefa: ['components/TaskDetail.tsx', 'components/EntregaDetalhes.tsx', 'components/CartaoExtras.tsx', 'components/TaskWork.tsx', 'lib/tarefa-tela.ts'],
  // as conversas
  conversas: ['components/ChatPanel.tsx', 'components/ChatCards.tsx', 'components/Comandos.tsx', 'components/ConversationDock.tsx', 'lib/conversations.ts', 'components/GravadorDeVoz.tsx', 'lib/gravador.ts', 'components/ConversaPorVoz.tsx', 'lib/conversa-voz.ts', 'components/NavegadorAoVivo.tsx', 'lib/navegador.ts', 'components/Salas.tsx', 'lib/mencoes.ts',
    // rc.51 (padronização): os avisos do sistema, o andamento do agente, o erro da conversa e o que as Salas mostram
    'components/AvisoNaConversa.tsx', 'lib/avisos-conversa.ts', 'components/LinhaAndamento.tsx', 'lib/andamento.ts', 'components/ErroDaConversa.tsx', 'lib/salas-tela.ts',
    // rc.54: telas que já usavam a área e não estavam aqui
    'components/AudioDaMensagem.tsx', 'components/AvisoDevolvido.tsx', 'components/CartaoAprovacao.tsx', 'components/CartaoModelo.tsx', 'components/FluxoAprovacao.tsx', 'components/MaisDoCampo.tsx',
    // rc.55: capilaridade
    'components/Compartilhar.tsx', 'lib/compartilhar-tela.ts',
  ],
  // a Equipe e criar agentes
  equipe: [
    'views/AgentesView.tsx', 'components/AgentProfile.tsx', 'components/NewAgentDialog.tsx', 'components/NewGroupDialog.tsx',
    'components/DistributionDialog.tsx', 'components/PersonalityPicker.tsx', 'components/EffectPicker.tsx', 'lib/team.ts',
  ],
  // a janela do agente e Treinar
  agente: ['components/AgentWindow.tsx', 'components/TrainTab.tsx', 'components/CompetenciasProntas.tsx', 'components/AdicionarCompetencia.tsx', 'lib/competencias-tela.ts',
    // rc.54: telas que já usavam a área e não estavam aqui
    'components/FichaAgente.tsx', 'components/MemoriaTab.tsx', 'components/VozDoAgente.tsx'],
  rotinas: ['views/RotinasView.tsx'],
  conexoes: ['views/ConexoesView.tsx', 'components/ConectoresProntos.tsx', 'components/OutroAplicativo.tsx', 'components/CartaoRegra.tsx', 'components/ModoLiberarTudo.tsx', 'components/PastasDoComputador.tsx', 'components/ModeloPadrao.tsx', 'components/ModelosPorTarefa.tsx', 'lib/modelos-tarefa.ts', 'lib/teams-app.ts', 'views/world/ConexoesNuvem.tsx',
    // rc.54: telas que já usavam a área e não estavam aqui
    'components/AcessoTotal.tsx', 'components/CanalDaEquipeWhatsApp.tsx', 'components/PontesDaLoja.tsx', 'components/PontesPanel.tsx'],
  // Documentos, Pacotes, a loja da Cidade e o World
  documentos: [
    'views/DocumentosView.tsx', 'components/Documento.tsx', 'components/RevisarDocumento.tsx', 'lib/documento.ts', 'views/PacotesPanel.tsx', 'views/LojaView.tsx', 'views/LojaPublicar.tsx', 'iso/StoreDialog.tsx', 'views/world/WorldPanel.tsx', 'views/world/WorldLinkDialog.tsx',
    'views/world/AlaNuvem.tsx', 'views/world/MundoView.tsx', 'views/world/ErgonAiConexoes.tsx', 'views/world/arte.ts', 'arte/figuras.ts', 'arte/Cena.tsx', 'views/world/Gestao.tsx', 'views/world/pessoas.ts', 'views/world/carrinho.ts',
    'views/world/SeloWorld.tsx', 'views/world/compra-rapida.ts', 'views/world/vivo.ts', 'views/world/EstadoWorld.tsx', 'views/world/Governanca.tsx', 'views/world/governanca.ts', 'views/world/governanca-nav.ts', 'views/world/Enfeites.tsx',
    // rc.54: telas que já usavam a área e não estavam aqui
    'views/world/CardNuvem.tsx', 'views/world/NuvemWs.tsx', 'views/world/ResumoFora.tsx', 'views/world/Sincronia.tsx', 'views/world/nuvem-cartao.ts', 'views/world/sinc-estado.ts',
  ],
  // Configurações, contas de IA, custo, Atualizações e Saúde
  configuracoes: [
    'views/ConfiguracaoView.tsx', 'components/AiAccounts.tsx', 'components/CapacidadesPanel.tsx', 'lib/recursos.ts', 'lib/custo.ts', 'views/AtualizacoesPanel.tsx', 'lib/atualizacoes.ts', 'views/SaudePanel.tsx',
    'components/AjustesEquipe.tsx', 'lib/ajustes.ts', 'components/ModelosEntrega.tsx', 'components/ComputadorAjustes.tsx', 'components/IdentidadeDocumentos.tsx',
    // rc.54: telas que já usavam a área e não estavam aqui
    'components/AparenciaPanel.tsx', 'components/AvisoDaTela.tsx', 'components/BuscaConfig.tsx', 'components/PadraoMuda.tsx', 'views/AtalhosPanel.tsx',
  ],
  // Entrar, Segurança, Minha conta e Pessoas
  conta: ['components/AuthFlow.tsx', 'components/TermosDeUso.tsx', 'views/SegurancaPanel.tsx', 'views/ContaPanel.tsx', 'views/PessoasPanel.tsx', 'components/BaixarMeusDados.tsx', 'lib/passkey.ts', 'components/AvisoDpdp.tsx',
    // rc.54: telas que já usavam a área e não estavam aqui
    'components/FreioPontes.tsx'],
  // a Ajuda, as dicas, o tour e as boas-vindas
  ajuda: ['views/AjudaView.tsx', 'components/Tips.tsx', 'components/Tour.tsx', 'components/Onboarding.tsx', 'components/RelatarProblema.tsx', 'lib/relato.ts',
    // rc.54: telas que já usavam a área e não estavam aqui
    'components/Chamados.tsx', 'components/ComeceAqui.tsx', 'components/IntegridadePanel.tsx'],
  // "Aguardando você", a Atividade e o que vem do servidor (lib/textos-tela.ts: ver COMO-TRADUZIR.md)
  // os blocos visuais dos agentes (rc.42): métricas, gráficos, tabelas, enquetes, relatórios
  visuais: ['visuais/Visual.tsx', 'visuais/blocos.tsx', 'visuais/previas.tsx', 'visuais/Enquete.tsx', 'visuais/Relatorio.tsx', 'visuais/Cena.tsx', 'visuais/contexto.ts', 'visuais/png.ts', 'visuais/realce.ts', 'visuais/conversa.ts', 'visuais/documento.tsx'],
  servidor: ['components/DecisionsPanel.tsx', 'views/OtherViews.tsx', 'lib/atividade.ts', 'lib/textos-tela.ts', 'lib/types.ts'],
};

/** Fora da varredura do teste-catraca: não é texto de tela escrito à mão. */
export const FORA_DA_VARREDURA: readonly string[] = [
  'components/simple-icons.ts', // gerado do Simple Icons: só os nomes das marcas, que não se traduzem
  'views/world/glossario-moeda.ts', // a lista do glossário (a moeda escrita nas duas línguas), não texto de tela
  'views/world/textos.ts', // o dicionário do World nas duas línguas (fica no módulo do World, com as conferências dele)
  'legal/termos.ts', // os termos de uso nas duas línguas (texto legal com versão própria: services/termos.ts no servidor)
  'legal/aviso-dpdp.ts', // rc.47: o aviso da Lei DPDP nos idiomas da tela (texto legal com versão própria: services/dpdp.ts no servidor)
  // a galeria dos cartões (rc.28): página só de desenvolvimento (web/galeria.html), com dados de exemplo; não vai para a versão publicada
  'galeria/Galeria.tsx',
  'galeria/conversas.tsx', // rc.51: o exemplo das telas da conversa na galeria (dados de exemplo)
  'galeria/main.tsx',
  'galeria/simular.ts',
  'galeria/conexoes-rotinas.tsx', // rc.51: Conexões e Rotinas na galeria, com dados de exemplo
  'galeria/equipe.tsx', // rc.51: a ficha do agente e a legenda da Cidade na galeria
  // a galeria dos blocos visuais (rc.42): página só de desenvolvimento (web/visuais.html), com dados de exemplo
  'galeria/visuais/main.tsx',
  'galeria/visuais/Pagina.tsx',
  'galeria/visuais/dados.ts',
];
