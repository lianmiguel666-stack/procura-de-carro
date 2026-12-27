# Procura de carro

Comparador de anúncios de carros usados reunidos de vários sites brasileiros (hoje **Mobiauto**, **OLX**, **Chaves na Mão** e **SóCarrão**), com foco em **Curitiba e região** e nas ofertas de **Volkswagen, Fiat e Renault**. Dá para trocar a região para o Paraná ou o Brasil todo.

**Acesse o site:** <https://lianmiguel666-stack.github.io/procura-de-carro/>

## O que o site faz

- **Região**: Curitiba e região (padrão), Paraná ou Brasil todo.
- **Filtros**: site de origem, marca, câmbio (automático/manual), cor, preço, ano, km, categoria, estado e busca por modelo, versão ou cidade.
- **Preço contra a média**: cada carro mostra quanto está abaixo ou acima da mediana dos anúncios do mesmo modelo e ano.
- **Nota de cada carro**: junta o selo de preço do Mobiauto, a diferença da média, o ano, a km por ano e o câmbio.
- **Nível de segurança (0 a 100)** em cada anúncio: soma a confiança do site, se é loja ou particular, se tem km e cidade, e se o preço está coerente com a média. Filtro para ver só segurança alta ou média, e ordenação "Mais seguro".
- **Anúncios suspeitos**: km impossível ou preço 30% abaixo da média ficam marcados e escondidos por padrão (possível erro ou golpe).
- **15 sites com carros em Curitiba**, em ordem de confiança: Localiza, Movida e Unidas Seminovos, Kavak e Barigui Seminovos (venda direta com garantia), Mobiauto e Chaves na Mão (só lojas), SóCarrão, Webmotors, iCarros, Napista, Mercado Livre e Usados BR (lojas e particulares), OLX e Facebook Marketplace por último (sem verificação). Links já abrem na busca de Curitiba quando o site permite.
- **Garantia de loja**: anúncios do SóCarrão com "Garantia 1 ano" ganham pontos de segurança.
- **Favoritos** e **comparação lado a lado** de até 4 carros (ficam salvos no seu navegador).
- **Cartões ou tabela**, e **Copiar planilha** para colar no Excel ou Google Planilhas.
- **Melhores escolhas por orçamento**, calculadas a partir dos anúncios.
- **Ranking dos melhores sites** para comprar carro, com links prontos por marca.

## Rodar no computador

Precisa do [Node.js](https://nodejs.org) 18 ou mais novo. Não há dependências para instalar.

```bash
npm run servir
# abra http://localhost:8080
```

## Atualizar os anúncios

### Mobiauto (automático)

```bash
npm run coletar                     # VW, Fiat e Renault em Curitiba e região
npm run coletar:brasil              # VW, Fiat e Renault, Brasil todo
npm run coletar:populares           # 12 marcas mais vendidas
node scripts/coletar.mjs --marcas volkswagen,fiat --local sp --cambio automatico --preco-max 90000 --por-modelo 12
```

Opções: `--marcas`, `--local` (brasil, `sp`, `sp-sao-paulo`), `--cambio`, `--cores`, `--paginas`, `--ordem` (relevancia, menor-preco, mais-novo, menor-km), `--ano-min`, `--km-max`, `--preco-min`, `--preco-max`, `--por-modelo`, `--substituir`. Os anúncios de outras fontes que já estão no arquivo são mantidos.

### Chaves na Mão

```bash
npm run coletar:chavesnamao         # Curitiba, VW, Fiat e Renault
node scripts/chavesnamao.mjs --cidade pr-curitiba --marcas volkswagen,chevrolet --paginas 5
```

### OLX (pelo navegador)

A OLX não deixa scripts de fora do navegador lerem as páginas, então a coleta roda no seu navegador:

1. Abra <https://www.olx.com.br/autos-e-pecas/carros-vans-e-utilitarios>. Para Curitiba, troque no script o endereço para incluir `/estado-pr/regiao-de-curitiba-e-paranagua` depois da marca.
2. Aperte F12, vá em **Console**, cole o conteúdo de `scripts/olx-console.js` e aperte Enter.
3. Ele baixa `olx.json`. Mova para a pasta do projeto e rode `npm run juntar olx.json`.

### SóCarrão (pelo navegador)

1. Abra <https://www.socarrao.com.br>, aperte F12 e vá em **Console**.
2. Cole o conteúdo de `scripts/socarrao-console.js` e aperte Enter. Ele lê as páginas de Curitiba e região e baixa `socarrao.json`.
3. Rode `npm run juntar socarrao.json`.

### Atualização diária no GitHub

O workflow `.github/workflows/atualizar.yml` roda a coleta do Mobiauto todo dia às 7h e salva `data/cars.json`. Se o Mobiauto bloquear os servidores do GitHub, a coleta falha sem mudar nada; aí rode `npm run coletar` no seu computador e faça push.

## Publicar no GitHub Pages

1. No repositório, vá em **Settings > Pages** e em **Source** escolha **GitHub Actions**.
2. Cada push na `main` publica o site (workflow `pages.yml`).

## Sites que não entram na coleta

- **Webmotors**: bloqueia leitura automática (responde 403).
- **Kavak**: carrega os carros só depois que a página abre no navegador.
- **Mercado Livre**: pede login para ver a busca.
- **iCarros**: hoje funciona como catálogo, sem anúncios para listar.
- **Usados BR, Napista, Facebook Marketplace e seminovos de locadoras**: ainda não têm coletor. A página traz links prontos para todos.

## Estrutura

```
index.html, style.css, app.js   site estático
data/cars.json                  anúncios (lista em "carros")
scripts/coletar.mjs             coletor do Mobiauto
scripts/chavesnamao.mjs         coletor do Chaves na Mão
scripts/olx-console.js          coletor da OLX (rodar no navegador)
scripts/socarrao-console.js     coletor do SóCarrão (rodar no navegador)
scripts/juntar.mjs              junta um arquivo de outra fonte ao data/cars.json
scripts/servir.mjs              servidor local
```

Cada anúncio em `data/cars.json` tem: `id, preco, km, marca, modelo, versao, ano, anoModelo, categoria, cambio, cor, cidade, uf, selo, url, fonte` (e `garantia` nos do SóCarrão).

## Aviso

Os dados vêm de páginas públicas e servem só para pesquisa pessoal. Respeite os termos de uso de cada site, não rode as coletas com frequência alta e sempre confirme preço e disponibilidade no anúncio original.

## Créditos

Criado por **Lian Evangelista**, com a ajuda do [Claude](https://claude.com), a IA da Anthropic, na verificação de bugs e nos testes.
