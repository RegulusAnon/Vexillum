# Vexillum · 6 idiomas

**[Abrir o Vexillum online](https://regulusanon.github.io/Vexillum/pt/)** · GitHub Pages

**Novo na 1.2:** desenhe com curvas livres e leve a bandeira ao tamanho real, em PDF 1:1, folhas para montar, moldes de costura, SVG em milímetros, DXF e PNG. Veja [Do desenho ao pano](#do-desenho-ao-pano) e as [novidades](CHANGELOG.md). Projetos com curvas, formato de pano ou proporção fora de ¼ a 8 exigem o Vexillum 1.2.

Em **Símbolos**, pesquise 41 desenhos em sete categorias. Clique em um para criar uma camada e ajustar cor, tamanho e rotação. Projetos com símbolos exigem o Vexillum 1.1 ou posterior.

Editor de bandeiras com 1.385 modelos offline.

[Windows x64 · Vexillum.exe](https://github.com/RegulusAnon/Vexillum/raw/refs/heads/main/downloads/Vexillum.exe) · [WebView2 / Build](windows/README.md)

Em Modelos, escolha um dos quatro desenhos em proporção 2:3 com a Shahada. O modelo de inspiração saudita separa a espada da caligrafia. Em Elementos, insira a caligrafia vetorial ou o texto árabe editável. A versão vetorial adapta os traçados de flag-icons (MIT) e não depende das fontes instaladas. A versão em texto depende de uma fonte com suporte a árabe. Os modelos são ilustrativos.

[English](README.en.md) · [Français](README.fr.md) · [Русский](README.ru.md) · [Español](README.es.md) · [العربية](README.ar.md)

Abra o index.html principal e escolha o idioma no cabeçalho. Para abrir diretamente em um idioma, use o index.html em pt, en, fr, ru, es ou ar. Em hospedagem estática, também é possível acrescentar `?lang=ar` ou outro código ao endereço principal. O idioma explícito tem prioridade sobre a preferência local. A tradução preserva textos do desenho e nomes de projetos. Parte dos títulos históricos, fictícios e regionais conserva o idioma da fonte.

Mantenha todos os arquivos e subdiretórios juntos ao publicar. Cada idioma usa o mesmo catálogo, a mesma lógica e as traduções em translations.js e locale.js. A edição portátil já incorpora tudo em um arquivo.


Editor de bandeiras em português para composições vetoriais, infocaixas e imagens quadradas. Funciona offline em navegador moderno, sem dependências externas, conta ou servidor.

## Executar

Extraia o ZIP e abra `index.html` no navegador. Mantenha os arquivos JS e CSS no mesmo diretório. A edição portátil reúne os mesmos recursos em um HTML independente.

Para servir em localhost com Python, abra o terminal na pasta extraída, execute `python -m http.server 8000` e acesse http://localhost:8000. Para publicar em GitHub Pages, coloque todos os arquivos e subdiretórios do aplicativo na raiz do repositório e selecione a raiz da branch principal como origem do Pages. Nenhuma compilação é necessária.

## Criar uma bandeira

1. Edite o nome no cabeçalho. Em **Modelos**, escolha um desenho ou comece em branco ou transparente. Trocar o modelo substitui a composição atual e permite desfazer.
2. Defina a proporção em **altura × largura**. Em **Livre**, cada medida aceita valores de 1 a 10.000 e a largura pode variar de 1/20 até 20 vezes a altura.
3. Adicione elementos. Um campo novo fica acima dos outros campos e abaixo das formas. Arraste no desenho ou altere X e Y em **Propriedades**. No celular, use a barra inferior para alternar entre painéis.
4. X e Y indicam o centro do elemento em porcentagens da tela. Formas retangulares, triângulos, losangos, chevrons e listras usam largura e altura da bandeira. Para preservar a geometria, os símbolos e círculos usam a altura da bandeira como referência nos dois eixos. O tamanho do texto também é relativo à altura.
5. Use a grade para encaixar o centro em passos de 5%. A mão move a área de trabalho. Clique no percentual para restaurar a visualização. A grade e os controles ficam fora da exportação.
6. Selecione uma camada. Use as setas em Propriedades para reordenar, o olho para ocultar e o cadeado para impedir edições. A lista começa pela camada da frente. O seletor RGB/HSL também aceita HEX de seis dígitos.
7. **Salvar** baixa um JSON com as imagens enviadas incorporadas e referências locais às partes dos modelos. Para reabrir arquivos com essas partes, conserve esta versão do Vexillum. Reabra por **Arquivo → Abrir projeto JSON**. O histórico local mantém até dez projetos, identificados pelo nome, com a versão mais recente de cada um. Renomeie o projeto para manter uma variante. O limite de armazenamento depende do navegador e pode ser excedido por imagens grandes. Mantenha cópias JSON, especialmente no modo privado ou ao abrir via file://.

## Do desenho ao pano

### Desenhar sem limites

- **P, caneta de curvas.** Clique para retas e arraste para curvas. Clique no primeiro ponto ou use Enter para fechar. **Terminar linha** deixa o traço aberto. Shift prende o ângulo em passos de 15°.
- **N, lápis.** Desenhe à mão livre. O traço é suavizado e vira uma curva editável. Termine perto do início para fechar a forma.
- **A, editar nós.** Arraste nós e alças. Duplo clique na linha cria um nó. Duplo clique no nó alterna entre canto e curva. Alt+arrastar puxa novas alças. Delete exclui os nós selecionados.
- **Converter em curvas**, em Propriedades, transforma formas, símbolos, textos e partes dos modelos vetoriais em curvas com nós.
- As ferramentas de desenho podem sair da borda da bandeira. O zoom vai até 4.000%. Em Texto, qualquer fonte instalada pode ser usada pelo nome.

### Definir o tamanho

Abra **Tamanho real** na barra superior ou use Shift+R. Informe altura e largura em mm, cm, m, polegadas ou pés. Os tipos 1 a 7 seguem os panos de 45 cm da [Lei 5.700/1971](https://www.planalto.gov.br/ccivil_03/leis/l5700compilado.htm). As réguas, o medidor (R) e as **Medidas reais** em Propriedades passam a usar esse tamanho.

- **Formato** oferece dez recortes de pano. Para um formato próprio, desenhe uma forma fechada e escolha **Usar como formato do pano**.
- **Acabamento** define bainha, tralha com ilhoses ou bainha para mastro, sangria, margem de costura e verso espelhado ou legível.
- **Ver em 3D** mostra a bandeira no mastro ou na parede, ao lado de uma pessoa de 1,75 m.
- **Conferência** aponta imagens com pouca resolução, peças pequenas demais para costura e áreas transparentes, e calcula a área de tecido de cada cor.

### Gerar os arquivos

| Arquivo | Uso |
| --- | --- |
| PDF 1:1 | Gráfica. Página vetorial no tamanho final, com sangria, marcas de corte e de dobra |
| PDF em folhas | Impressora comum. Folhas A4 a A0, Carta, Legal, Tabloide ou rolo, numeradas, com sobreposição e mapa |
| Moldes | Costura. Um molde por cor, com linha de corte e linha de costura |
| Ficha técnica | Medidas, acabamento, cores e área de tecido em A4 |
| SVG em milímetros | Edição ou produção em outro programa |
| DXF | Plotter de recorte ou laser. Unidade em milímetros, uma camada por cor |
| PNG | Impressão ou visualização, com a densidade gravada |

Imprima sempre em 100%, sem ajustar à página, e confira a régua de 10 cm antes de imprimir o restante. Os textos saem como contornos, sem depender de fontes. As cores são RGB: peça uma amostra no tecido antes da tiragem. Os valores CMYK da ficha são uma conversão simples. As margens iniciais são valores comuns de partida. Confirme as medidas com a gráfica ou com quem vai costurar.

Os 553 modelos em PNG têm cerca de 90 × 60 pixels. Na produção, os contornos são redesenhados como vetores e detalhes finos ficam aproximados. Prefira um modelo SVG quando houver. Páginas acima de 5,08 m usam UserUnit, que alguns programas antigos ignoram.

## Atalhos

| Ação | Teclas |
| --- | --- |
| Desfazer e refazer | Ctrl+Z e Ctrl+Y ou Ctrl+Shift+Z |
| Duplicar camada ou seleção | Ctrl+J ou Alt+arrastar |
| Selecionar tudo e desmarcar | Ctrl+A e Ctrl+D |
| Recortar, copiar e colar no editor | Ctrl+X, Ctrl+C e Ctrl+V |
| Seleção retangular e laço | M e L |
| Mover e transformar | V e F |
| Pincel e borracha | B e E |
| Conta-gotas e balde de tinta | I e G |
| Caneta de curvas, nós e lápis | P, A e N |
| Formas e texto | U e T |
| Medir e abrir Tamanho real | R e Shift+R |
| Corte, mão e zoom | C, H e Z |
| Nova camada de pincel | Ctrl+Shift+N |
| Exportar | Ctrl+Shift+S |
| Guia de atalhos | ? |
| Salvar JSON | Ctrl+S |
| Excluir | Delete |
| Deslocar 1 ou 10 unidades do desenho | Setas ou Shift+setas |

No macOS, use Command em lugar de Ctrl. Os atalhos ficam inativos durante a edição de campos.

Em telas pequenas, deslize a barra de ferramentas. F abre a transformação mesmo quando o navegador reserva Ctrl+T. Arraste os cantos para redimensionar a partir do centro, use Shift para alterar as proporções ou arraste o círculo para girar. Enter confirma e Esc cancela. A tecla de espaço move a tela temporariamente. Com U, escolha a forma e arraste. Shift restringe a forma a um quadrado ou círculo. P cria retas e curvas. Conclua com Enter.

M e L delimitam o pincel, a borracha, o preenchimento e a cópia. A borracha cria uma máscara reversível na camada ativa. Sem seleção, G altera a cor de um objeto compatível. Com seleção, cria um preenchimento na área marcada. O recorte C ajusta a área do projeto sem rasterizar os componentes. A área de transferência é interna. A escala de referência usa uma altura de 600 unidades. Alguns atalhos são reservados pelo navegador. Veja tools.js para editar as combinações.

## Exportação e Wikibox

- SVG contém apenas a composição visível. Os elementos nativos são vetoriais. Imagens importadas são incorporadas como imagens em base64. SVGs externos não são decompostos em camadas e imagens raster permanecem raster. Use SVGs autocontidos. Textos dependem das fontes instaladas no dispositivo de leitura. Alguns repositórios podem restringir imagens incorporadas.
- PNG e JPG usam 512, 1024, 2048 ou 4096 px no lado maior. A outra dimensão é arredondada. O JPG usa qualidade 0,97 e fundo sólido. Para áreas transparentes no PNG, oculte os campos opacos.
- Os perfis quadrados preservam a proporção e centralizam o desenho. Discord oferece 128 e 256 px, X usa 1024 px e stickers usam 512 px. São imagens para envio ou adaptação, sem instalação de pacotes de stickers. Confira os limites do serviço de destino.
- O ZIP reúne 21 arquivos. Inclui um SVG, quatro JPG, oito PNG proporcionais e oito PNG quadrados. Para cada tamanho PNG, há uma versão com fundo e outra sem fundo adicional. As variantes podem ficar iguais em desenhos opacos. A cor escolhida no exportador define o fundo sólido.
- **Wikibox** mostra uma simulação e sugere o nome do SVG. Envie a imagem à wiki de destino e ajuste o parâmetro conforme a predefinição utilizada. A cópia usa a área de transferência do navegador. Se necessário, selecione o código manualmente.

## Manutenção

- `index.html` contém a estrutura da página e os controles.
- `style.css` define temas e layouts responsivos.
- `studio.js` contém o modelo de camadas, os desenhos, os eventos e a persistência.
- `export.js` contém a simulação de infocaixa, conversão em Canvas e geração local de ZIP.
- `vector.js` contém as curvas, os formatos de pano e o modelo físico em milímetros.
- `pen.js` contém a caneta, o lápis, a edição de nós, o medidor e as medidas reais.
- `geometry.js` converte o projeto em geometria real, separa as cores e calcula bainha e sangria.
- `pdf.js` escreve os PDFs e `production.js` monta folhas, moldes, DXF, SVG, PNG e ficha técnica.
- `workshop.js` contém a janela Tamanho real e as réguas. `scene.js` contém a visualização 3D.
- `vendor/clipper.js` é a biblioteca [Clipper](http://www.angusj.com), sob a licença Boost. Veja `vendor/LICENSE-clipper.txt`.

Para verificar uma alteração, teste o ciclo de abrir, editar, salvar e recarregar um projeto com SVG importado. Confira a transparência do PNG, a leitura do SVG e a integridade do ZIP. Os modelos nacionais são referências visuais editáveis e não têm certificação oficial.

Powered by Pantheon Team

## Biblioteca de bandeiras

Abra **Bandeiras** no painel de elementos. No celular, toque primeiro em **Elementos**. A busca ignora acentos e combina palavras, siglas, nomes alternativos e períodos disponíveis. Filtre por coleção e tipo. O filtro **Referências externas** abre páginas de origem, categorias e pesquisas em uma nova guia, sem conexão automática durante o uso normal.

## Modelos editáveis

Acesse **Modelos → Modelos editáveis** ou clique em **Bandeiras**. Selecione uma miniatura e depois **Editar modelo**. A opção **Adicionar como camada** preserva a arte como uma imagem única sobre o projeto atual.

| Tipo de origem | Modelos | Partes |
| --- | ---: | ---: |
| SVG | 832 | 7.689 |
| PNG | 553 | 3.112 |
| Total | 1.385 | 10.801 |

Clique na arte ou na lista de camadas. Renomeie a parte, ajuste a cor, posição, escala, rotação ou opacidade. Cada parte usa as dimensões da bandeira como referência. As setas mudam a ordem. O olho oculta e o cadeado bloqueia. Restaurar parte repõe a aparência e a posição originais. Use Desfazer para recuperar partes excluídas.

- Vetores mantêm as formas e os grupos de detalhes. Emblemas complexos podem reunir vários traços em uma só parte. Use **Converter em curvas** para editar os nós.
- Imagens PNG usam máscaras de cor. Regiões de cor semelhante podem estar juntas e mover uma delas pode expor transparência. As bordas podem apresentar pixels da cor anterior. A resolução continua sendo a original. Modelos monocromáticos ou de uma única máscara permitem alterar a cor de toda a parte e adicionar elementos.
- Uma mesma bandeira pode representar várias entidades. Das 1.445 entradas originais, 64 foram reunidas por igualdade de pixels em duas renderizações (360 × 240 e 727 × 457), exigindo também a mesma proporção. A lista de nomes alternativos aparece em **Outros nomes** e em duplicates.csv. Os nomes originais continuam pesquisáveis e as coleções podem se sobrepor. Versões com proporções, detalhes, paletas ou estilos diferentes foram preservadas.
- A biblioteca contém ainda 364 referências externas. Não entram na contagem dos modelos locais.
- Para entregar a outra pessoa uma arte independente do catálogo, exporte SVG ou PNG. Projetos JSON com partes precisam da mesma versão do catálogo. A estrutura de camadas é guardada no JSON. O arquivo parts.js implementa a composição e a edição das partes.

- **Baixar original** salva o arquivo do acervo sem as mudanças do projeto. Para obter a composição atual, use **Exportar**.

### Origem e manutenção

O arquivo `catalog.js` contém os dados incorporados e as licenças MIT. O arquivo `flags.js` implementa a busca, paginação, inserção e substituição de cores. Ambos são necessários na instalação modular e devem acompanhar os demais arquivos ao publicar. O acervo é uma cópia estática, sem sincronização com o GitHub.

- [WikiboxStudio](https://github.com/RegulusAnon/WikiboxStudio) fornece os pacotes em offline/pt-BR/vendor/flagpacks. Versões idênticas em outros idiomas e pacotes comuns aos editores foram consolidados.
- [wikiboxmileditor](https://github.com/RegulusAnon/wikiboxmileditor) fornece as variantes Unicode e os modelos simplificados complementares. Os seis pacotes de PNG compartilhados com o Studio foram conferidos.
- [wikibox-alliance-emulator](https://github.com/RegulusAnon/wikibox-alliance-emulator) fornece os SVGs 4:3 para os mesmos 271 códigos do Studio. [Flag-icons](https://github.com/lipis/flag-icons) © Panayiotis Lipiridis e colaboradores, MIT.
- [Twemoji](https://github.com/jdecked/twemoji) © Twitter, Inc. e colaboradores, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), extraído de Twemoji Mozilla em SVG. Sark é um redesenho CC0.
- A coleção expandida da Angloesfera contém reconstruções esquemáticas. As coleções lusófona e hispânica incluem as prévias nacionais dos arquivos e os índices externos. O acervo helênico contém redesenhos e arquivos obtidos a partir do catálogo do Wikimedia Commons.
- Confira a autoria e os termos de cada imagem antes de republicar. As licenças variam por arquivo. Strangereal inclui arte de Ace Combat e TNO contém arte dos criadores do mod. A licença dos componentes do aplicativo não abrange automaticamente as bandeiras.
