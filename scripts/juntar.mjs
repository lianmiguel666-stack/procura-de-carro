#!/usr/bin/env node
// Junta um arquivo de anúncios (ex.: olx.json do scripts/olx-console.js) ao data/cars.json.
// Os anúncios antigos da mesma fonte são trocados pelos novos.
// Uso: node scripts/juntar.mjs olx.json [data/cars.json]
import { readFile, writeFile } from 'node:fs/promises';

const [arq, destino = 'data/cars.json'] = process.argv.slice(2);
if (!arq) { console.error('Uso: node scripts/juntar.mjs olx.json [data/cars.json]'); process.exit(1); }

const CAT = { Virtus: 'Sedan', Cronos: 'Sedan', Voyage: 'Sedan', Logan: 'Sedan', Jetta: 'Sedan', Fluence: 'Sedan', 'Grand Siena': 'Sedan', Onix: 'Hatch', HB20: 'Hatch',
  Nivus: 'SUV', 'T-Cross': 'SUV', Taos: 'SUV', Tera: 'SUV', Tiguan: 'SUV', Pulse: 'SUV', Fastback: 'SUV', Captur: 'SUV', Duster: 'SUV', Kardian: 'SUV', Boreal: 'SUV', Tracker: 'SUV', Creta: 'SUV', Renegade: 'SUV', Compass: 'SUV', Kicks: 'SUV',
  Amarok: 'Picapes', Saveiro: 'Picapes', Toro: 'Picapes', Strada: 'Picapes', Titano: 'Picapes', 'Duster Oroch': 'Picapes', Montana: 'Picapes', S10: 'Picapes', Hilux: 'Picapes',
  Fiorino: 'Furgão & Van', Kangoo: 'Furgão & Van', Master: 'Furgão & Van', Ducato: 'Furgão & Van' };

const novo = JSON.parse(await readFile(arq, 'utf8'));
if (!novo.carros?.length) { console.error(`${arq} não tem anúncios. ${destino} não foi alterado.`); process.exit(1); }
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s]/g, '');
const fonte = (novo.carros?.[0]?.fonte) || norm(novo.fonte);
let base = { carros: [], fontes: [] };
try { base = JSON.parse(await readFile(destino, 'utf8')); } catch {}

const carros = (novo.carros || []).map(c => ({ ...c, categoria: c.categoria || CAT[c.modelo] || 'Hatch' }));
base.carros = [...(base.carros || []).filter(c => c.fonte !== fonte), ...carros];
base.fontes = [...(base.fontes || []).filter(f => norm(f.nome) !== fonte), { nome: novo.fonte || fonte, quando: novo.quando || new Date().toISOString() }];
base.fonte = base.fontes.map(f => f.nome).join(' + ');
base.geradoEm = new Date().toISOString();
await writeFile(destino, JSON.stringify(base).replace(/\},\{"id"/g, '},\n{"id"'));
console.log(`${carros.length} anúncios de ${fonte} juntados. Total: ${base.carros.length}.`);
