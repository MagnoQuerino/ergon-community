// Galeria (só desenvolvimento): as peças da padronização nas Configurações, na Ajuda e na conta (rc.51, pontos 3, 4, 9
// e 14), com o texto do dicionário. Importada numa linha em Galeria.tsx.
import '../padrao/config.css';
import { useState, type ReactNode } from 'react';
import { ComeceAqui } from '../components/ComeceAqui.tsx';
import { CampoBuscaConfig, ResultadosBuscaConfig } from '../components/BuscaConfig.tsx';
import { PadraoMuda } from '../components/PadraoMuda.tsx';
import { ErroCartao } from '../components/ErroCartao.tsx';
import { Estado } from '../components/Estado.tsx';
import { ApiError } from '../lib/api.ts';
import { estadoDaParte } from '../lib/estados-ajustes.ts';
import { useT } from '../i18n/index.ts';

const nada = () => { /* a galeria não navega */ };
/** uma peça com o seu nome (o id, que a medição também lê) */
const Peca = ({ id, children }: { id: string; children: ReactNode }) => <div className="gal__peca" data-peca={id}><h4>{id}</h4>{children}</div>;
const COORD = 'Atena'; // i18n-ok: nome de personagem (exemplo)

function Busca() {
  const [q, setQ] = useState('senha'); // i18n-ok: o texto de exemplo da busca
  return <><CampoBuscaConfig q={q} onQ={setQ} /><ResultadosBuscaConfig q={q} pode={() => true} onIr={nada} /></>;
}

export function GaleriaConfig({ larguras }: { larguras: Array<'larga' | '380'> }) {
  const t = useT();
  const pecas = () => (
    <div className="gal__pecas">
      <Peca id="busca"><Busca /></Peca>
      <Peca id="padrao">
        <div className="compactar"><label className="check"><input type="checkbox" defaultChecked /> {t('configuracoes.op.autorun.rotulo')}</label><PadraoMuda op="autorun" /></div>
        <div className="field field--limit"><label htmlFor="gal-rac">{t('configuracoes.op.raciocinio.rotulo')}</label><select id="gal-rac"><option>{t('configuracoes.ajustes.raciocinio.high')}</option></select><PadraoMuda op="raciocinio" /></div>
      </Peca>
      <Peca id="comece"><ComeceAqui coord={COORD} iaConectada onIr={nada} /></Peca>
      <Peca id="comece-compacto"><div className="onb__card"><ComeceAqui compacto coord={COORD} iaConectada={false} sem={['tarefas']} onIr={nada} /></div></Peca>
      <Peca id="erro">
        {/* i18n-ok: a mensagem crua do servidor, em inglês (fica recolhida no técnico) */}
        <ErroCartao titulo={t('configuracoes.erro.backup')} erro={new ApiError(400, 'x', 'Route POST:/api/admin/backup not found')} acoes={<button className="btn btn--sm">{t('configuracoes.erro.fechar')}</button>} />
      </Peca>
      <Peca id="saude">
        <ul className="sec-rows">{(['operacional', 'limitado', 'atencao', 'indisponivel'] as const).map((n) => <li key={n}><Estado e={estadoDaParte('backup', n)} /> <strong>{t(`configuracoes.saude.${n}`)}</strong></li>)}</ul>
      </Peca>
    </div>
  );
  return (
    <section className="gal__sec" data-gal="config">
      <h2>{t('configuracoes.titulo')} · {t('ajuda.comece.titulo')}</h2>
      <div className="gal__cols">
        {larguras.map((l) => (
          <div key={l} className={`gal__col gal__col--${l}`} data-largura={l}>
            <div className="gal__miolo">{pecas()}</div>
          </div>
        ))}
      </div>
    </section>
  );
}
