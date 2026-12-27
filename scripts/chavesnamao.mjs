#!/usr/bin/env node
// Coletor do Chaves na Mão (forte em Curitiba). Node 18+, sem dependências.
// Uso: node scripts/chavesnamao.mjs [--cidade pr-curitiba] [--marcas volkswagen,fiat,renault] [--paginas 8] [--saida data/cars.json]
// Junta ao arquivo trocando só os anúncios antigos do Chaves na Mão.
import { readFile, writeFile } from 'node:fs/promises';

const a = process.argv.slice(2), o = {};
for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1];
const cidade = o.cidade || 'pr-curitiba';
const marcas = (o.marcas || 'volkswagen,fiat,renault').split(',');
const paginas = +(o.paginas || 8);
const saida = o.saida || 'data/cars.json';
const CORES = { branca: 'branco', preta: 'preto', prata: 'prata', cinza: 'cinza', vermelha: 'vermelho', azul: 'azul', verde: 'verde', bege: 'bege', marrom: 'marrom', dourada: 'dourado', amarela: 'amarelo', vinho: 'vinho', laranja: 'laranja' };
const MARCA = { volkswagen: 'Volkswagen', fiat: 'Fiat', renault: 'Renault', chevrolet: 'Chevrolet', hyundai: 'Hyundai', toyota: 'Toyota', honda: 'Honda', jeep: 'Jeep', nissan: 'Nissan', peugeot: 'Peugeot', ford: 'Ford' };
const dorme = ms => new Promise(r => setTimeout(r, ms));
const tit = s => s.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());

const todos = new Map();
for (const m of marcas) for (let p = 1; p <= paginas; p++) {
  const url = `https://www.chavesnamao.com.br/carros/${cidade}/${m}/${p > 1 ? '?pg=' + p : ''}`;
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131 Safari/537.36', 'accept-language': 'pt-BR' } });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const html = await r.text();
    const re = /href="(\/carro\/[^"]+?\/id-(\d+)\/)"/g;
    let mm;
    while ((mm = re.exec(html))) {
      const [, href, id] = mm;
      if (todos.has(id)) continue;
      const slug = href.split('/')[3];
      const s = slug.match(/^(.*)-((?:19|20)\d\d)-(automatico|mecanico|automatizado|cvt)-(.+?)(?:-metalica)?-RS(\d+)$/);
      if (!s) continue;
      const trecho = html.slice(mm.index, mm.index + 4000).replace(/<[^>]+>/g, ' ');
      const km = (trecho.match(/([\d.]{1,7})\s+km\b/) || [])[1];
      const resto = s[1].slice(m.length + 1).split('-');
      todos.set(id, {
        id: 'cnm-' + id, preco: +s[5], km: km ? +km.replace(/\D/g, '') : null,
        marca: MARCA[m] || tit(m), modelo: tit(resto[0]), versao: resto.slice(1).join(' ').toUpperCase(),
        ano: +s[2], anoModelo: +s[2], categoria: '', cambio: s[3] === 'mecanico' ? 'Manual' : 'Automático',
        cor: CORES[s[4]] || '', cidade: tit(cidade.split('-').slice(1).join(' ')), uf: cidade.slice(0, 2).toUpperCase(),
        selo: '', url: 'https://www.chavesnamao.com.br' + href, fonte: 'chavesnamao',
      });
    }
    process.stdout.write(`\r  ${m} página ${p}: ${todos.size} anúncios`);
  } catch (e) { console.warn(`\n  falhou ${url}: ${e.message}`); }
  await dorme(800);
}
console.log();
const novos = [...todos.values()].filter(c => c.preco >= 5000);
if (!novos.length) { console.error(`Nenhum anúncio coletado. ${saida} não foi alterado.`); process.exit(1); }
let base = { carros: [], fontes: [] };
try { base = JSON.parse(await readFile(saida, 'utf8')); } catch {}
base.carros = [...base.carros.filter(c => c.fonte !== 'chavesnamao'), ...novos];
base.fontes = [...(base.fontes || []).filter(f => f.nome !== 'Chaves na Mão'), { nome: 'Chaves na Mão', quando: new Date().toISOString() }];
base.fonte = base.fontes.map(f => f.nome).join(' + ');
base.geradoEm = new Date().toISOString();
await writeFile(saida, JSON.stringify(base).replace(/\},\{"id"/g, '},\n{"id"'));
console.log(`Pronto: ${novos.length} anúncios do Chaves na Mão em ${saida}`);
