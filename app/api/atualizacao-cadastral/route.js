// Webhook do formulário de Atualização Cadastral do Ambição.
// URL: https://<site-da-central>/api/atualizacao-cadastral
// O formulário (hospedado em qualquer domínio) envia as respostas para cá,
// e a Central grava no banco usando a função responder_atualizacao_cadastral.
// Opcional na Vercel: FORM_ORIGENS_PERMITIDAS = domínios separados por vírgula
// (ex.: https://ambicao.seudominio.com.br). Sem ela, aceita de qualquer domínio.

import { createClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from '@/lib/supabase/config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ORIGENS = (process.env.FORM_ORIGENS_PERMITIDAS || '')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

function cors(origin) {
  const permitido = !ORIGENS.length || ORIGENS.includes(origin);
  return {
    'Access-Control-Allow-Origin': permitido ? origin || '*' : ORIGENS[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function resposta(corpo, status, origin) {
  return new Response(JSON.stringify(corpo), {
    status,
    headers: { 'Content-Type': 'application/json', ...cors(origin) },
  });
}

export async function OPTIONS(request) {
  return new Response(null, { status: 204, headers: cors(request.headers.get('origin') || '') });
}

export async function POST(request) {
  const origin = request.headers.get('origin') || '';
  if (ORIGENS.length && origin && !ORIGENS.includes(origin)) {
    return resposta({ ok: false, erro: 'Origem não permitida' }, 403, origin);
  }

  let dados;
  try {
    const texto = await request.text();
    if (texto.length > 30000) return resposta({ ok: false, erro: 'Resposta grande demais' }, 413, origin);
    dados = JSON.parse(texto);
  } catch {
    return resposta({ ok: false, erro: 'Formato inválido' }, 400, origin);
  }
  if (!dados || typeof dados !== 'object' || !dados.pessoa || !dados.empresa) {
    return resposta({ ok: false, erro: 'Dados incompletos' }, 400, origin);
  }

  const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await supabase.rpc('responder_atualizacao_cadastral', { p_dados: dados });
  if (error) {
    console.error('[atualizacao-cadastral]', error.message);
    return resposta({ ok: false, erro: 'Não foi possível salvar' }, 400, origin);
  }
  return resposta({ ok: true }, 200, origin);
}