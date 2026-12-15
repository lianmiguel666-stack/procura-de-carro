// Coletor de anúncios da OLX.
// A OLX não deixa scripts de fora do navegador lerem as páginas, então este roda NO SEU NAVEGADOR:
//   1. Abra https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios
//   2. Aperte F12, vá na aba "Console", cole este arquivo inteiro e aperte Enter.
//   3. Ao terminar, ele baixa "olx.json". Depois rode:  node scripts/juntar.mjs olx.json
// Ajuste as opções abaixo antes de colar.
(async () => {
  const MARCAS = ['vw-volkswagen', 'fiat', 'renault'];   // slugs da OLX (ex.: chevrolet, hyundai, toyota)
  const CAMBIOS = { 2: 'Automático', 1: 'Manual' };      // gb=2 automático, gb=1 manual
  const REGIAO = '/estado-pr/regiao-de-curitiba-e-paranagua'; // deixe '' para o Brasil todo
  const PAGINAS = 3;                                     // 50 anúncios por página
  const ANO_MIN = 2015, KM_MAX = 150000;
  const CORES = ['branco', 'prata', 'preto', 'cinza', 'vermelho', 'azul', 'verde', 'bege', 'marrom', 'amarelo', 'dourado', 'vinho', 'laranja'];
  const DUAS = ['Grand Siena', 'Duster Oroch', 'Sandero Stepway', 'Kwid E-Tech', 'Megane E-Tech', 'Kangoo Express', 'Space Fox', 'Space Cross', 'Grand Livina', 'Range Rover', 'Land Cruiser', 'Grand Cherokee'];
  const espera = ms => new Promise(r => setTimeout(r, ms));

  const todos = new Map();
  for (const m of MARCAS) for (const gb of Object.keys(CAMBIOS)) for (let p = 1; p <= PAGINAS; p++) {
    const url = `https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios/${m}${REGIAO}?gb=${gb}${p > 1 ? '&o=' + p : ''}`;
    try {
      const html = await (await fetch(url)).text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      for (const a of doc.querySelectorAll('a[href*="/carros-vans-e-utilitarios/"]')) {
        const href = a.getAttribute('href'), mm = href.match(/-(\d{9,})$/);
        if (!mm || todos.has(mm[1])) continue;
        const sec = a.closest('section'); if (!sec) continue;
        const w = doc.createTreeWalker(sec, NodeFilter.SHOW_TEXT), t = [];
        let n; while ((n = w.nextNode())) { const s = n.textContent.trim(); if (s) t.push(s); }
        const precos = t.filter(s => /^R\$/.test(s)); if (!precos.length) continue;
        const ultimo = precos[precos.length - 1];
        const titulo = t[0], ano = +(titulo.match(/(19|20)\d\d$/) || [0])[0];
        let resto = titulo.replace(/\s(19|20)\d\d$/, '');
        const marca = resto.split(' ')[0]; resto = resto.slice(marca.length + 1);
        const modelo = DUAS.find(d => resto.startsWith(d + ' ')) || resto.split(' ')[0];
        const km = +(t.find(s => /^[\d.]+ km$/.test(s)) || '').replace(/\D/g, '') || null;
        const cidade = (t[t.indexOf(ultimo) + 1] || '').split(',')[0];
        todos.set(mm[1], {
          id: 'olx-' + mm[1], preco: +ultimo.replace(/\D/g, ''), km, marca, modelo,
          versao: resto.slice(modelo.length).replace(/\b(Flex|Gasolina|Diesel)\b/gi, '').replace(/\s+/g, ' ').trim(),
          ano, anoModelo: ano, categoria: '', cambio: CAMBIOS[gb],
          cor: (t.find(s => CORES.includes(s.toLowerCase())) || '').toLowerCase(),
          cidade: /^(Online|Localiza)$/.test(cidade) ? '' : cidade,
          uf: (href.match(/^https:\/\/(\w\w)\./) || [])[1]?.toUpperCase() || '',
          selo: '', url: 'https://www.olx.com.br/vi/' + mm[1], fonte: 'olx',
        });
      }
      console.log(`OLX: ${m} ${CAMBIOS[gb]} página ${p} ok, ${todos.size} anúncios`);
    } catch (e) { console.warn('falhou', url, e); }
    await espera(800);
  }
  const carros = [...todos.values()].filter(c => c.ano >= ANO_MIN && c.preco >= 5000 && c.preco < 3e6 && (c.km == null || c.km <= KM_MAX));
  const blob = new Blob([JSON.stringify({ fonte: 'OLX', quando: new Date().toISOString(), carros })], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'olx.json' });
  document.body.append(a); a.click(); a.remove();
  console.log(`Pronto: ${carros.length} anúncios salvos em olx.json`);
})();
