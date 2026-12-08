import { blocos, dataBr } from '@/lib/atualizacoes';
import { corNps } from '@/lib/atualizacoes';

// Os 4 blocos de uma resposta da Atualização cadastral (usado na tela própria e no dossiê do cliente)
function Linhas({ itens }) {
  const preenchidos = itens.filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '');
  if (!preenchidos.length) return <span className="small muted">Nada preenchido.</span>;
  return (
    <div className="at-linhas">
      {preenchidos.map(([k, v]) => (
        <div key={k} className="at-linha">
          <span className="small muted">{k}</span>
          <span>{k === 'Data de nascimento' ? dataBr(v) : String(v)}</span>
        </div>
      ))}
    </div>
  );
}

function Etiquetas({ titulo, itens }) {
  if (!itens.length) return null;
  return (
    <div className="pilha-p" style={{ gap: 6 }}>
      <span className="small muted">{titulo}</span>
      <span className="at-etiquetas">
        {itens.map((x) => <span key={x} className="pill t-gray">{x}</span>)}
      </span>
    </div>
  );
}

export default function DetalheAtualizacao({ resposta }) {
  const b = blocos(resposta);
  const i = b.interesses;
  const semInteresses = !i.fornecedores.length && !i.segmentos.length && !i.porte.length && !i.descricao;
  return (
    <div className="at-blocos">
      <section className="at-bloco">
        <span className="at-bloco-titulo">Pessoa</span>
        <Linhas itens={b.pessoa} />
      </section>
      <section className="at-bloco">
        <span className="at-bloco-titulo">Empresa</span>
        <Linhas itens={b.empresa} />
      </section>
      <section className="at-bloco">
        <span className="at-bloco-titulo">Interesses</span>
        {semInteresses ? <span className="small muted">Nada preenchido.</span> : null}
        <Etiquetas titulo="Fornecedores que procura" itens={i.fornecedores} />
        <Etiquetas titulo="Cliente ideal: segmentos" itens={i.segmentos} />
        <Etiquetas titulo="Cliente ideal: porte" itens={i.porte} />
        {i.descricao ? (
          <div className="pilha-p" style={{ gap: 4 }}>
            <span className="small muted">Cliente ideal: descrição</span>
            <span style={{ whiteSpace: 'pre-line' }}>{i.descricao}</span>
          </div>
        ) : null}
      </section>
      <section className="at-bloco">
        <span className="at-bloco-titulo">Opinião (NPS)</span>
        {b.nps.nota !== null ? (
          <span className="linha" style={{ gap: 10 }}>
            <span className={'at-nota t-' + corNps(b.nps.nota)}>{b.nps.nota}</span>
            <span className="small muted">de 0 a 10</span>
          </span>
        ) : <span className="small muted">Sem nota.</span>}
        {b.nps.motivo ? (
          <div className="pilha-p" style={{ gap: 4 }}>
            <span className="small muted">Motivo</span>
            <span style={{ whiteSpace: 'pre-line' }}>{b.nps.motivo}</span>
          </div>
        ) : null}
      </section>
    </div>
  );
}
