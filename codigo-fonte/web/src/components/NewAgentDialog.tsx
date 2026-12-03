import { useMemo, useRef, useState } from 'react';
import { useT } from '../i18n/index.ts';
import { api, errMsg } from '../lib/api.ts';
import { keepTyped, useSurface } from '../lib/surface.ts';
import { teamUrl, useGroupPages, type TeamSector } from '../lib/teamData.ts';
import { newSeed } from '../world/pack.ts';
import { AgentPreview } from './AgentPreview.tsx';
import { EffectPicker, effectsFor, useFxOptions, type FxChoice } from './EffectPicker.tsx';
import { Icon } from './Icon.tsx';
import { ErroCartao } from './ErroCartao.tsx';
import { MoveTray, type Pick } from './MoveTray.tsx';

const COLORS = ['#2f6f8f', '#8a5a2b', '#c2603a', '#3f7d4e', '#6b4f8f', '#a33b4c', '#2d5f5a', '#b07d1f', '#4a5a8c', '#7a6a3a'];
const SHOWN = 6;

/**
 * Novo agente: a prévia à esquerda é exatamente o boneco que será salvo (a semente e a cor vão junto na criação).
 * "Sortear outro" troca só a aparência; digitar, escolher setor, endereço ou efeito não sorteia de novo. Instruções,
 * ferramentas e modelo começam com o padrão do setor e ficam no perfil.
 */
export function NewAgentDialog({ onClose, onCreated }: { onClose: () => void; onCreated: (r: { id: string; name: string; sector: string; sectorReason: string | null }) => void }) {
  const t = useT();
  const ref = useRef<HTMLElement>(null);
  const [seed, setSeed] = useState(() => newSeed());
  const [color] = useState(() => COLORS[Math.floor(Math.random() * COLORS.length)]);
  const [name, setName] = useState(''); const [role, setRole] = useState('');
  const [sector, setSector] = useState<{ key: string; name: string } | null>(null); // null = automático
  const [place, setPlace] = useState<{ id: string; name: string } | null>(null); // null = primeiro lugar livre
  const [fx, setFx] = useState<FxChoice>({ mode: 'inherit' });
  const [tray, setTray] = useState<'sector' | 'structure' | null>(null);
  const [busy, setBusy] = useState(false); const [err, setErr] = useState<string | null>(null);
  const dirty = !!(name || role);
  const close = () => { if (!busy && keepTyped(dirty, t('equipe.novo.descartar'))) onClose(); };
  useSurface(ref, { onClose: close, modal: true, outside: true, active: !tray });
  const sectors = useGroupPages<TeamSector>((c) => `${teamUrl.sectors('', c, SHOWN)}&sample=0`, 'novo');
  const options = useFxOptions();
  const novoNome = t('equipe.novoAgente');
  const draft = useMemo(() => ({ name: name.trim() || novoNome, color, role, look_seed: seed }), [name, color, role, seed, novoNome]);
  const effects = effectsFor(fx, options, { name });
  const shownSectors = sectors.data?.items ?? [];
  const extraSector = sector && !shownSectors.some((s) => s.key === sector.key);

  const create = async () => {
    if (busy) return; // duplo clique não cria dois
    if (!name.trim() || !role.trim()) { setErr(t('equipe.novo.preencha')); return; }
    setBusy(true); setErr(null);
    try {
      const r = await api.post<{ id: string; sector: string; sectorReason: string | null }>('/api/agents', {
        name: name.trim(), role: role.trim(), sectorKey: sector?.key ?? 'auto', lookSeed: seed, color,
        ...(place ? { structureId: place.id } : {}), ...(fx.mode !== 'inherit' ? { fx } : {}),
      });
      onCreated({ ...r, name: name.trim() });
    } catch (e) { setErr(errMsg(e)); setBusy(false); }
  };

  const pick = (p: Pick) => {
    if (p.kind === 'sector') setSector({ key: p.key, name: p.name }); else setPlace({ id: p.id, name: p.name });
    setTray(null);
  };

  return (
    <div className="dlg-back">
      <section ref={ref} className="dlg newagent2" role="dialog" aria-modal="true" aria-labelledby="newagent-t">
        <header className="dlg__head">
          <h3 id="newagent-t">{t('equipe.novoAgente')}</h3>
          <button className="icon-btn" onClick={close} aria-label={t('equipe.novo.fechar')}><Icon name="x" /></button>
        </header>
        <form className="newagent2__body" onSubmit={(e) => { e.preventDefault(); void create(); }}>
          <div className="newagent2__look">
            <div className="newagent2__stage"><AgentPreview agent={draft} fx={effects} size={5} label={t('equipe.novo.previa', { nome: draft.name })} /></div>
            <button type="button" className="btn btn--ghost btn--block" onClick={() => setSeed(newSeed())}><Icon name="shuffle" size={14} /> {t('equipe.novo.sortear')}</button>
            <strong className="center">{draft.name}</strong>
            <span className="muted small center">{t('equipe.novo.mesmoBoneco')}</span>
          </div>
          <div className="newagent2__fields">
            <label className="field">{t('equipe.novo.nome')}<input required maxLength={40} placeholder={t('equipe.novo.nomeEx')} value={name} onChange={(e) => setName(e.target.value)} autoFocus /></label>
            <label className="field">{t('equipe.novo.faz')}<input required maxLength={80} placeholder={t('equipe.novo.fazEx')} value={role} onChange={(e) => setRole(e.target.value)} /></label>
            <div className="field"><span>{t('equipe.novo.setor')}</span>
              <div className="chips" role="group" aria-label={t('equipe.novo.setor')}>
                <button type="button" className={`chip chip--pick ${!sector ? 'is-on' : ''}`} aria-pressed={!sector} onClick={() => setSector(null)} title={t('equipe.novo.automaticoDica')}>{t('equipe.novo.automatico')}</button>
                {shownSectors.map((s) => <button key={s.key} type="button" className={`chip chip--pick ${sector?.key === s.key ? 'is-on' : ''}`} aria-pressed={sector?.key === s.key} onClick={() => setSector({ key: s.key, name: s.name })}>{s.name}</button>)}
                {extraSector && <button type="button" className="chip chip--pick is-on" aria-pressed>{sector!.name}</button>}
                {(sectors.data?.total ?? 0) > SHOWN && <button type="button" className="chip chip--pick" onClick={() => setTray('sector')}><Icon name="search" size={12} /> {t('equipe.novo.outroSetor')}</button>}
              </div>
            </div>
            <div className="field"><span>{t('equipe.novo.endereco')}</span>
              <div className="newagent2__place">
                <button type="button" className="newagent2__placebtn" onClick={() => setTray('structure')}>
                  <Icon name="pin" size={14} /> {place ? place.name : t('equipe.novo.primeiroLivre')}
                </button>
                {place && <button type="button" className="icon-btn" onClick={() => setPlace(null)} aria-label={t('equipe.novo.voltarPrimeiro')} title={t('equipe.novo.voltarPrimeiro')}><Icon name="x" size={14} /></button>}
              </div>
            </div>
            <div className="field"><span>{t('equipe.efeitos.grupo')}</span><EffectPicker value={fx} onChange={setFx} options={options} /></div>
            {err && <ErroCartao titulo={t('equipe.erro.criar')} erro={err} />}
          </div>
          <footer className="dlg__foot">
            <button type="button" className="btn btn--ghost" onClick={close}>{t('equipe.novo.cancelar')}</button>
            <button type="submit" className="btn btn--primary" aria-busy={busy}><Icon name="plus" size={14} /> {busy ? t('equipe.novo.criando') : t('equipe.novo.criar')}</button>
          </footer>
        </form>
      </section>
      {tray && <MoveTray agent={null} kinds={[tray]} initial={tray} title={tray === 'sector' ? t('equipe.novo.setorTitulo') : t('equipe.novo.enderecoTitulo')} onPick={pick} onClose={() => setTray(null)} />}
    </div>
  );
}
