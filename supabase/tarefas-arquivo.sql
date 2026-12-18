-- =====================================================================
-- Arquivo de tarefas · tira dos quadros as tarefas já feitas, sem apagar nada
-- Rode UMA vez no Supabase > SQL Editor > New query > Run.
-- Pode rodar de novo sem quebrar. Não apaga nenhum dado.
--
-- O que faz:
-- 1. Cria a coluna "arquivada_em" na tabela de tarefas.
-- 2. Arquiva agora todas as tarefas com status "Feito" de todos os setores.
--    Elas somem dos quadros e de Minhas tarefas, mas ficam no Arquivo de cada
--    setor (Setor > Arquivo), com subtarefas, comentários e histórico, e podem
--    ser restauradas a qualquer momento.
-- =====================================================================

alter table public.tarefas add column if not exists arquivada_em timestamptz;

create index if not exists tarefas_arquivo_idx on public.tarefas (setor, arquivada_em);

-- Limpeza inicial: tudo que já foi feito vai para o arquivo
update public.tarefas
   set arquivada_em = now()
 where status = 'Feito'
   and arquivada_em is null;

-- Conferência: quantas tarefas ficaram no arquivo e quantas seguem abertas, por setor
select setor,
       count(*) filter (where arquivada_em is not null) as arquivadas,
       count(*) filter (where arquivada_em is null)     as nos_quadros
  from public.tarefas
 group by setor
 order by setor;
