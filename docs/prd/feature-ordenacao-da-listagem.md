# PRD — Ordenação da listagem de produtos

> Tipo: PRD de feature · Data: 2026-12-01
> **Status:** Implementada
>
> <!-- Valores possíveis: "Aguardando implementação" | "Implementada". Atualize para "Implementada" quando todas as specs estiverem concluídas. -->

## 1. Visão geral

A listagem pública de produtos passa a aceitar uma ordem pedida pela loja. A loja, em outro projeto, já mostra quatro opções: preço do menor ao maior, preço do maior ao menor, mais vendidos e mais recentes. Esta entrega faz a listagem devolver os mesmos produtos de hoje, na ordem escolhida.

Sem pedido de ordem, a listagem usa "mais vendidos". Nesse modo, "mais vendidos" é o destaque já marcado no cadastro, não a quantidade comprada. A vitrine não muda. A tela da loja fica de fora: esta entrega é a leitura da listagem.

## 2. Problema que resolve

A loja tem o controle de ordem e a listagem não tem ordem definida. Quem abre o catálogo não consegue ver primeiro o mais barato, o mais caro, o destaque ou o mais recente. A posição de um produto pode mudar de uma leitura para outra sem ninguém ter pedido isso.

Quem sofre é o visitante ou cliente que usa esse controle, e a loja, que já oferece as quatro opções e não tem como a listagem cumpri-las.

O pedido de compra já guarda o que foi comprado e em qual quantidade. Esta entrega não usa esse dado. "Mais vendidos" aqui é o destaque do cadastro, o mesmo conceito da vitrine. Um produto muito comprado e não marcado não abre o catálogo.

## 3. Público-alvo

- Visitante ou cliente que lê a listagem pública e escolhe a ordem do catálogo.
- A loja, em outro projeto, que envia a ordem junto com a leitura que já faz.

Admin não ordena por esta entrega. O detalhe do produto continua restrito ao admin e não é a fonte da página da loja.

## 4. Objetivo do recorte atual

Fazer a listagem pública ordenar o conjunto que já devolve, pelos quatro valores que a loja já usa, com "mais vendidos" como padrão quando a ordem não vem. O filtro atual continua valendo antes da ordem. O corpo da resposta de sucesso continua o de hoje.

## 5. Funcionalidades

**Essenciais:**

- Ordenar a listagem pública por `price-asc`, `price-desc`, `best-selling` ou `newest`.
- Quando a ordem não vem, usar `best-selling`.
- Em `best-selling`, colocar primeiro os produtos marcados como destaque e, depois, os demais. Dentro de cada grupo, do mais recente para o mais antigo.
- Em `newest`, ordenar do mais recente para o mais antigo, sem separar destaque.
- Em `price-asc` e `price-desc`, ordenar pelo preço do card. Produto sem preço numérico continua na lista e vai para o fim nas duas direções.
- Manter os filtros de categoria e subcategoria que a listagem já aceita, aplicados antes da ordem.
- Recusar ordem vazia, repetida ou diferente dos quatro valores, sem devolver a lista.
- Continuar devolvendo o produto completo, como a listagem já devolve hoje.

**Desejáveis:**

- Nenhuma neste recorte.

## 6. Fora do escopo

- Rota nova de catálogo. A ordem entra na listagem pública que a loja já lê.
- Mudar a vitrine: grupos, limite, capa, preço do card e a ordem que a vitrine já usa.
- Paginação ou limite novo na listagem.
- Campo novo na resposta para informar o preço usado na ordem ou a posição.
- Contar vendas a partir dos pedidos. "Mais vendidos" não é quantidade comprada.
- Alterar o cadastro do destaque, da data ou do preço.
- A tela da loja. Quem consome a listagem mostra o controle e envia a ordem.
- Mudar o que acontece quando a leitura dos produtos falha. Esse caminho continua como a listagem já faz hoje.

## 7. Regras de negócio

- Regra 1: A ordem chega no parâmetro `sort`. Os únicos valores aceitos são `price-asc`, `price-desc`, `best-selling` e `newest`.
- Regra 2: Sem `sort`, a ordem é `best-selling`.
- Regra 3: Os filtros atuais reduzem o conjunto. A ordem só organiza o que passou no filtro. A ordem não inclui nem exclui produto por si.
- Regra 4: `best-selling` separa dois grupos. No primeiro, só produto com destaque marcado. No segundo, destaque desmarcado ou ausente. Dentro de cada grupo, a data mais recente vem primeiro.
- Regra 5: `newest` usa só a data, da mais recente para a mais antiga. Destaque não muda essa ordem.
- Regra 6: O preço de ordenação é o preço do card. Com modelos, é o menor preço entre os modelos. Sem modelos, é o preço do produto. O preço do primeiro modelo não é o preço de ordenação. O preço solto do produto não entra na conta quando há modelos.
- Regra 7: `price-asc` vai do menor preço numérico para o maior. `price-desc` vai do maior para o menor. Nas duas, produto sem preço numérico de card fica depois de todos os que têm preço.
- Regra 8: Preço zero é preço numérico. Ele participa da ordem de preço. Não é tratado como preço ausente.
- Regra 9: Empate de data, empate de preço e empate entre produtos sem preço usam a mesma identidade do produto, em ordem crescente. É o desempate que a vitrine já aplica junto com a data.
- Regra 10: Espaços nas pontas do valor de `sort` são ignorados. O que sobrar precisa ser exatamente um dos quatro valores. Maiúsculas diferentes, valor vazio, mais de um valor e qualquer outro texto recusam a leitura.
- Regra 11: A recusa de ordem é uma resposta de erro, sem a lista de produtos. A lista vazia de um filtro que não achou produto continua sendo sucesso, como hoje.
- Regra 12: A resposta de sucesso continua com o mesmo formato e a mesma mensagem da listagem atual. A ordem dos produtos é o que muda.

## 8. Fluxos principais

### Fluxo 1 — Abrir o catálogo sem escolher ordem

1. O visitante abre a listagem, com ou sem categoria e subcategoria.
2. A loja lê a listagem pública sem enviar `sort`.
3. O sistema aplica os filtros que vieram.
4. O sistema devolve os produtos em ordem `best-selling`.
5. A loja mostra essa lista. O controle pode aparecer em "Mais vendidos", porque esse é o padrão.

### Fluxo 2 — Escolher uma ordem

1. O visitante escolhe uma das quatro opções.
2. A loja lê de novo a listagem, com os mesmos filtros e com `sort` igual ao valor da opção.
3. O sistema devolve os mesmos produtos que o filtro já devolveria, na ordem pedida.
4. A loja mostra a lista nessa ordem. O preço exibido no card continua sendo o preço de card já definido: o menor entre os modelos, ou o preço do produto quando não há modelos.

### Fluxo 3 — Ordem que a listagem não aceita

1. A leitura chega com `sort` vazio, repetido ou fora dos quatro valores.
2. O sistema recusa a leitura.
3. A lista de produtos não vem.
4. A loja não trata essa recusa como catálogo vazio.

## 9. Critérios de aceite

- O visitante consegue ver a listagem em cada uma das quatro ordens.
- Sem `sort`, o sistema devolve a ordem `best-selling`.
- O sistema não tira produto da listagem por causa da ordem. Produto sem preço continua na lista, no fim, quando a ordem é de preço.
- O sistema não usa quantidade comprada para ordenar.
- Quando `sort` é inválido, o sistema recusa e não devolve produtos.
- Quando o filtro não acha produto e a ordem é válida ou está ausente, o sistema devolve sucesso com lista vazia.
- A vitrine continua com os mesmos grupos, o mesmo limite e a mesma ordem de hoje.
- O corpo de sucesso da listagem continua o de hoje. Só a ordem dos produtos muda.

## 10. Stack

Node.js, TypeScript, Express e MongoDB com Mongoose. A listagem pública, o destaque, a data do produto, o preço do produto e o preço de cada modelo já existem. Nenhuma biblioteca nova.

## 11. Justificativa da stack

A ordem é uma leitura do catálogo que a loja já consome. Destaque, data e preços já estão no produto. Contar pedido, criar outra leitura ou trocar o banco não faz parte do problema. A vitrine já separa o destaque e já desempata pela data e pela identidade do produto. A listagem passa a usar esses mesmos fatos, no conjunto inteiro filtrado, sem o limite da vitrine.

## 12. Fases de construção

### Fase 1 — Ordem na listagem pública

Objetivo: a listagem que a loja já lê devolve os produtos na ordem pedida, ou na ordem padrão, e recusa ordem inválida.
Specs:

- Spec 01 — Ordenar a listagem pública

## 13. Specs funcionais detalhadas

> Cada spec deve ser autossuficiente: um agente de codificação vai ler SÓ esta spec (mais as dependências) para montar o plano técnico e implementar. Preencha todos os campos; se um não se aplica, escreva "Não se aplica" e o porquê.

### Spec 01 — Ordenar a listagem pública

- **Fase:** Fase 1 — Ordem na listagem pública
- **Objetivo (o quê):** A listagem pública devolve o conjunto filtrado de hoje em `price-asc`, `price-desc`, `best-selling` ou `newest`. Sem `sort`, a ordem é `best-selling`. Ordem inválida recusa a leitura e não traz produtos.
- **Intenção (por quê):** A loja já oferece essas quatro opções e a listagem não tem ordem estável. Se a ordem for outra rota, a loja passa a ter duas leituras do mesmo catálogo. Se "mais vendidos" contar pedido, a lista responde outra pergunta, a das compras, e não o destaque que esta decisão escolheu. Se produto sem preço sumir só no sort de preço, o catálogo muda conforme a opção. Se a ordem inválida cair no padrão, um erro da loja parece o catálogo normal.
- **Contexto:** A listagem pública devolve os produtos, com os filtros de categoria e subcategoria que já existem, e o produto completo, inclusive modelos e galeria quando existirem. Hoje essa leitura não tem ordem definida. A vitrine é outra leitura: quatro grupos, um card com uma foto e um preço, limite por grupo, ordem pela data com desempate pela identidade do produto. Na vitrine, destaque é o produto marcado no cadastro. O preço do card de produto com modelos é o menor preço entre os modelos. Sem modelos, o preço do card é o preço do produto. A página da loja abre no primeiro modelo, mas o card não mostra esse preço quando outro modelo é mais barato. O detalhe do produto continua de admin. A loja lê a listagem, não o detalhe. O pedido guarda itens comprados, e esta spec não lê pedido.
- **Atores:** Visitante ou cliente, por meio da loja, que lê a listagem com ou sem `sort`.
- **Descrição do comportamento:** A loja continua lendo a listagem pública. Pode enviar `sort`. O sistema tira os espaços das pontas desse valor. Se não veio valor, a ordem aplicada é `best-selling`. Se veio exatamente um dos quatro valores, a ordem aplicada é essa. Se veio vazio, mais de um valor, ou qualquer texto que não seja um dos quatro, o sistema recusa com erro de pedido e não devolve produtos. Nos caminhos aceitos, o sistema aplica primeiro os filtros de categoria e subcategoria, do mesmo jeito que hoje. Depois ordena só esse conjunto. A resposta de sucesso mantém o formato e a mensagem atuais da listagem. Cada produto continua completo. A ordem do array é a ordem pedida. A vitrine não entra nessa leitura e não muda.
- **Entradas e saídas:** Entram os filtros de listagem que já existem e, opcionalmente, `sort`. Saída de sucesso: a mesma confirmação de listagem de hoje e os produtos na ordem definida. Saída de ordem inválida: erro de pedido, confirmação negativa e uma mensagem em português dizendo que a ordenação não é aceita. Essa saída não inclui a lista de produtos. Lista vazia por filtro continua sendo sucesso, com a lista vazia.
- **Dados/entidades envolvidos (conceitual):** Produto da listagem: identidade, destaque marcado ou não, data já gravada, preço do produto quando não há modelos, lista de modelos com preço quando há modelos. Preço de ordenação: um número, o preço do card, ou a ausência desse número. Grupos de `best-selling`: destaques e não destaques. A resposta não ganha entidade nova.
- **Estados e transições:** Não se aplica. Esta spec só lê. Não grava produto, não altera destaque e não altera pedido.
- **Regras de negócio:**
  - `sort` aceita só `price-asc`, `price-desc`, `best-selling` e `newest`, depois de remover espaços das pontas. A comparação distingue maiúsculas.
  - Ausência de `sort` equivale a `best-selling`.
  - Valor vazio depois da limpeza, mais de um valor na mesma leitura, ou texto diferente dos quatro valores recusa a leitura inteira.
  - Filtro primeiro, ordem depois. Produto fora do filtro continua fora. Produto dentro do filtro continua dentro, tenha preço e destaque ou não.
  - `best-selling`: destaque marcado primeiro. Destaque desmarcado ou ausente depois. Dentro de cada grupo, data mais recente primeiro. Na mesma data, identidade do produto em ordem crescente.
  - `newest`: data mais recente primeiro e, na mesma data, identidade do produto em ordem crescente. Sem grupo de destaque.
  - Preço de ordenação com modelos: o menor preço numérico entre os modelos. Preço de ordenação sem modelos: o preço numérico do produto. Sem nenhum preço numérico de card, o produto não recebe um zero no lugar.
  - `price-asc`: preços numéricos do menor para o maior, depois os sem preço. `price-desc`: preços numéricos do maior para o menor, depois os sem preço. Empate de preço numérico, e empate entre os sem preço, seguem data mais recente e, depois, identidade crescente.
  - Preço zero ordena como zero. Fica antes de qualquer preço positivo em `price-asc` e continua antes dos produtos sem preço em `price-desc`.
  - A resposta de sucesso não inclui um campo com o preço de ordenação. Quem mostra o card continua calculando o preço do card como já está definido.
  - Falha ao ler os produtos não vira recusa de ordenação. Continua o comportamento atual da listagem.
- **Validações:** Validar `sort` antes de devolver produtos. Aceitar ausência. Aceitar um único valor, já sem espaços nas pontas, que seja exatamente um dos quatro. Recusar o resto. Não validar de novo destaque, data ou preço: a ordem usa o que já está gravado. Preço de modelo que não seja número não conta como preço de card. Se nenhum preço de modelo for número e não houver preço numérico de produto, o produto vai para o grupo sem preço.
- **Fluxo do usuário (passo a passo):**
  1. O visitante abre a listagem ou troca a ordem no controle da loja.
  2. A loja lê a listagem pública com os filtros atuais e, se houver escolha, com um `sort`.
  3. O sistema valida a ordem. Se for inválida, recusa e para.
  4. O sistema filtra como hoje e ordena o resultado.
  5. A loja recebe os produtos nessa ordem e mostra o catálogo. O preço do card que a loja mostra é o mesmo número que definiu a posição no sort de preço.
- **Casos de borda e erros:**
  - Sem `sort`: ordem `best-selling`. Quem já lia a listagem sem ordem passa a receber essa ordem.
  - `sort` com espaços só nas pontas e um valor válido no meio: aceita esse valor.
  - `sort` vazio, só com espaços, com maiúsculas diferentes, com dois valores ou com texto desconhecido: recusa, sem lista.
  - Dois destaques com a mesma data: o de identidade menor vem primeiro. Dois não destaques também.
  - Produto sem o campo de destaque: entra no segundo grupo de `best-selling`. Em `newest`, compete só pela data.
  - Produto com modelos a 80 e 40: no preço, ordena por 40, mesmo que a página abra em 80.
  - Produto sem modelos e com preço: ordena por esse preço.
  - Produto sem preço numérico de card: permanece na lista, depois de todos os preços numéricos, tanto do menor para o maior quanto do maior para o menor.
  - Dois produtos sem preço: entre si, data mais recente primeiro e, na mesma data, identidade crescente.
  - Preço zero e preço ausente: o zero entra na faixa numérica. O ausente fica no fim.
  - Dois produtos com o mesmo preço de card: data mais recente primeiro e, na mesma data, identidade crescente. Não é ordem de nome.
  - Filtro que não acha produto e ordem válida ou ausente: sucesso com lista vazia.
  - Filtro que não acha produto e ordem inválida: recusa, sem lista. Não é a lista vazia.
  - Leitura da vitrine: grupos, limite, capa e ordem permanecem os de hoje.
  - Falha na leitura dos produtos: a listagem responde como já responde hoje, e essa falha não é a recusa de `sort`.
- **Impacto no existente:** A listagem pública deixa de vir sem ordem definida. Toda leitura sem `sort` passa a vir em `best-selling`. O produto mais recente, se não estiver marcado como destaque, não abre mais o catálogo nessa leitura padrão. Filtros, formato de sucesso, mensagem de sucesso e o conteúdo de cada produto permanecem. A vitrine, o detalhe, o cadastro, o carrinho e o pedido não mudam. A loja, em outro projeto, precisa enviar um dos quatro valores quando o visitante escolher uma ordem, e tratar a recusa como erro, não como catálogo vazio. O card da loja precisa continuar mostrando o menor preço dos modelos para a posição bater com o preço visível. Isso não faz parte desta spec.
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado três produtos no filtro, A destaque com data antiga, B destaque com data recente e C sem destaque com data mais recente que as duas, quando a listagem é lida sem `sort`, então a ordem é B, A, C.
  - Dado esses mesmos três produtos, quando `sort` é `newest`, então a ordem é C, B, A.
  - Dado dois destaques com a mesma data, quando a ordem é `best-selling`, então vem primeiro o de identidade menor, e os dois vêm antes de qualquer produto sem destaque.
  - Dado um produto sem modelos a 50, um produto com modelos a 80 e a 40, e um produto sem preço numérico, quando `sort` é `price-asc`, então a ordem de preço é 40, 50 e, por último, o sem preço.
  - Dado esses mesmos três produtos, quando `sort` é `price-desc`, então a ordem é 50, 40 e, por último, o sem preço.
  - Dado dois produtos com o mesmo preço de card e datas diferentes, quando a ordem é de preço, então o de data mais recente vem primeiro.
  - Dado um produto com preço zero e um sem preço, quando `sort` é `price-asc`, então o zero vem antes do sem preço.
  - Dado um filtro de categoria que exclui um produto, quando a listagem é ordenada, então esse produto não aparece, em nenhuma das quatro ordens.
  - Dado `sort` com valor `price-asc` cercado de espaços, quando a listagem é lida, então a ordem aplicada é `price-asc`.
  - Dado `sort` vazio, repetido ou com valor fora dos quatro, quando a listagem é lida, então a resposta é erro de pedido, a confirmação é negativa, há mensagem em português e a lista de produtos não vem.
  - Dado um filtro que não devolve produto e `sort` ausente ou válido, quando a listagem é lida, então a resposta é sucesso e a lista vem vazia.
  - Dado a vitrine já montada hoje, quando a listagem passa a ordenar, então a vitrine permanece com os mesmos grupos, limite e ordem.
- **Definição de pronto:** A listagem pública aplica as quatro ordens e o padrão `best-selling`, mantém filtro e corpo de sucesso, deixa produto sem preço no fim do sort de preço e recusa `sort` inválido sem devolver produtos. A vitrine permanece como está.
- **Dependências:** A listagem pública já existente, com filtro de categoria e subcategoria e com o produto completo na resposta. O destaque e a data já gravados no produto. A regra já existente do preço do card: menor preço entre os modelos, ou preço do produto quando não há modelos. O desempate de data e identidade já usado na vitrine, só como referência de ordem. Nenhuma spec anterior deste PRD.
- **Fora do escopo desta spec:** Vitrine, detalhe, cadastro, carrinho, pedido, contagem de vendas, paginação, campo novo na resposta, rota nova e a tela da loja.

## 14. Ordem recomendada de implementação

1. Spec 01 — Ordenar a listagem pública

Há uma spec só. As quatro ordens, o padrão e a recusa são o mesmo contrato. Implementar uma ordem sem as outras deixaria a listagem sem o padrão que a loja vai encontrar quando não enviar `sort`, ou faria uma opção do controle falhar enquanto as outras já existem.
