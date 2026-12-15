#!/usr/bin/env node
// Servidor local simples: node scripts/servir.mjs [porta]
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';

const raiz = process.cwd(), porta = +process.argv[2] || 8080;
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  const arq = normalize(join(raiz, p));
  if (!arq.startsWith(raiz)) { res.writeHead(403).end(); return; }
  try {
    const dados = await readFile(arq);
    res.writeHead(200, { 'content-type': tipos[extname(arq)] || 'application/octet-stream' }).end(dados);
  } catch { res.writeHead(404).end('não encontrado'); }
}).listen(porta, () => console.log(`Abra http://localhost:${porta}`));
