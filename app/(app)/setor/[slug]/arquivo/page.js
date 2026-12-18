import Link from 'next/link';
import { notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getPerfil, podeSetor } from '@/lib/perfil';
import { setorPorSlug } from '@/lib/setores';
import { CORES_GRUPO } from '@/lib/tarefas';
import { corAvatar, fmtData, iniciais } from '@/lib/util';
import { restaurarDoArquivo } from '@/app/actions-tarefas';
import SetorIcone from '@/components/SetorIcone';
import SetorAbas from '@/components/SetorAbas';
import SemAcesso from '@/components/SemAcesso';

export const metadata = { title: 'Arquivo de tarefas · Central da Empresa' };

const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
const TZ = 'America/Sao_Paulo';
const LIMITE = 1000;

// "2026-12" no fuso de Brasília
function mesDe(valor) {
  if (!valor) return '';
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit' }).formatToParts(new Date(valor));
  return p.find((x) => x.type === 'year').value + '-' + p.find((x) => x.type === 'month').value;
}
const nomeMes = (m) => (m ? `${MESES[Number(m.slice(5, 7)) - 1]} de ${m.slice(0, 4)}` : 'Sem data');

export default async function ArquivoSetor({ params, searchParams }) {
  const setor = setorPorSlug(params.slug);
  if (!setor) notFound();
  const perfil = await getPerfil();
  if (!podeSetor(perfil, setor.slug)) return <SemAcesso setor={setor.nome} />;
  if (perfil.semMigracao) {
    return <div className="card">Rode o arquivo supabase/central-empresa.sql no Supabase para ativar as tarefas.</div>;
  }

  const sp = searchParams || {};
  const filtros = { q: String(sp.q || '').trim(), mes: /^\d{4}-\d{2}$/.test(sp.mes || '') ? sp.mes : '', pessoa: String(sp.pessoa || '') };

  const supabase = createClient();
  const [{ data: tarefas, error }, { data: grupos }, { data: equipe }] = await Promise.all([
    supabase
      .from('tarefas')
      .select('id, titulo, prioridade, responsavel, prazo, grupo_id, concluida_em, arquivada_em, tarefa_atualizacoes(count)')
      .eq('setor', setor.slug)
      .not('arquivada_em', 'is', null)
      .order('arquivada_em', { ascending: false })
      .order('concluida_em', { ascending: false, nullsFirst: false })
      .limit(LIMITE),
    supabase.from('tarefa_grupos').select('id, nome, cor').eq('setor', setor.slug),
    supabase.from('equipe').select('user_id, nome').order('nome'),
  ]);

  const topo = (
    <div className="topo anim">
      <div className="pilha-p">
        <span className="selo"><SetorIcone slug={setor.slug} tamanho={24} />{setor.nome}</span>
        <h1 className="titulo">Arquivo de tarefas</h1>
        <span className="small" style={{ color: 'var(--texto3)' }}>Tarefas feitas que saíram do quadro. Nada foi apagado: dá para abrir e restaurar.</span>
      </div>
      <div className="linha">
        <SetorAbas slug={setor.slug} ativo="arquivo" />
      </div>
    </div>
  );

  if (error) {
    return (
      <>
        {topo}
        <div className="aviso t-amber">
          {/arquivada_em/.test(error.message)
            ? 'Falta ativar o arquivo de tarefas: rode o arquivo supabase/tarefas-arquivo.sql no SQL Editor do Supabase.'
            : 'Não foi possível carregar o arquivo: ' + error.message}
        </div>
      </>
    );
  }

  const todas = tarefas || [];
  const grupoPorId = Object.fromEntries((grupos || []).map((g) => [g.id, g]));
  const pessoaPorId = Object.fromEntries((equipe || []).map((p) => [p.user_id, p]));
  const quando = (t) => t.concluida_em || t.arquivada_em;

  const meses = [...new Set(todas.map((t) => mesDe(quando(t))))].filter(Boolean).sort().reverse();
  const pessoas = (equipe || []).filter((p) => todas.some((t) => t.responsavel === p.user_id));
  const busca = filtros.q.toLowerCase();
  const lista = todas.filter(
    (t) =>
      (!busca || t.titulo.toLowerCase().includes(busca)) &&
      (!filtros.mes || mesDe(quando(t)) === filtros.mes) &&
      (!filtros.pessoa || (filtros.pessoa === 'ninguem' ? !t.responsavel : t.responsavel === filtros.pessoa))
  );
  const filtrando = !!(filtros.q || filtros.mes || filtros.pessoa);

  // Agrupa por mês em que a tarefa foi concluída
  const porMes = [];
  for (const t of lista) {
    const m = mesDe(quando(t));
    let bloco = porMes.find((b) => b.mes === m);
    if (!bloco) porMes.push((bloco = { mes: m, itens: [] }));
    bloco.itens.push(t);
  }
  porMes.sort((a, b) => (a.mes < b.mes ? 1 : -1));

  return (
    <>
      {topo}

      {todas.length ? (
        <form className="card arq-filtros anim anim-2" role="search">
          <div className="campo" style={{ flex: '2 1 240px' }}>
            <label htmlFor="arq-q">Buscar</label>
            <input id="arq-q" name="q" defaultValue={filtros.q} placeholder="Nome da tarefa" />
          </div>
          <div className="campo" style={{ flex: '1 1 170px' }}>
            <label htmlFor="arq-mes">Concluída em</label>
            <select id="arq-mes" name="mes" defaultValue={filtros.mes}>
              <option value="">Todos os meses</option>
              {meses.map((m) => <option key={m} value={m}>{nomeMes(m)}</option>)}
            </select>
          </div>
          <div className="campo" style={{ flex: '1 1 170px' }}>
            <label htmlFor="arq-pessoa">Responsável</label>
            <select id="arq-pessoa" name="pessoa" defaultValue={filtros.pessoa}>
              <option value="">Todos</option>
              {pessoas.map((p) => <option key={p.user_id} value={p.user_id}>{p.nome}</option>)}
              {todas.some((t) => !t.responsavel) ? <option value="ninguem">Sem responsável</option> : null}
            </select>
          </div>
          <div className="linha" style={{ gap: 10, alignSelf: 'flex-end' }}>
            <button type="submit" className="btn">Filtrar</button>
            {filtrando ? <Link href={`/setor/${setor.slug}/arquivo`} className="btn-link">Limpar</Link> : null}
          </div>
        </form>
      ) : null}

      {todas.length === 0 ? (
        <section className="card anim anim-2">
          <div className="vazio">
            Nada no arquivo ainda. No <Link href={`/setor/${setor.slug}`}>quadro</Link>, use "Arquivar feitas" para guardar aqui as tarefas concluídas.
          </div>
        </section>
      ) : lista.length === 0 ? (
        <section className="card anim anim-3"><div className="vazio">Nenhuma tarefa arquivada com esses filtros.</div></section>
      ) : (
        porMes.map((b, i) => (
          <section key={b.mes} className={'card anim anim-' + Math.min(i + 3, 6)}>
            <div className="entre">
              <h2 className="h2">{nomeMes(b.mes)}</h2>
              <span className="small muted">{b.itens.length} {b.itens.length === 1 ? 'tarefa' : 'tarefas'}</span>
            </div>
            <div className="tabela-box">
              <table className="tabela cartoes arq-tabela">
                <thead>
                  <tr><th>Tarefa</th><th>Responsável</th><th>Concluída em</th><th>Prazo</th><th><span className="sr-only">Ações</span></th></tr>
                </thead>
                <tbody>
                  {b.itens.map((t) => {
                    const g = grupoPorId[t.grupo_id];
                    const p = pessoaPorId[t.responsavel];
                    const coment = t.tarefa_atualizacoes?.[0]?.count || 0;
                    const diaFeito = t.concluida_em ? new Date(t.concluida_em).toLocaleDateString('en-CA', { timeZone: TZ }) : null;
                    const noPrazo = t.prazo && diaFeito ? diaFeito <= t.prazo : null;
                    return (
                      <tr key={t.id}>
                        <td className="principal">
                          <span className="pilha-p" style={{ gap: 3 }}>
                            <Link href={`/tarefas/${t.id}`} style={{ fontWeight: 600, color: 'var(--texto)' }}>{t.titulo}</Link>
                            <span className="small muted arq-meta">
                              {g ? <><span className="arq-ponto" style={{ background: CORES_GRUPO[g.cor] || CORES_GRUPO.green }} aria-hidden="true" />{g.nome}</> : 'Sem grupo'}
                              {coment ? ` · ${coment} coment.` : ''}
                            </span>
                          </span>
                        </td>
                        <td data-label="Responsável">
                          {p ? (
                            <span className="linha" style={{ gap: 8, flexWrap: 'nowrap' }}>
                              <span className={'av t-' + corAvatar(p.user_id)} style={{ width: 26, height: 26, borderRadius: '50%', fontSize: 10, flex: 'none' }} aria-hidden="true">{iniciais(p.nome)}</span>
                              <span>{p.nome}</span>
                            </span>
                          ) : <span className="muted">—</span>}
                        </td>
                        <td data-label="Concluída em" className="arq-nowrap">{fmtData(t.concluida_em || t.arquivada_em)}</td>
                        <td data-label="Prazo" className="arq-nowrap">
                          {t.prazo ? (
                            <span className="linha" style={{ gap: 6, flexWrap: 'nowrap' }}>
                              {fmtData(t.prazo)}
                              {noPrazo === null ? null : <span className={'pill ' + (noPrazo ? 't-green' : 't-amber')}>{noPrazo ? 'no prazo' : 'atrasou'}</span>}
                            </span>
                          ) : <span className="muted">—</span>}
                        </td>
                        <td className="arq-acoes">
                          <form action={restaurarDoArquivo}>
                            <input type="hidden" name="id" value={t.id} />
                            <input type="hidden" name="setor" value={setor.slug} />
                            <button type="submit" className="btn btn-p btn-sec" title="Volta para o quadro, no mesmo grupo">Restaurar</button>
                          </form>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))
      )}

      {todas.length >= LIMITE ? <p className="small muted">Mostrando as {LIMITE} tarefas arquivadas mais recentes.</p> : null}
    </>
  );
}
