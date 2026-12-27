#!/usr/bin/env node
// Coletor de anúncios do Mobiauto para o comparador.
// Uso: node scripts/coletar.mjs [opções]   (Node 18 ou mais novo, sem dependências)
//
//   --marcas volkswagen,fiat,renault   marcas (slug do Mobiauto) ou "populares"
//   --local brasil                     brasil, uma UF (sp) ou cidade (sp-sao-paulo)
//   --cambio automatico,manual         automatico, manual ou os dois
//   --cores branco,prata,preto,...     cores a buscar (cada cor é uma busca)
//   --paginas 2                        páginas por busca (24 anúncios cada)
//   --ordem relevancia                 relevancia | menor-preco | mais-novo | menor-km
//   --ano-min 2015  --km-max 150000  --preco-min 0  --preco-max 0
//   --por-modelo 0                     limite de anúncios por modelo (0 = sem limite)
//   --saida data/cars.json
//   --espera 700                       ms entre requisições (seja gentil com o site)
//   --substituir                       apaga anúncios de outras fontes (OLX etc.) em vez de mantê-los

import { writeFile, mkdir, readFile } from 'node:fs/promises';
import { dirname } from 'node:path';

const POPULARES = ['volkswagen', 'fiat', 'renault', 'chevrolet', 'hyundai', 'toyota', 'honda', 'jeep', 'nissan', 'peugeot', 'citroen', 'ford'];
const CORES = ['branco', 'prata', 'preto', 'cinza', 'vermelho', 'azul', 'verde', 'bege', 'marrom'];
const ORDEM = { relevancia: 0, 'menor-preco': 1, 'mais-novo': 3, 'menor-km': 5 };
const SELO = { SUPER_PRICE: 'super', GOOD_PRICE: 'bom' };

function args() {
  const a = process.argv.slice(2), o = {};
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const k = a[i].slice(2), v = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : 'true';
    o[k] = v;
  }
  const lista = (v, d) => (v ? v.split(',').map(s => s.trim()).filter(Boolean) : d);
  let marcas = lista(o.marcas, ['volkswagen', 'fiat', 'renault']);
  if (marcas[0] === 'populares') marcas = POPULARES;
  return {
    marcas,
    local: o.local || 'brasil',
    cambio: lista(o.cambio, ['automatico', 'manual']),
    cores: lista(o.cores, CORES),
    paginas: +(o.paginas || 2),
    ordem: ORDEM[o.ordem || 'relevancia'] ?? 0,
    anoMin: +(o['ano-min'] || 0),
    kmMax: +(o['km-max'] || 0),
    precoMin: +(o['preco-min'] || 0),
    precoMax: +(o['preco-max'] || 0),
    porModelo: +(o['por-modelo'] || 0),
    saida: o.saida || 'data/cars.json',
    espera: +(o.espera || 700),
    substituir: o.substituir === 'true',
  };
}

const dorme = ms => new Promise(r => setTimeout(r, ms));

async function pagina(url, tentativas = 3) {
  for (let t = 1; t <= tentativas; t++) {
    try {
      const r = await fetch(url, {
        headers: {
          'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131 Safari/537.36',
          'accept-language': 'pt-BR,pt;q=0.9',
        },
      });
      if (r.status === 404) return null;
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const html = await r.text();
      const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
      if (!m) throw new Error('página sem dados (__NEXT_DATA__)');
      return JSON.parse(m[1]).props.pageProps.deals;
    } catch (e) {
      if (t === tentativas) { console.warn(`  falhou: ${url} (${e.message})`); return null; }
      await dorme(1500 * t);
    }
  }
}

function slug(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

function converte(x, cor) {
  const t = x.trim || {}, loc = x.dealer?.location || {};
  return {
    id: x.id,
    preco: Math.round(x.price || 0),
    km: x.km ?? 0,
    marca: t.make?.name || '',
    modelo: t.model?.name || '',
    versao: (t.name || '').replace(/\s*\((flex|aut\.?)\)/gi, '').replace(/\s+/g, ' ').trim(),
    ano: t.productionYear,
    anoModelo: t.model?.year || t.productionYear,
    categoria: t.bodystyle?.name || '',
    cambio: /manual/i.test(t.transmission?.name || '') ? 'Manual' : 'Automático',
    combustivel: t.fuel?.name || '',
    cor,
    cidade: loc.city || '',
    uf: loc.state || '',
    loja: x.dealer?.name || '',
    zeroKm: !!x.deal0km,
    selo: SELO[x.priceTag] || '',
    garantia: !!x.hasMechanicalWarranty,
    fotos: (x.images || []).length,
    foto: x.images?.[0]?.imageId ? `https://image1.mobiauto.com.br/images/api/images/v1.0/${x.images[0].imageId}/transform/fl_progressive,f_webp,q_80,w_480` : '',
    url: `https://www.mobiauto.com.br/comprar/carros/${slug(loc.state || 'br')}/${slug(t.make?.name || 'carro')}/${slug(t.model?.name || 'modelo')}/${t.productionYear}/${slug(t.name || 'versao')}/detalhes/${x.id}`,
    fonte: 'mobiauto',
  };
}

async function main() {
  const o = args();
  const buscas = [];
  for (const m of o.marcas) for (const c of o.cambio) for (const cor of o.cores) for (let p = 1; p <= o.paginas; p++) buscas.push({ m, c, cor, p });
  console.log(`Coletando ${buscas.length} páginas do Mobiauto (${o.marcas.join(', ')} em ${o.local})...`);

  const todos = new Map();
  const estoque = {};
  let feitas = 0;
  for (const b of buscas) {
    const base = `https://www.mobiauto.com.br/comprar/carros/${o.local}/${b.m}/s/cambio-${b.c}/cor-${b.cor}`;
    const url = base + (b.p > 1 ? `/pagina-${b.p}` : '') + (o.ordem ? `?sort=${o.ordem}` : '');
    const d = await pagina(url);
    feitas++;
    if (d) {
      if (b.p === 1) (estoque[b.m] ??= { automatico: 0, manual: 0 })[b.c] += d.numResults || 0;
      for (const x of d.results || []) {
        if (slug(x.trim?.make?.name || '') !== b.m) continue; // ignora anúncios patrocinados de outras marcas
        if (!todos.has(x.id)) todos.set(x.id, converte(x, b.cor));
      }
    }
    process.stdout.write(`\r  ${feitas}/${buscas.length} páginas, ${todos.size} anúncios`);
    await dorme(o.espera);
  }
  console.log();

  // filtros e limpeza
  const visto = new Set();
  let carros = [...todos.values()].filter(c => {
    if (c.preco < 5000 || c.preco > 3_000_000) return false; // preços claramente errados
    if (o.anoMin && c.ano < o.anoMin) return false;
    if (o.kmMax && c.km > o.kmMax) return false;
    if (o.precoMin && c.preco < o.precoMin) return false;
    if (o.precoMax && c.preco > o.precoMax) return false;
    const k = [c.modelo, c.versao, c.preco, c.km].join('|'); // mesmo carro anunciado em várias lojas
    if (visto.has(k)) return false;
    visto.add(k);
    return true;
  });
  if (!carros.length) { // site bloqueou ou nada encontrado: não apaga os anúncios que já existem
    console.error(`Nenhum anúncio coletado. ${o.saida} não foi alterado.`);
    process.exitCode = 1;
    return;
  }
  if (o.porModelo) {
    const peso = c => (c.selo === 'super' ? 2 : c.selo === 'bom' ? 1 : 0);
    const grupos = {};
    for (const c of carros) (grupos[c.marca + c.modelo] ??= []).push(c);
    carros = Object.values(grupos).flatMap(g => g.sort((a, b) => peso(b) - peso(a) || a.preco - b.preco).slice(0, o.porModelo));
  }
  carros.sort((a, b) => a.marca.localeCompare(b.marca) || a.modelo.localeCompare(b.modelo) || a.preco - b.preco);

  // mantém anúncios de outras fontes (ex.: OLX) que já estavam no arquivo
  let outros = [], fontes = [], extra = {};
  if (!o.substituir) {
    try {
      const antigo = JSON.parse(await readFile(o.saida, 'utf8'));
      outros = (antigo.carros || []).filter(c => c.fonte && c.fonte !== 'mobiauto');
      fontes = (antigo.fontes || []).filter(f => f.nome !== 'Mobiauto');
      if (antigo.regiaoPadrao) extra.regiaoPadrao = antigo.regiaoPadrao;
    } catch {}
  }
  const agora = new Date().toISOString();
  carros = [...carros, ...outros];
  fontes = [{ nome: 'Mobiauto', quando: agora }, ...fontes];

  const saida = {
    geradoEm: agora,
    fonte: fontes.map(f => f.nome).join(' + '),
    fontes,
    filtros: { marcas: o.marcas, local: o.local, cambio: o.cambio, cores: o.cores, paginas: o.paginas, anoMin: o.anoMin, kmMax: o.kmMax, precoMax: o.precoMax },
    ...extra,
    [o.local === 'brasil' ? 'estoque' : 'estoqueCuritiba']: estoque,
    carros,
  };
  await mkdir(dirname(o.saida), { recursive: true });
  await writeFile(o.saida, JSON.stringify(saida).replace(/\},\{"id"/g, '},\n{"id"'));
  console.log(`Pronto: ${carros.length} anúncios salvos em ${o.saida}`);
}

main();
