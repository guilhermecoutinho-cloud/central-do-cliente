import Link from 'next/link';

// Troca entre o painel (visão geral), o quadro de tarefas e o arquivo (tarefas feitas guardadas) de um setor.
export default function SetorAbas({ slug, ativo }) {
  return (
    <div className="segmentos" role="group" aria-label="Visão do setor">
      <Link href={`/setor/${slug}/painel`} className={ativo === 'painel' ? 'ativo' : ''}>Painel</Link>
      <Link href={`/setor/${slug}`} className={ativo === 'tarefas' ? 'ativo' : ''}>Tarefas</Link>
      <Link href={`/setor/${slug}/arquivo`} className={ativo === 'arquivo' ? 'ativo' : ''}>Arquivo</Link>
    </div>
  );
}
