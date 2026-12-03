// Galeria (rc.51, padronização, frente das conversas): os avisos do sistema na linha de evento, a linha de andamento da
// resposta, o erro na conversa e a sala (quem está aqui, a menção a você, as decisões fixadas). Só desenvolvimento, com
// dados de exemplo. Monta-se sozinha no fim da página: a Galeria só a importa (uma linha).
import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import '../padrao/conversas.css';
import { AvisoNaConversa } from '../components/AvisoNaConversa.tsx';
import { LinhaAndamento } from '../components/LinhaAndamento.tsx';
import { ErroDaConversa } from '../components/ErroDaConversa.tsx';
import { Decisoes, Rosto } from '../components/Salas.tsx';
import { avisoGravado, lerAviso, type CodigoAviso, type ValoresAviso } from '../../../shared/avisos-conversa.ts';
import type { PassoDaResposta } from '../lib/andamento.ts';

const nada = () => { /* a galeria não navega */ };
const EM = '2026-12-03T14:05:00Z';
const av = (c: CodigoAviso, v: ValoresAviso) => lerAviso(avisoGravado(c, v))!;

const PASSOS: PassoDaResposta[] = [
  { tipo: 'busca', detalhe: 'preço do frete Curitiba', ok: true, ms: 900 },
  { tipo: 'pagina', detalhe: 'transportadora.com.br/tabela', ok: true, ms: 1400 },
  { tipo: 'busca', detalhe: 'frete fracionado 2026', ok: false, ms: 300 },
  { tipo: 'programa', ok: true, ms: 2200 },
  { tipo: 'escreveu', ok: true, ms: 120 },
];

/** Os passos da resposta de exemplo (a linha abre com o clique). */
function useServidorDosPassos() {
  useEffect(() => {
    const antes = window.fetch;
    window.fetch = async (alvo: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof alvo === 'string' ? alvo : alvo instanceof URL ? alvo.href : alvo.url;
      if (/\/api\/runs\/run_gal\/passos/.test(url)) return new Response(JSON.stringify({ passos: PASSOS }), { status: 200, headers: { 'content-type': 'application/json' } });
      return antes(alvo, init);
    };
    return () => { window.fetch = antes; };
  }, []);
}

function Bloco({ nome, children }: { nome: string; children: React.ReactNode }) {
  return <div className="gal__peca" data-peca={nome} style={{ minWidth: 0 }}><h4>{nome}</h4><div className="dec-card" style={{ display: 'grid', gap: 6 }}>{children}</div></div>;
}

function Conteudo() {
  useServidorDosPassos();
  return (
    <div className="gal__pecas">
      <Bloco nome="avisos do sistema (linha de evento, frase pelo código)">
        <AvisoNaConversa aviso={av('planoDoCard', { numero: 92, n: 3, quem: 'Hipátia', lista: '1. Bruno: levantar os fretes\n2. Carla: montar a planilha\n3. Hipátia: revisar' })} em={EM} />
        <AvisoNaConversa aviso={av('cardTerminou', { quem: 'Bruno', numero: 93, faltam: '#94, #95' })} em={EM} />
        <AvisoNaConversa aviso={av('acaoFeitaSemContinuar', { nome: 'Gmail', quem: 'Hipátia', motivo: 'o limite de envios do dia acabou' })} em={EM} />
        <AvisoNaConversa aviso={av('primeiraMensagem', { canal: 'Telegram', nome: 'Ana Souza', quando: EM })} em={EM} />
        <AvisoNaConversa aviso={av('falhou', { motivo: 'a equipe não respondeu a tempo' })} em={EM} onTentar={nada} />
        <AvisoNaConversa aviso={av('interrompeu', {})} em={EM} />
        <div className="msg msg--system">Aviso antigo, sem código: segue como texto.</div>
      </Bloco>
      <Bloco nome="andamento da resposta (feito e trabalhando)">
        <LinhaAndamento runId="run_gal" nome="Hipátia" resumo={[{ tipo: 'busca', n: 2, falhou: 1 }, { tipo: 'pagina', n: 1 }, { tipo: 'programa', n: 1 }, { tipo: 'escreveu', n: 1 }]} />
        <LinhaAndamento runId="run_gal" nome="Hipátia" resumo={[{ tipo: 'busca', n: 2 }, { tipo: 'pagina', n: 3 }, { tipo: 'imagem', n: 1 }, { tipo: 'programa', n: 1 }, { tipo: 'arquivos', n: 2 }, { tipo: 'conta', n: 1 }, { tipo: 'memoria', n: 1 }]} />
        <LinhaAndamento runId="run_gal_vivo" nome="Hipátia" resumo={[{ tipo: 'busca', n: 1 }]} agora={{ passo: 'busca', detalhe: 'frete fracionado Curitiba' }} />
      </Bloco>
      <Bloco nome="erro na conversa">
        <ErroDaConversa erro={new TypeError('Failed to fetch')} onTentarDeNovo={nada} />
        <ErroDaConversa erro={{ status: 403, code: 'forbidden', message: 'O seu papel neste workspace é de leitura.' }} />
      </Bloco>
      <Bloco nome="sala: quem está aqui, menção a você, decisões">
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <Rosto nome="Rogério" agora /><Rosto nome="Bia" agora /><Rosto nome="Carla" /><small className="sala-membros__agora">2 aqui agora</small>
        </div>
        <Decisoes podeSoltar onIr={nada} onSoltar={nada} decisoes={[1, 2, 3, 4].map((i) => ({
          messageId: `msg_${i}`, texto: ['Fechado: o orçamento sai na sexta, com o frete fracionado.', 'A Carla assume a planilha de custos a partir de segunda.', 'Nada de envio para clientes antes da revisão da Hipátia.', 'Reunião com a transportadora fica para o dia 10.'][i - 1],
          autor: ['Rogério', 'Bia', 'Rogério', 'Carla'][i - 1], em: EM, por: 'Rogério', fixadaEm: EM }))} />
        <article className="smsg smsg--mencao">
          <span className="smsg__rosto"><Rosto nome="Bia" size={32} agora /></span>
          <div className="smsg__corpo">
            <div className="smsg__quem"><b>Bia</b><time className="muted small">14:05</time></div>
            <div className="smsg__selos"><span className="smsg__selo smsg__selo--mencao"><b aria-hidden="true">@</b>Menciona você</span></div>
            <p className="msg__body"><span className="mchip mchip--pessoa mchip--fixo">@Rogério</span> consegue aprovar o frete hoje?</p>
          </div>
        </article>
        <article className="smsg smsg--decidida">
          <span className="smsg__rosto"><Rosto nome="Rogério" size={32} /></span>
          <div className="smsg__corpo">
            <div className="smsg__quem"><b>Rogério</b><time className="muted small">14:07</time></div>
            <div className="smsg__selos"><span className="smsg__selo smsg__selo--decidida">Decidido</span></div>
            <p className="msg__body">Fechado: o orçamento sai na sexta, com o frete fracionado.</p>
          </div>
        </article>
      </Bloco>
    </div>
  );
}

function GaleriaConversas() {
  return (
    <main className="gal" data-gal="conversas-rc51">
      <section className="gal__sec" data-gal="conversas">
        <h2>Conversas (rc.51)</h2>
        <div className="gal__cols">
          {(['larga', '380'] as const).map((l) => (
            <div key={l} className={`gal__col gal__col--${l}`} data-largura={l}>
              <h3>{l === '380' ? '380 px' : '600 px'}</h3>
              <div className="gal__miolo"><Conteudo /></div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}

const lugar = document.createElement('div');
lugar.id = 'galeria-conversas';
document.body.appendChild(lugar);
createRoot(lugar).render(<GaleriaConversas />);
