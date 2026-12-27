{
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = n => 'R$ ' + Math.round(n).toLocaleString('pt-BR');
const kmf = n => n == null ? 'km não informada' : n.toLocaleString('pt-BR') + ' km';
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const CORES = { branco: '#ffffff', prata: '#c0c6cc', preto: '#111111', cinza: '#6b7278', vermelho: '#d1192b', azul: '#1f5fd1', verde: '#2f8a4a', bege: '#d8c7a0', marrom: '#6e4a2e', amarelo: '#f2c200', dourado: '#c28b00', vinho: '#7a1020', laranja: '#e17000' };
const FONTES = { mobiauto: 'Mobiauto', olx: 'OLX', chavesnamao: 'Chaves na Mão', socarrao: 'SóCarrão', webmotors: 'Webmotors', icarros: 'iCarros', kavak: 'Kavak' };
const HEART = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21s-7.5-4.6-9.6-9.2C1 8.6 3 5 6.6 5c2 0 3.4 1.1 4.4 2.5C12 6.1 13.4 5 15.4 5 19 5 21 8.6 19.6 11.8 17.5 16.4 12 21 12 21z"/></svg>';
const ANO_ATUAL = new Date().getFullYear();

// Confiança de cada site: base da nota de segurança dos anúncios dele
const CONFIANCA = {
  mobiauto: { base: 30, vendedor: 'Loja', nivel: 'Alta', motivo: 'Só lojas e concessionárias com CNPJ anunciam; o site compara o preço com o mercado.' },
  chavesnamao: { base: 25, vendedor: 'Loja', nivel: 'Alta', motivo: 'Quase só lojas cadastradas, com endereço e telefone da loja no anúncio.' },
  socarrao: { base: 15, vendedor: 'Loja ou particular', nivel: 'Média', motivo: 'Site nascido em Curitiba, com lojas e particulares. Lojas parceiras mostram selo de garantia de 1 ano.' },
  olx: { base: 0, vendedor: 'Loja ou particular', nivel: 'Média', motivo: 'Qualquer pessoa anuncia sem verificação. É onde mais acontecem golpes de falso vendedor.' },
};
const NIVEIS = [['alta', 'Segurança alta', 60], ['media', 'Segurança média', 40], ['baixa', 'Segurança baixa', -Infinity]];
const nivelDe = n => NIVEIS.find(([, , min]) => n >= min);

let cars = [], meta = {};
const st = { fonte: new Set(), mk: new Set(), tr: new Set(), cor: new Set() };
let favs = new Set(store.get('pc-favs', []));
let cmp = new Set(store.get('pc-cmp', []));
let view = store.get('pc-view', 'grid');
let limit = 24;

const mediana = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

function prepara(lista) {
  // média de preço por modelo e ano (todas as fontes), usada para dizer se o carro está barato
  const grupos = {};
  for (const c of lista) (grupos[`${c.marca}|${c.modelo}|${c.ano}`] ??= []).push(c.preco);
  const porModelo = {};
  for (const c of lista) (porModelo[`${c.marca}|${c.modelo}`] ??= []).push(c);
  for (const c of lista) {
    c.cor = (c.cor || '').toLowerCase();
    const g = grupos[`${c.marca}|${c.modelo}|${c.ano}`];
    c.ref = g.length >= 3 ? mediana(g) : null;
    c.diff = c.ref ? Math.round((c.preco / c.ref - 1) * 100) : null;
    const idade = Math.max(0, ANO_ATUAL - c.ano);
    const kmAno = c.km == null ? 15000 : idade ? c.km / idade : c.km;
    c.avisos = [];
    if (c.km != null && c.km < 1000 && c.ano < ANO_ATUAL - 1) c.avisos.push('Km informada parece errada');
    if (c.diff != null && c.diff <= -30) c.avisos.push('Preço muito abaixo da média: cuidado com golpe');
    if (c.km == null) c.avisos.push('Sem km no anúncio');
    c.suspeito = c.avisos.length > 0 && !(c.avisos.length === 1 && c.km == null);
    // nível de segurança: site + dados completos + preço coerente
    const conf = CONFIANCA[c.fonte] || { base: 20, vendedor: 'Não informado' };
    c.vendedor = conf.vendedor;
    c.motivosSeg = [];
    let seg = conf.base;
    c.motivosSeg.push(`${FONTES[c.fonte] || c.fonte}: ${conf.vendedor === 'Loja' ? 'anúncio de loja' : 'pode ser particular'}`);
    if (c.km != null && c.km >= 1000) { seg += 10; } else c.motivosSeg.push('km ausente ou estranha');
    if (c.cidade) seg += 10; else c.motivosSeg.push('cidade não informada');
    if (c.diff == null) seg += 5;
    else if (c.diff > -25 && c.diff < 20) seg += 10;
    else if (c.diff <= -30) { seg -= 30; c.motivosSeg.push('preço muito abaixo da média'); }
    else c.motivosSeg.push('preço fora da média');
    if (c.selo) seg += 5;
    if (c.garantia) { seg += 10; c.motivosSeg.push('loja oferece garantia de 1 ano'); }
    if (c.km != null && c.km < 1000 && c.ano < ANO_ATUAL - 1) seg -= 25;
    c.seg = Math.max(0, Math.min(100, seg + 20));
    c.nivel = nivelDe(c.seg)[0];
    const selo = c.selo === 'super' ? 22 : c.selo === 'bom' ? 14 : 0;
    const desc = c.diff == null ? 0 : Math.max(-15, Math.min(20, -c.diff));
    c.score = Math.round(selo + desc + Math.max(0, 30 - idade * 3) + (kmAno < 12000 ? 15 : kmAno < 18000 ? 8 : 0) + (c.km != null && c.km < 60000 ? 8 : 0) + (c.cambio === 'Automático' ? 10 : 0) - (c.suspeito ? 30 : 0) + Math.round((c.seg - 50) / 5));
    c.barato = c.selo || (c.diff != null && c.diff <= -5);
    c.busca = `${c.marca} ${c.modelo} ${c.versao} ${c.cidade} ${c.uf}`.toLowerCase();
  }
  return lista;
}

const chips = (el, key, vals, lab = v => esc(v)) => {
  $(el).innerHTML = vals.map(v => `<button type="button" data-k="${key}" data-v="${esc(v)}" aria-pressed="false">${lab(v)}</button>`).join('');
};
const opts = (el, vals, todos) => { $(el).innerHTML = `<option value="">${todos}</option>` + vals.map(v => `<option>${esc(v)}</option>`).join(''); };

function montaFiltros() {
  const uniq = k => [...new Set(cars.map(c => c[k]).filter(Boolean))];
  chips('fFonte', 'fonte', uniq('fonte'), v => esc(FONTES[v] || v));
  chips('fMk', 'mk', uniq('marca').sort());
  chips('fTr', 'tr', ['Automático', 'Manual']);
  const cores = uniq('cor').sort((a, b) => cars.filter(c => c.cor === b).length - cars.filter(c => c.cor === a).length);
  chips('fCor', 'cor', cores, v => `<span class="dot" style="background:${CORES[v] || '#999'}"></span>${esc(cap(v))}`);
  opts('ano', uniq('ano').sort((a, b) => b - a), 'Qualquer');
  opts('cat', uniq('categoria').sort(), 'Todas');
  opts('uf', uniq('uf').sort(), 'Todos');
  const rp = meta.regiaoPadrao;
  $('reg').innerHTML = (rp ? `<option value="local">${esc(rp.nome)}</option><option value="estado">Todo o ${esc(UF_NOME[ufLocal()] || ufLocal())}</option>` : '') + '<option value="">Brasil todo</option>';
}
const UF_NOME = { PR: 'Paraná', SP: 'São Paulo', SC: 'Santa Catarina', RS: 'Rio Grande do Sul', MG: 'Minas Gerais', RJ: 'Rio de Janeiro' };
const ufLocal = () => meta.regiaoPadrao?.uf || 'PR';
const cidadesLocal = () => new Set(meta.regiaoPadrao?.cidades || []);
const naRegiao = (c, reg) => !reg || (reg === 'local' ? cidadesLocal().has(c.cidade) : c.uf === ufLocal());

const campos = ['reg', 'seg', 'q', 'pmin', 'pmax', 'ano', 'km', 'cat', 'uf', 'ord'];
const checks = ['bom', 'fav'];
function salvaFiltros() {
  const f = { fonte: [...st.fonte], mk: [...st.mk], tr: [...st.tr], cor: [...st.cor] };
  for (const id of campos) f[id] = $(id).value;
  for (const id of checks) f[id] = $(id).checked;
  store.set('pc-filtros', f);
}
function carregaFiltros() {
  const f = store.get('pc-filtros', null);
  if (!f) return;
  // ignora filtros salvos que não existem mais nos anúncios (não haveria botão para desligar)
  const botoes = [...document.querySelectorAll('.chips button')];
  for (const k in st) (f[k] || []).forEach(v => { if (botoes.some(b => b.dataset.k === k && b.dataset.v === v)) st[k].add(v); });
  for (const id of campos) if (f[id] != null && [...($(id).options || [{ value: f[id] }])].some(o => o.value === f[id] || o.text === f[id])) $(id).value = f[id];
  for (const id of checks) if (f[id] != null) $(id).checked = f[id];
}
function syncChips() { for (const b of document.querySelectorAll('.chips button')) b.setAttribute('aria-pressed', st[b.dataset.k].has(b.dataset.v)); }

function filtrados() {
  const q = $('q').value.trim().toLowerCase(), pmin = +$('pmin').value || 0, pmax = +$('pmax').value || Infinity;
  const reg = $('reg').value;
  const ano = +$('ano').value || 0, km = +$('km').value || Infinity, cat = $('cat').value, uf = $('uf').value;
  const bom = $('bom').checked, fav = $('fav').checked, seg = $('seg').value;
  const r = cars.filter(c =>
    naRegiao(c, reg) && (!st.fonte.size || st.fonte.has(c.fonte)) && (!st.mk.size || st.mk.has(c.marca)) && (!st.tr.size || st.tr.has(c.cambio)) && (!st.cor.size || st.cor.has(c.cor)) &&
    c.preco >= pmin && c.preco <= pmax && c.ano >= ano && (km === Infinity || (c.km != null && c.km <= km)) && (!cat || c.categoria === cat) && (!uf || c.uf === uf) &&
    (!bom || c.barato) && (!seg || (seg === 'alta' ? c.nivel === 'alta' : c.nivel !== 'baixa')) && (!fav || favs.has(String(c.id))) && (!q || q.split(/\s+/).every(w => c.busca.includes(w))));
  const o = $('ord').value;
  const sorts = {
    score: (a, b) => b.score - a.score || a.preco - b.preco, p: (a, b) => a.preco - b.preco, '-p': (a, b) => b.preco - a.preco,
    '-ano': (a, b) => b.ano - a.ano || (a.km ?? 1e9) - (b.km ?? 1e9), km: (a, b) => (a.km ?? 1e9) - (b.km ?? 1e9),
    diff: (a, b) => (a.diff ?? 99) - (b.diff ?? 99),
    seg: (a, b) => b.seg - a.seg || b.score - a.score,
  };
  return r.sort(sorts[o] || sorts.score);
}

const diffTxt = c => c.diff == null ? '' : c.diff <= -1 ? `<span class="diff down">${-c.diff}% abaixo da média</span>` : c.diff >= 1 ? `<span class="diff up">${c.diff}% acima da média</span>` : '<span class="diff up">na média</span>';
const segTag = c => { const [k, nome] = nivelDe(c.seg); return `<div class="seg seg-${k}" title="${esc(c.motivosSeg.join('; '))}">${nome} · ${c.seg}/100 · ${esc(c.vendedor)}</div>`; };
const selo = c => c.selo === 'super' ? '<span class="tag t2">Super preço</span>' : c.selo === 'bom' ? '<span class="tag t1">Bom preço</span>' : '';

function card(c) {
  const id = String(c.id);
  return `<div class="car">
<a class="lnk" href="${esc(c.url)}" target="_blank" rel="noopener">
<div class="top"><div><div class="mk">${esc(c.marca)} <span class="src">${esc(FONTES[c.fonte] || c.fonte)}</span></div><h3>${esc(c.modelo)}</h3></div>${selo(c)}</div>
<div class="ver">${esc(c.versao)}</div>
<div class="price">${brl(c.preco)}</div>${diffTxt(c)}
${segTag(c)}
<div class="specs"><span>${c.ano}${c.anoModelo && c.anoModelo !== c.ano ? '/' + c.anoModelo : ''}</span><span>${kmf(c.km)}</span><span>${esc(c.cambio)}</span>${c.cor ? `<span><span class="dot" style="background:${CORES[c.cor] || '#999'};vertical-align:-2px"></span> ${esc(c.cor)}</span>` : ''}<span>${esc(c.categoria)}</span></div>
${c.avisos.map(a => `<div class="warn">${esc(a)}</div>`).join('')}
<div class="loc">${esc([c.cidade, c.uf].filter(Boolean).join(' - ') || 'Local não informado')} · nota ${c.score}</div></a>
<div class="acts"><button type="button" data-fav="${esc(id)}" aria-pressed="${favs.has(id)}" aria-label="Favoritar">${HEART}${favs.has(id) ? 'Salvo' : 'Salvar'}</button><button type="button" data-cmp="${esc(id)}" aria-pressed="${cmp.has(id)}">${cmp.has(id) ? 'Comparando' : 'Comparar'}</button></div>
</div>`;
}

function tabela(r) {
  return `<div class="scroll"><table><thead><tr><th>Carro</th><th>Preço</th><th>Média</th><th>Ano</th><th>Km</th><th>Câmbio</th><th>Cor</th><th>Local</th><th>Site</th><th>Segurança</th><th></th></tr></thead><tbody>${r.map(c => `<tr>
<td><a href="${esc(c.url)}" target="_blank" rel="noopener"><b>${esc(c.marca + ' ' + c.modelo)}</b></a><br>${esc(c.versao)}${c.avisos.length ? `<br><span class="warn">${esc(c.avisos[0])}</span>` : ''}</td>
<td class="n">${brl(c.preco)}</td><td class="n">${c.diff == null ? '' : (c.diff > 0 ? '+' : '') + c.diff + '%'}</td><td>${c.ano}</td><td class="n">${c.km == null ? '' : c.km.toLocaleString('pt-BR')}</td><td>${esc(c.cambio)}</td><td>${esc(c.cor)}</td><td>${esc([c.cidade, c.uf].filter(Boolean).join(' - '))}</td><td>${esc(FONTES[c.fonte] || c.fonte)}</td><td><span class="seg seg-${c.nivel}">${c.seg}</span></td>
<td><div class="acts"><button type="button" data-fav="${esc(String(c.id))}" aria-pressed="${favs.has(String(c.id))}" aria-label="Favoritar">${HEART}</button><button type="button" data-cmp="${esc(String(c.id))}" aria-pressed="${cmp.has(String(c.id))}">Comparar</button></div></td></tr>`).join('')}</tbody></table></div>`;
}

function links() {
  const mk = st.mk.size === 1 ? [...st.mk][0].toLowerCase() : '';
  const reg = $('reg').value;
  const tr = st.tr.size === 1 ? (st.tr.has('Automático') ? 'cambio-automatico' : 'cambio-manual') : '';
  const co = st.cor.size === 1 ? 'cor-' + [...st.cor][0] : '';
  const parts = [tr, co].filter(Boolean).join('/');
  const local = reg === 'local' ? 'pr-curitiba' : reg === 'estado' ? 'pr' : 'brasil';
  const mob = `https://www.mobiauto.com.br/comprar/carros/${local}${mk ? '/' + mk : ''}${parts ? '/s/' + parts : ''}`;
  const olxM = { volkswagen: 'vw-volkswagen' }[mk] || mk;
  const gb = st.tr.size === 1 ? (st.tr.has('Automático') ? '?gb=2' : '?gb=1') : '';
  const olxLoc = reg === 'local' ? '/estado-pr/regiao-de-curitiba-e-paranagua' : reg === 'estado' ? '/estado-pr' : '';
  const olx = 'https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios' + (olxM ? '/' + olxM : '') + olxLoc + gb;
  const cnm = `https://www.chavesnamao.com.br/carros/${reg ? 'pr-curitiba' : 'brasil'}/${mk ? mk + '/' : ''}`;
  const wm = reg ? 'https://www.webmotors.com.br/carros-usados/pr-curitiba' + (mk ? '/' + mk : '') : 'https://www.webmotors.com.br/carros/estoque' + (mk ? '/' + mk : '');
  const sc = 'https://www.socarrao.com.br/curitiba-regiao';
  $('ext').innerHTML = `Ver todos os anúncios desta busca em <a href="${mob}" target="_blank" rel="noopener">Mobiauto</a>, <a href="${olx}" target="_blank" rel="noopener">OLX</a>, <a href="${cnm}" target="_blank" rel="noopener">Chaves na Mão</a>, <a href="${sc}" target="_blank" rel="noopener">SóCarrão</a> ou <a href="${wm}" target="_blank" rel="noopener">Webmotors</a>.`;
}

function render() {
  const r = filtrados();
  $('count').textContent = r.length + (r.length === 1 ? ' carro' : ' carros');
  const vis = r.slice(0, limit);
  $('list').innerHTML = !r.length ? '<div class="empty">Nenhum carro com esses filtros. Tente aumentar o preço máximo, tirar a cor ou escolher "Qualquer" no nível de segurança.</div>'
    : view === 'grid' ? `<div class="grid">${vis.map(card).join('')}</div>` : tabela(vis);
  $('more').hidden = r.length <= limit;
  $('vGrid').setAttribute('aria-pressed', view === 'grid');
  $('vList').setAttribute('aria-pressed', view === 'list');
  links();
  cmpBar();
  salvaFiltros();
}

function cmpBar() {
  $('cmpBar').hidden = cmp.size === 0;
  $('cmpN').textContent = `${cmp.size} de 4 para comparar`;
}
function compara() {
  const sel = cars.filter(c => cmp.has(String(c.id)));
  if (!sel.length) return;
  const min = (f, inv) => { const v = sel.map(f).filter(x => x != null); return inv ? Math.max(...v) : Math.min(...v); };
  const linhas = [
    ['Preço', c => brl(c.preco), c => c.preco === min(x => x.preco)],
    ['Diferença da média', c => c.diff == null ? 'sem dados' : (c.diff > 0 ? '+' : '') + c.diff + '%', c => c.diff != null && c.diff === min(x => x.diff)],
    ['Ano', c => c.ano + (c.anoModelo !== c.ano ? '/' + c.anoModelo : ''), c => c.ano === min(x => x.ano, 1)],
    ['Km', c => kmf(c.km), c => c.km != null && c.km === min(x => x.km)],
    ['Câmbio', c => esc(c.cambio)], ['Cor', c => esc(cap(c.cor))], ['Categoria', c => esc(c.categoria)],
    ['Local', c => esc([c.cidade, c.uf].filter(Boolean).join(' - '))], ['Site', c => esc(FONTES[c.fonte] || c.fonte)],
    ['Nota', c => c.score, c => c.score === min(x => x.score, 1)],
    ['Segurança', c => `${c.seg}/100 (${nivelDe(c.seg)[1].replace('Segurança ', '')})`, c => c.seg === min(x => x.seg, 1)],
    ['Vendedor', c => esc(c.vendedor)],
    ['Avisos', c => c.avisos.map(esc).join('<br>') || 'Nenhum'],
  ];
  $('cmpTable').innerHTML = `<table><thead><tr><th></th>${sel.map(c => `<th><a href="${esc(c.url)}" target="_blank" rel="noopener">${esc(c.marca + ' ' + c.modelo)}</a><br>${esc(c.versao)}</th>`).join('')}</tr></thead><tbody>${linhas.map(([n, f, best]) => `<tr><th>${n}</th>${sel.map(c => `<td class="${best && best(c) ? 'best' : ''}">${f(c)}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="score">Em verde, o melhor de cada linha.</p>`;
  $('dlg').showModal();
}

function toast(t) { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 2200); }

function copiaCsv() {
  const r = filtrados();
  const cols = ['marca', 'modelo', 'versao', 'preco', 'diff', 'ano', 'km', 'cambio', 'cor', 'cidade', 'uf', 'fonte', 'url'];
  const q = v => { const s = String(v ?? ''); return /[;"\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const txt = [cols.join(';'), ...r.map(c => cols.map(k => q(c[k])).join(';'))].join('\n');
  navigator.clipboard.writeText(txt).then(() => toast(`${r.length} carros copiados. Cole no Excel ou Planilhas.`), () => toast('Não deu para copiar neste navegador.'));
}

function picks() {
  const faixas = [['Até R$ 50 mil', 0, 50000], ['R$ 50 a 80 mil', 50000, 80000], ['R$ 80 a 110 mil', 80000, 110000], ['Acima de R$ 110 mil', 110000, Infinity]];
  const out = [];
  for (const [nome, a, b] of faixas) {
    const g = {};
    const reg = meta.regiaoPadrao ? 'local' : '';
    for (const c of cars) if (naRegiao(c, reg) && !c.suspeito && c.nivel !== 'baixa' && c.preco >= a && c.preco < b && c.ano >= 2017) (g[c.marca + '|' + c.modelo] ??= []).push(c);
    const rank = Object.entries(g).map(([k, l]) => {
      const auto = l.filter(c => c.cambio === 'Automático');
      const baratos = l.filter(c => c.barato);
      return { k, l, auto, n: baratos.length + auto.length, top: [...l].sort((x, y) => y.score - x.score)[0] };
    }).filter(x => x.auto.length).sort((x, y) => y.top.score - x.top.score || y.n - x.n).slice(0, 3);
    for (const x of rank) out.push({ nome, a, b, ...x });
  }
  $('picks').innerHTML = out.map((p, i) => {
    const [mk, md] = p.k.split('|');
    const minA = Math.min(...p.auto.map(c => c.preco));
    const t = p.top;
    return `<button type="button" class="pick" data-i="${i}" style="text-align:left;font:inherit;color:inherit;cursor:pointer"><div class="budget">${p.nome}</div><h3>${esc(mk + ' ' + md)}</h3><p>${p.l.length} anúncios nesta faixa, automático a partir de ${brl(minA)}.</p><p>Melhor nota: ${esc(t.versao)} ${t.ano}, ${kmf(t.km)}, ${brl(t.preco)}${t.diff != null && t.diff < 0 ? ` (${-t.diff}% abaixo da média)` : ''}.</p></button>`;
  }).join('');
  $('picks').onclick = e => {
    const b = e.target.closest('.pick'); if (!b) return;
    const p = out[b.dataset.i];
    limpa();
    $('q').value = p.k.split('|')[1];
    if (p.a) $('pmin').value = p.a;
    if (p.b !== Infinity) $('pmax').value = p.b;
    st.tr.add('Automático'); if (meta.regiaoPadrao) $('reg').value = 'local'; syncChips(); $('ord').value = 'score';
    limit = 24; render();
    $('busca').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
}

// 15 sites com carros em Curitiba e região, em ordem de confiança
const SITES = [
  { n: 'Localiza Seminovos', c: 'Alta', cm: 'A locadora vende direto nas lojas de Curitiba, com nota fiscal, histórico de revisões e garantia. Km costuma ser alta.', x: [['Carros em Curitiba', 'https://seminovos.localiza.com/carros/pr-curitiba']] },
  { n: 'Movida Seminovos', c: 'Alta', cm: 'Venda direta da locadora, com revisões em dia e garantia. Tem loja na região de Curitiba.', x: [['Abrir Movida', 'https://www.seminovosmovida.com.br/']] },
  { n: 'Unidas Seminovos', c: 'Alta', cm: 'Venda direta da locadora, com laudo e garantia. Escolha a loja de Curitiba no site.', x: [['Abrir Unidas', 'https://www.seminovosunidas.com.br/']] },
  { n: 'Kavak', c: 'Alta', cm: 'A própria empresa vende depois de inspeção, com garantia e troca. Costuma ser mais caro.', l: m => `https://www.kavak.com/br/seminovos/${m}` },
  { n: 'Barigui Seminovos', c: 'Alta', cm: 'Grupo de concessionárias de Curitiba. Carros revisados e com procedência; o estoque aparece também no Mobiauto.', x: [['Estoque da loja', 'https://www.mobiauto.com.br/comprar/estoque/barigui-seminovos-torres-3018']] },
  { n: 'Mobiauto', c: 'Alta', f: 1, cm: 'Só lojas e concessionárias com CNPJ anunciam, e o site marca "Bom preço" comparando com o mercado.', l: m => `https://www.mobiauto.com.br/comprar/carros/pr-curitiba/${m}` },
  { n: 'Chaves na Mão', c: 'Alta', f: 1, cm: 'Quase só lojas cadastradas, com endereço da loja. Muito forte em Curitiba.', l: m => `https://www.chavesnamao.com.br/carros/pr-curitiba/${m}/` },
  { n: 'SóCarrão', c: 'Média', f: 1, cm: 'Classificado que nasceu em Curitiba, com muitas lojas da região e alguns particulares. Prefira anúncios com selo "Garantia 1 ano".', x: [['Curitiba e região', 'https://www.socarrao.com.br/curitiba-regiao']] },
  { n: 'Webmotors', c: 'Média', cm: 'Maior estoque do país, com lojas e particulares e comparação com a FIPE. Bloqueia leitura automática, então abra pelos botões.', l: m => `https://www.webmotors.com.br/carros-usados/pr-curitiba/${m}` },
  { n: 'iCarros', c: 'Média', cm: 'Do Itaú, quase só lojas. Pede login para ver todos os detalhes.', x: [['Usados em Curitiba', 'https://www.icarros.com.br/comprar/usados/curitiba-pr']] },
  { n: 'Napista', c: 'Média', cm: 'Marketplace com lojas da região e simulação de financiamento no próprio anúncio.', x: [['Carros em Curitiba', 'https://napista.com.br/busca/carro/pr/curitiba']] },
  { n: 'Mercado Livre Veículos', c: 'Média', cm: 'Lojas e particulares; o perfil do vendedor mostra reputação. Pede login para ver a busca.', x: [['Abrir Mercado Livre', 'https://carros.mercadolivre.com.br/']] },
  { n: 'Usados BR', c: 'Média', cm: 'Classificado menor, quase só lojas. Vale olhar quando o modelo está escasso.', x: [['Abrir Usados BR', 'https://www.usadosbr.com/']] },
  { n: 'OLX', c: 'Baixa', f: 1, cm: 'Qualquer pessoa anuncia sem verificação. Tem os menores preços, mas também a maioria dos golpes: nunca pague sinal antes de ver o carro e o documento.', l: m => `https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios/${m === 'volkswagen' ? 'vw-volkswagen' : m}/estado-pr/regiao-de-curitiba-e-paranagua` },
  { n: 'Facebook Marketplace', c: 'Baixa', cm: 'Muitos particulares de Curitiba e preços baixos, mas zero verificação. Só negocie vendo o carro e o documento pessoalmente.', x: [['Veículos em Curitiba', 'https://www.facebook.com/marketplace/curitiba/vehicles']] },
  { n: 'Tabela FIPE', c: 'Referência', cm: 'Não vende carros: é a referência oficial de preço. Consulte antes de negociar.', x: [['Consultar FIPE', 'https://veiculos.fipe.org.br/']] },
];
const NIVEL_CLS = { Alta: 'alta', 'Média': 'media', Baixa: 'baixa', 'Referência': 'media' };
function sites() {
  const marcas = [...new Set(cars.map(c => c.marca))].slice(0, 6);
  $('siteList').innerHTML = SITES.map((s, i) => `<div class="site"><div class="rk">${i + 1}</div><div><h3>${s.n} <span class="seg seg-${NIVEL_CLS[s.c]}">Confiança ${s.c.toLowerCase()}</span>${s.f ? ' <span class="src">Fonte desta página</span>' : ''}</h3><p>${s.cm}</p><div class="links">${s.l ? marcas.map(m => `<a href="${s.l(m.toLowerCase())}" target="_blank" rel="noopener">${esc(m)}</a>`).join('') : ''}${(s.x || []).map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`).join('')}</div></div></div>`).join('');
}

function mercado() {
  const e = meta.estoqueCuritiba || meta.estoque || {};
  if (meta.estoqueCuritiba) $('mktLead').textContent = 'Anúncios por marca no Mobiauto em Curitiba e região, na última coleta. Poucos automáticos: vale ampliar a busca para o Paraná todo.';
  const rows = Object.entries(e).map(([m, v]) => [cap(m), v.automatico || 0, v.manual || 0]).filter(r => r[1] + r[2] > 0);
  if (!rows.length) { $('mercado').hidden = true; return; }
  $('mkt').innerHTML = rows.map(([n, a, m]) => { const t = a + m, pa = Math.round(a / t * 100); return `<div class="mrow"><b>${esc(n)}</b><div class="track" role="img" aria-label="${esc(n)}: ${a} automáticos e ${m} manuais"><span class="ta" style="width:${pa}%">${pa}% automático</span><span class="tm" style="width:${100 - pa}%">${t.toLocaleString('pt-BR')} anúncios</span></div></div>`; }).join('');
}

function topo() {
  const fontes = meta.fontes || [{ nome: meta.fonte, quando: meta.geradoEm }];
  const data = d => new Date(d).toLocaleDateString('pt-BR');
  const nLoc = meta.regiaoPadrao ? cars.filter(c => naRegiao(c, 'local')).length : 0;
  $('sub').textContent = `${cars.length} anúncios de ${fontes.map(f => f.nome).join(', ')}, coletados em ${data(meta.geradoEm)}${nLoc ? `, sendo ${nLoc} em ${meta.regiaoPadrao.nome}` : ''}. Filtre por cor, câmbio, preço, ano e km. Cada carro mostra quanto está abaixo ou acima da média do mesmo modelo e ano.`;
  const auto = cars.filter(c => c.cambio === 'Automático').length, bar = cars.filter(c => c.barato && !c.suspeito).length;
  $('stats').innerHTML = [[cars.length, 'anúncios'], [auto, 'automáticos'], [bar, 'abaixo da média ou com selo'], [cars.filter(c => c.nivel === 'alta').length, 'com segurança alta'], [brl(Math.min(...cars.map(c => c.preco))), 'mais barato']].map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('');
  $('foot').innerHTML = `<p><b>Como estes dados foram feitos.</b> Anúncios lidos de ${fontes.map(f => `${esc(f.nome)} (${data(f.quando)})`).join(' e ')}. A média de cada carro é a mediana dos anúncios do mesmo modelo e ano aqui reunidos (precisa de 3 ou mais). O nível de segurança (0 a 100) soma a confiança do site, se é loja ou particular, se o anúncio tem km e cidade, e se o preço está coerente com a média; abaixo de 40 é "baixa" e fica escondido por padrão. Anúncios do SóCarrão com garantia de loja ganham pontos. Webmotors bloqueia leitura automática e Kavak carrega os carros só no navegador, então use os links. Preços mudam todo dia: confirme sempre no anúncio.</p>`;
}

function liga() {
  document.querySelector('aside').addEventListener('click', e => {
    const b = e.target.closest('.chips button'); if (!b) return;
    const s = st[b.dataset.k]; s.has(b.dataset.v) ? s.delete(b.dataset.v) : s.add(b.dataset.v);
    syncChips(); limit = 24; render();
  });
  for (const id of [...campos, ...checks]) $(id).addEventListener('input', () => { limit = 24; render(); });
  $('more').addEventListener('click', () => { limit += 24; render(); });
  $('reset').addEventListener('click', () => { limpa(); render(); });
  $('vGrid').addEventListener('click', () => { view = 'grid'; store.set('pc-view', view); render(); });
  $('vList').addEventListener('click', () => { view = 'list'; store.set('pc-view', view); render(); });
  $('csv').addEventListener('click', copiaCsv);
  $('list').addEventListener('click', e => {
    const f = e.target.closest('[data-fav]'), c = e.target.closest('[data-cmp]');
    if (f) { const id = f.dataset.fav; favs.has(id) ? favs.delete(id) : favs.add(id); store.set('pc-favs', [...favs]); render(); }
    if (c) {
      const id = c.dataset.cmp;
      if (cmp.has(id)) cmp.delete(id); else if (cmp.size >= 4) { toast('Compare no máximo 4 carros'); return; } else cmp.add(id);
      store.set('pc-cmp', [...cmp]); render();
    }
  });
  $('cmpGo').addEventListener('click', compara);
  $('cmpClr').addEventListener('click', () => { cmp.clear(); store.set('pc-cmp', []); render(); });
  $('dlgX').addEventListener('click', () => $('dlg').close());
}
function limpa() {
  for (const k in st) st[k].clear();
  for (const id of campos) $(id).value = '';
  $('reg').value = meta.regiaoPadrao ? 'local' : ''; $('ord').value = 'score'; $('bom').checked = false; $('seg').value = 'media'; $('fav').checked = false;
  syncChips();
}

async function inicia() {
  try {
    const r = await fetch('data/cars.json');
    if (!r.ok) throw new Error('HTTP ' + r.status);
    meta = await r.json();
  } catch (e) {
    $('list').innerHTML = `<div class="empty">Não consegui carregar data/cars.json (${esc(e.message)}). Abra a página por um servidor, por exemplo com "npm run servir".</div>`;
    $('sub').textContent = 'Sem dados.';
    return;
  }
  cars = prepara(meta.carros || []);
  const ids = new Set(cars.map(c => String(c.id)));
  cmp = new Set([...cmp].filter(id => ids.has(id)));
  montaFiltros(); carregaFiltros(); syncChips(); liga();
  topo(); render(); picks(); sites(); mercado();
}
inicia();
}
