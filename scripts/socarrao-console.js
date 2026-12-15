// Coletor do SóCarrão (Curitiba e região). Rode no console do navegador (F12)
// com https://www.socarrao.com.br aberto. Baixa socarrao.json para usar com:
//   node scripts/juntar.mjs socarrao.json
(async () => {
  const PAGINAS = 30;                       // 55 anúncios por página
  const MARCAS = /volkswagen|fiat|renault/i; // troque para outras marcas
  const CIDADES = /^(Curitiba|Pinhais|Colombo|São José dos Pinhais|Araucária|Fazenda Rio Grande|Almirante Tamandaré|Campina Grande do Sul|Quatro Barras|Campo Largo|Piraquara|Campo Magro)$/;
  const num = s => +String(s || '').replace(/\D/g, '') || null;
  const vistos = new Set(), carros = [];
  for (let p = 1; p <= PAGINAS; p++) {
    const html = await (await fetch(`/curitiba-regiao?pagina=${p}`)).text();
    const doc = new DOMParser().parseFromString(html, 'text/html');
    for (const card of doc.querySelectorAll('article.search-vehicle-card')) {
      const a = card.querySelector('a[href*="/pr/"]'); if (!a) continue;
      const href = a.getAttribute('href'), id = href.match(/(\d+)\/?$/)?.[1];
      if (!id || vistos.has(id)) continue; vistos.add(id);
      const t = [...card.querySelectorAll('*')].filter(e => !e.children.length).map(e => e.textContent.trim()).filter(Boolean);
      const [marca, modelo, versao] = t;
      const ano = num(t.find(s => /^\d{4}(\/\d{4})?$/.test(s))?.slice(0, 4));
      const km = num(t.find(s => /km/i.test(s)));
      const local = t.find(s => /\([A-Z]{2}\)/.test(s)) || '';
      const cidade = local.replace(/\([A-Z]{2}\)/, '').trim();
      const preco = num(t[t.findIndex(s => s === 'R$') + 1] || t.find(s => /R\$/.test(s)));
      if (!MARCAS.test(marca) || !CIDADES.test(cidade) || !preco || !ano) continue;
      const cor = href.split('/').slice(-2, -1)[0];
      carros.push({ id: 'sc-' + id, preco, km, marca: /volks/i.test(marca) ? 'Volkswagen' : marca, modelo, versao, ano, anoModelo: ano,
        cambio: /\bAut\b|Tiptronic|Dualogic|CVT/i.test(versao) ? 'Automático' : 'Manual', cor, cidade, uf: 'PR', selo: '',
        garantia: /garantia/i.test(card.textContent), url: 'https://www.socarrao.com.br' + href, fonte: 'socarrao' });
    }
    console.log(`página ${p}: ${carros.length} carros`);
  }
  const blob = new Blob([JSON.stringify({ fonte: 'SóCarrão', quando: new Date().toISOString(), carros })], { type: 'application/json' });
  const l = document.createElement('a'); l.href = URL.createObjectURL(blob); l.download = 'socarrao.json'; l.click();
})();
