import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { corNps, filtrar, notaDe, resumoNps } from '@/lib/atualizacoes';
import { fmtData, fmtDataHora } from '@/lib/util';
import { vincularAtualizacao } from '@/app/actions-atualizacoes';
import DetalheAtualizacao from '@/components/DetalheAtualizacao';

export const metadata = { title: 'Atualização cadastral · Central da Empresa' };

const linkWhats = (w) => {
  const n = String(w || '').replace(/\D/g, '');
  return n.length >= 10 ? 'https://wa.me/' + (n.length <= 11 ? '55' + n : n) : null;
};

export default async function Atualizacoes({ searchParams }) {
  const sp = searchParams || {};
  const filtros = { q: sp.q || '', ramo: sp.ramo || '', fat: sp.fat || '', vinc: ['sim', 'nao'].includes(sp.vinc) ? sp.vinc : '' };
  const supabase = createClient();
  const [{ data: respostas, error }, { data: clientes }] = await Promise.all([
    supabase.from('atualizacoes_cadastrais').select('*').order('criado_em', { ascending: false }),
    supabase.from('clientes').select('id, nome, empresa, produto, status').order('nome'),
  ]);

  const topo = (
    <div className="topo anim">
      <div>
        <span className="eyebrow">Formulário de atualização cadastral do Ambição</span>
        <h1 className="titulo">Atualização cadastral</h1>
      </div>
      {!error ? (
        <a href={'/atualizacoes/exportar?' + new URLSearchParams(Object.entries(filtros).filter(([, v]) => v)).toString()} className="btn btn-sec">
          Exportar planilha
        </a>
      ) : null}
    </div>
  );
  if (error) {
    return (
      <>
        {topo}
        <div className="aviso t-amber">Não consegui ler as respostas ({error.message}). Confira se a tabela atualizacoes_cadastrais existe e se você tem o setor Sucesso.</div>
      </>
    );
  }

  const todas = respostas || [];
  const clientePorId = Object.fromEntries((clientes || []).map((c) => [c.id, c]));
  const lista = filtrar(todas, filtros);
  const vinculadas = todas.filter((r) => r.cliente_id).length;
  const n = resumoNps(todas);
  const ramos = [...new Set(todas.map((r) => r.ramo).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const faixas = [...new Set(todas.map((r) => r.faturamento).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const atual = sp.r ? todas.find((r) => r.id === sp.r) : null;
  const params = (extra) => {
    const p = new URLSearchParams(Object.entries({ ...filtros, ...extra }).filter(([, v]) => v));
    const s = p.toString();
    return '/atualizacoes' + (s ? '?' + s : '');
  };
  const filtrando = Object.values(filtros).some(Boolean);

  return (
    <>
      {topo}

      <div className="grid-kpi anim anim-1">
        <div className="kpi">
          <span className="muted">Respostas</span>
          <span className="valor">{todas.length}</span>
          <span className="small muted">{todas[0] ? 'última em ' + fmtData(todas[0].criado_em) : 'nenhuma ainda'}</span>
        </div>
        <div className="kpi">
          <span className="muted">Vinculadas a um cliente</span>
          <span className="valor">{vinculadas}</span>
          <span className="small muted">{todas.length - vinculadas} sem vínculo</span>
        </div>
        <div className="kpi">
          <span className="muted">Média do NPS</span>
          <span className="valor">{n.media === null ? '—' : n.media.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}</span>
          <span className="small muted">{n.total} {n.total === 1 ? 'nota' : 'notas'} de 0 a 10</span>
        </div>
        <div className="kpi">
          <span className="muted">NPS</span>
          <span className="valor" style={{ color: n.nps === null ? undefined : n.nps >= 50 ? 'var(--verde)' : n.nps >= 0 ? '#e2b65b' : 'var(--coral)' }}>{n.nps === null ? '—' : n.nps}</span>
          <span className="small muted">% de 9–10 menos % de 0–6</span>
        </div>
      </div>

      <form className="card at-filtros anim anim-2" role="search">
        <div className="campo" style={{ flex: '2 1 260px' }}>
          <label htmlFor="at-q">Buscar</label>
          <input id="at-q" name="q" defaultValue={filtros.q} placeholder="Nome, empresa ou CNPJ" />
        </div>
        <div className="campo" style={{ flex: '1 1 170px' }}>
          <label htmlFor="at-ramo">Ramo</label>
          <select id="at-ramo" name="ramo" defaultValue={filtros.ramo}>
            <option value="">Todos</option>
            {ramos.map((x) => <option key={x}>{x}</option>)}
          </select>
        </div>
        <div className="campo" style={{ flex: '1 1 170px' }}>
          <label htmlFor="at-fat">Faturamento</label>
          <select id="at-fat" name="fat" defaultValue={filtros.fat}>
            <option value="">Todas as faixas</option>
            {faixas.map((x) => <option key={x}>{x}</option>)}
          </select>
        </div>
        <div className="campo" style={{ flex: '1 1 150px' }}>
          <label htmlFor="at-vinc">Vínculo</label>
          <select id="at-vinc" name="vinc" defaultValue={filtros.vinc}>
            <option value="">Todas</option>
            <option value="sim">Vinculadas</option>
            <option value="nao">Sem vínculo</option>
          </select>
        </div>
        <div className="linha" style={{ gap: 10, alignSelf: 'flex-end' }}>
          <button type="submit" className="btn">Filtrar</button>
          {filtrando ? <Link href="/atualizacoes" className="btn-link">Limpar</Link> : null}
        </div>
      </form>

      <section className="card anim anim-3">
        <div className="entre">
          <h2 className="h2">Respostas</h2>
          <span className="small muted">{filtrando ? `${lista.length} de ${todas.length}` : `${todas.length}`} · clique numa linha para ver tudo</span>
        </div>
        {lista.length === 0 ? (
          <div className="vazio">{todas.length ? 'Nenhuma resposta com esses filtros.' : 'Ninguém respondeu o formulário ainda.'}</div>
        ) : (
          <div className="tabela-box">
            <table className="tabela cartoes at-tabela">
              <thead>
                <tr>
                  <th>Nome e empresa</th><th>CNPJ</th><th>Contato</th><th>Ramo</th><th>Faturamento</th><th>NPS</th><th>Enviado</th><th>Cliente</th>
                </tr>
              </thead>
              <tbody>
                {lista.map((r) => {
                  const nota = notaDe(r);
                  const c = r.cliente_id ? clientePorId[r.cliente_id] : null;
                  const w = linkWhats(r.whatsapp);
                  return (
                    <tr key={r.id} className={'at-linha-tab' + (atual?.id === r.id ? ' ativa' : '')}>
                      <td className="principal">
                        <Link href={params({ r: r.id })} className="at-abrir">
                          <span style={{ fontWeight: 600, color: 'var(--texto)' }}>{r.nome || 'Sem nome'}</span>
                          <span className="small muted">{r.empresa || '—'}</span>
                        </Link>
                      </td>
                      <td data-label="CNPJ" className="at-nowrap">{r.cnpj || '—'}</td>
                      <td data-label="Contato">
                        <span className="pilha-p at-sobre" style={{ gap: 2 }}>
                          {r.whatsapp ? (w ? <a href={w} target="_blank" rel="noreferrer" className="at-nowrap">{r.whatsapp}</a> : <span>{r.whatsapp}</span>) : null}
                          {r.email ? <a href={'mailto:' + r.email} className="small at-email">{r.email}</a> : null}
                          {!r.whatsapp && !r.email ? '—' : null}
                        </span>
                      </td>
                      <td data-label="Ramo">{r.ramo || '—'}</td>
                      <td data-label="Faturamento">{r.faturamento || '—'}</td>
                      <td data-label="NPS">{nota === null ? <span className="muted">—</span> : <span className={'at-nota pequena t-' + corNps(nota)}>{nota}</span>}</td>
                      <td data-label="Enviado" className="at-nowrap small" style={{ color: 'var(--texto3)' }}>{fmtData(r.criado_em)}</td>
                      <td data-label="Cliente">
                        {c ? (
                          <Link href={`/clientes/${c.id}?aba=dossie&sec=formularios`} className="at-sobre">{c.nome}</Link>
                        ) : r.cliente_id ? (
                          <Link href={`/clientes/${r.cliente_id}?aba=dossie&sec=formularios`} className="at-sobre">Abrir cliente</Link>
                        ) : (
                          <span className="pill t-amber">Sem vínculo</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {atual ? (
        <div className="painel-fundo" role="presentation">
          <Link href={params({})} className="painel-fechar-fundo" aria-label="Fechar" scroll={false} />
          <aside className="painel-lateral at-painel" role="dialog" aria-label={'Atualização cadastral de ' + (atual.nome || '')}>
            <div className="entre">
              <span className="small muted">Enviado em {fmtDataHora(atual.criado_em)}</span>
              <Link href={params({})} className="btn-link" scroll={false}>Fechar</Link>
            </div>
            <div className="pilha-p" style={{ gap: 4 }}>
              <h2 className="titulo-m" style={{ margin: 0 }}>{atual.nome || 'Sem nome'}</h2>
              <span style={{ color: 'var(--texto2)' }}>{atual.empresa}</span>
            </div>

            {atual.cliente_id ? (
              <div className="card-2 entre" style={{ padding: '12px 14px' }}>
                <span className="small">
                  Vinculada a <b>{clientePorId[atual.cliente_id]?.nome || 'cliente'}</b>
                  {clientePorId[atual.cliente_id]?.empresa ? ' · ' + clientePorId[atual.cliente_id].empresa : ''}
                </span>
                <Link href={`/clientes/${atual.cliente_id}?aba=dossie&sec=formularios`} className="small" style={{ fontWeight: 600 }}>Abrir dossiê</Link>
              </div>
            ) : (
              <form action={vincularAtualizacao} className="card-2 pilha-p" style={{ gap: 10, padding: 14 }}>
                <input type="hidden" name="id" value={atual.id} />
                <input type="hidden" name="voltar" value={params({ r: atual.id })} />
                <label htmlFor="at-cli" className="small" style={{ fontWeight: 600 }}>Sem vínculo: escolha o cliente</label>
                <div className="linha" style={{ gap: 8 }}>
                  <select id="at-cli" name="cliente_id" required defaultValue="" className="input" style={{ flex: 1, minWidth: 0 }}>
                    <option value="" disabled>Escolher cliente…</option>
                    {(clientes || []).map((c) => (
                      <option key={c.id} value={c.id}>{c.nome}{c.empresa && c.empresa !== c.nome ? ' · ' + c.empresa : ''}{c.status === 'encerrado' ? ' (encerrado)' : ''}</option>
                    ))}
                  </select>
                  <button type="submit" className="btn">Vincular</button>
                </div>
              </form>
            )}

            <DetalheAtualizacao resposta={atual} />
          </aside>
        </div>
      ) : null}
    </>
  );
}
