// Atualização cadastral do Ambição: leitura das respostas (tabela atualizacoes_cadastrais)

export const corNps = (n) => (n === null || n === undefined || n === '' ? 'gray' : Number(n) >= 9 ? 'green' : Number(n) >= 7 ? 'amber' : 'coral');

// Nota da resposta (coluna nps ou dados.nps.nota)
export function notaDe(r) {
  const n = r?.nps ?? r?.dados?.nps?.nota;
  return n === null || n === undefined || n === '' || Number.isNaN(Number(n)) ? null : Number(n);
}

// Média e NPS clássico (% de 9–10 menos % de 0–6)
export function resumoNps(lista) {
  const notas = lista.map(notaDe).filter((n) => n !== null);
  if (!notas.length) return { media: null, nps: null, total: 0 };
  const promotores = notas.filter((n) => n >= 9).length;
  const detratores = notas.filter((n) => n <= 6).length;
  return {
    media: notas.reduce((s, n) => s + n, 0) / notas.length,
    nps: Math.round(((promotores - detratores) / notas.length) * 100),
    total: notas.length,
  };
}

const lista = (v) => (Array.isArray(v) ? v.filter((x) => x !== null && x !== undefined && String(x).trim() !== '').map(String) : v ? [String(v)] : []);

export function enderecoTexto(e) {
  if (!e || typeof e !== 'object') return '';
  const linha1 = [e.rua, e.numero].filter(Boolean).join(', ');
  const partes = [linha1 + (e.complemento ? ` (${e.complemento})` : ''), e.bairro, [e.cidade, e.uf].filter(Boolean).join('/'), e.cep ? 'CEP ' + e.cep : ''];
  return partes.map((p) => String(p || '').trim()).filter(Boolean).join(' · ');
}

// Os 4 blocos da resposta, já prontos para mostrar
export function blocos(r) {
  const d = r?.dados || {};
  const p = d.pessoa || {};
  const e = d.empresa || {};
  const i = d.interesses || {};
  const n = d.nps || {};
  return {
    pessoa: [
      ['Nome', p.nome || r.nome],
      ['Data de nascimento', p.data_nascimento],
      ['CPF', p.cpf || r.cpf],
      ['WhatsApp', p.whatsapp || r.whatsapp],
      ['E-mail', p.email || r.email],
      ['Endereço', enderecoTexto(p.endereco)],
    ],
    empresa: [
      ['Razão social', e.razao_social || r.empresa],
      ['CNPJ', e.cnpj || r.cnpj],
      ['Ramo', e.ramo || r.ramo],
      ['Faturamento anual', e.faturamento_anual || r.faturamento],
      ['Colaboradores', e.colaboradores ?? r.colaboradores],
      ['Endereço', enderecoTexto(e.endereco)],
    ],
    interesses: {
      fornecedores: [...lista(i.fornecedores), ...lista(i.fornecedores_outro).map((x) => 'Outro: ' + x)],
      segmentos: lista(i.cliente_ideal_segmentos),
      porte: lista(i.cliente_ideal_porte),
      descricao: i.cliente_ideal_descricao || '',
    },
    nps: { nota: notaDe(r), motivo: n.motivo || '' },
  };
}

// Data no formato brasileiro (aceita AAAA-MM-DD)
export const dataBr = (s) => (/^\d{4}-\d{2}-\d{2}/.test(String(s || '')) ? String(s).slice(0, 10).split('-').reverse().join('/') : s || '');

// Busca e filtros da tela
export function filtrar(respostas, { q, ramo, fat, vinc }) {
  const termo = String(q || '').toLowerCase().trim();
  const digitos = termo.replace(/\D/g, '');
  return respostas.filter((r) => {
    if (ramo && (r.ramo || '') !== ramo) return false;
    if (fat && (r.faturamento || '') !== fat) return false;
    if (vinc === 'sim' && !r.cliente_id) return false;
    if (vinc === 'nao' && r.cliente_id) return false;
    if (!termo) return true;
    const texto = [r.nome, r.empresa, r.dados?.empresa?.razao_social].join(' ').toLowerCase();
    return texto.includes(termo) || (digitos.length >= 4 && String(r.cnpj || '').replace(/\D/g, '').includes(digitos));
  });
}
