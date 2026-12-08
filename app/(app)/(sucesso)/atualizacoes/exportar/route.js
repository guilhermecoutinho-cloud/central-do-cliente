import { createClient } from '@/lib/supabase/server';
import { getPerfil, podeSetor } from '@/lib/perfil';
import { blocos, enderecoTexto, filtrar, notaDe } from '@/lib/atualizacoes';

export const dynamic = 'force-dynamic';

// Planilha (CSV) das respostas da Atualização cadastral, com os mesmos filtros da tela
export async function GET(request) {
  const perfil = await getPerfil();
  if (!perfil || !podeSetor(perfil, 'sucesso')) return new Response('Sem acesso', { status: 403 });

  const url = new URL(request.url);
  const filtros = Object.fromEntries(['q', 'ramo', 'fat', 'vinc'].map((k) => [k, url.searchParams.get(k) || '']));
  const supabase = createClient();
  const [{ data, error }, { data: clientes }] = await Promise.all([
    supabase.from('atualizacoes_cadastrais').select('*').order('criado_em', { ascending: false }),
    supabase.from('clientes').select('id, nome, empresa'),
  ]);
  if (error) return new Response('Erro: ' + error.message, { status: 500 });
  const nomeCliente = Object.fromEntries((clientes || []).map((c) => [c.id, c.empresa && c.empresa !== c.nome ? `${c.nome} · ${c.empresa}` : c.nome]));

  const cab = [
    'Enviado em', 'Nome', 'Data de nascimento', 'CPF', 'WhatsApp', 'E-mail', 'Endereço pessoal',
    'Razão social', 'CNPJ', 'Ramo', 'Faturamento anual', 'Colaboradores', 'Endereço da empresa',
    'Fornecedores que procura', 'Outro fornecedor', 'Cliente ideal: segmentos', 'Cliente ideal: porte', 'Cliente ideal: descrição',
    'Nota NPS', 'Motivo do NPS', 'Cliente vinculado', 'ID da resposta',
  ];
  const junta = (v) => (Array.isArray(v) ? v.filter(Boolean).join(', ') : v || '');
  const linhas = filtrar(data || [], filtros).map((r) => {
    const d = r.dados || {};
    const p = d.pessoa || {};
    const e = d.empresa || {};
    const i = d.interesses || {};
    const b = blocos(r);
    return [
      new Date(r.criado_em).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo' }),
      p.nome || r.nome, p.data_nascimento || '', p.cpf || r.cpf, p.whatsapp || r.whatsapp, p.email || r.email, enderecoTexto(p.endereco),
      e.razao_social || r.empresa, e.cnpj || r.cnpj, e.ramo || r.ramo, e.faturamento_anual || r.faturamento, e.colaboradores ?? r.colaboradores ?? '', enderecoTexto(e.endereco),
      junta(i.fornecedores), junta(i.fornecedores_outro), junta(i.cliente_ideal_segmentos), junta(i.cliente_ideal_porte), i.cliente_ideal_descricao || '',
      notaDe(r) ?? '', b.nps.motivo, r.cliente_id ? nomeCliente[r.cliente_id] || r.cliente_id : 'Sem vínculo', r.id,
    ];
  });

  // Ponto e vírgula + BOM: abre certinho no Excel em português
  const celula = (v) => {
    const s = String(v ?? '').replace(/\r?\n/g, ' ');
    return /[";]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const csv = '﻿' + [cab, ...linhas].map((l) => l.map(celula).join(';')).join('\r\n');
  const hoje = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="atualizacao-cadastral-ambicao-${hoje}.csv"`,
      'Cache-Control': 'no-store',
    },
  });
}
