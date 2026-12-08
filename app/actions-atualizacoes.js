'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { clienteServico } from '@/lib/supabase/servico';
import { getPerfil, podeSetor } from '@/lib/perfil';

// Liga uma resposta da Atualização cadastral a um cliente.
// A tabela só libera leitura para o time; a gravação é feita pelo servidor depois de conferir o acesso ao Sucesso.
export async function vincularAtualizacao(formData) {
  const perfil = await getPerfil();
  if (!perfil || !podeSetor(perfil, 'sucesso')) throw new Error('Você não tem acesso ao Sucesso do Cliente.');
  const id = String(formData.get('id') || '');
  const cliente = String(formData.get('cliente_id') || '');
  const voltar = String(formData.get('voltar') || '/atualizacoes');
  if (!id || !cliente) throw new Error('Escolha o cliente.');

  // Confere que o cliente existe (com as permissões da pessoa)
  const { data: c } = await createClient().from('clientes').select('id').eq('id', cliente).maybeSingle();
  if (!c) throw new Error('Cliente não encontrado.');

  const sb = clienteServico();
  if (!sb) throw new Error('Falta a SUPABASE_SERVICE_ROLE_KEY na Vercel para salvar o vínculo.');
  const { error } = await sb.from('atualizacoes_cadastrais').update({ cliente_id: cliente }).eq('id', id).is('cliente_id', null);
  if (error) throw new Error(error.message);

  revalidatePath('/atualizacoes');
  revalidatePath(`/clientes/${cliente}`);
  redirect(voltar.startsWith('/atualizacoes') ? voltar : '/atualizacoes');
}
