# PRD — Checkout transparente

> Tipo: PRD de feature · Data: 2026-12-08
> **Status:** Implementada
>
> <!-- Valores possíveis: "Aguardando implementação" | "Implementada". Atualize para "Implementada" quando todas as specs estiverem concluídas. -->

## 1. Visão geral

Quem compra paga na própria loja. A rota de fechamento que hoje abre uma sessão no provedor brasileiro passa a criar a cobrança direto: Pix, cartão ou boleto. A resposta traz o que a tela precisa desenhar. Não traz link para o comprador sair do site.

O pedido nasce pendente antes da chamada, e o id dele é a referência da cobrança. O carrinho só perde as linhas quando a cobrança existe. Recusa definitiva apaga o pedido e deixa o carrinho. Uma tentativa seguinte da mesma compra consulta essa referência antes de criar outra cobrança.

O pedido só fica pago quando o aviso do provedor diz que o cliente pagou. Pix usa o recebimento. Cartão e boleto usam a confirmação. Vencido cancela só o que ainda está pendente.

Esta entrega é a API. A tela da loja fica de fora. A tela consome o que esta API devolve.

## 2. Problema que resolve

Hoje o fechamento brasileiro cria uma sessão de checkout e devolve um link. O comprador sai da loja para pagar Pix, cartão ou boleto numa página do provedor. O pedido e o carrinho são gravados antes de saber se a cobrança nasceu. O aviso de pagamento procura o pedido pela sessão de checkout.

Quem sofre: o comprador, que não conclui o pagamento na loja, e a operação, que não consegue repetir uma chamada perdida sem arriscar uma segunda cobrança. O que passa a ser possível: cobrar os três meios na resposta da própria API, repetir a mesma compra pela referência do pedido e marcar pago ou cancelado pelo aviso certo de cada meio.

## 3. Público-alvo

- Visitante da loja, sem conta, que já monta o carrinho e fecha a compra.
- Cliente com conta, que fecha a compra logado.
- Admin, que lista pedidos e passa a ver pago ou cancelado por esses avisos.

A página é de outro projeto. Ela envia os dados que já coleta e desenha QR, boleto ou a mensagem de cartão com a resposta desta API.

## 4. Objetivo do recorte atual

Trocar a sessão de checkout por cobrança direta de Pix, cartão e boleto, sem link de saída, com o pedido como referência da cobrança e com o status pago ou cancelado vindo do aviso do provedor.

## 5. Funcionalidades

**Essenciais:**

- Criar a cobrança no provedor a partir do pedido, com o id do pedido como referência estável.
- Cobrar Pix com vencimento no dia, e devolver QR, copia-e-cola e expiração.
- Cobrar boleto com vencimento em três dias corridos, sem multa e sem juros, e devolver linha digitável, código de barras, endereço do PDF e vencimento.
- Cobrar cartão na hora, à vista ou em até 12 vezes sem juros, e devolver que a cobrança foi aceita, sem dizer que o pedido está pago.
- Apagar o pedido numa recusa definitiva e manter o carrinho. Esvaziar só as linhas daquele pedido quando a cobrança existe.
- Na tentativa seguinte, reusar o pedido pendente sem cobrança e consultar a referência antes de criar outra.
- Marcar pago ou cancelado pelos avisos do provedor, achando o pedido pela referência ou pelo id da cobrança.

**Desejáveis:**

- Nenhum neste recorte. O que parecia desejável está em "Fora do escopo".

## 6. Fora do escopo

- A tela da loja. Este recorte não desenha o formulário. A tela já coleta contato, endereço, frete e pagamento.
- Cupom, vale-presente, desconto e "5% no Pix".
- Juros no parcelamento do cartão. Multa ou juros depois do vencimento do boleto.
- Salvar perfil, endereço ou token de cartão a partir do checkbox da tela. Número, validade e código do cartão não ficam gravados.
- Concluir desafio do emissor do cartão, ou devolver a URL desse desafio.
- Trava contra dois processamentos no mesmo instante. Esse caso ainda pode criar duas cobranças.
- Reserva ou baixa de estoque. Continua só a saída das linhas do carrinho quando a cobrança existe.
- A rota de fechamento que não usa o provedor brasileiro.
- Mudar o e-mail de cobrança que o provedor envia por conta própria.
- Nova consulta de status para o visitante. Quem já lista pedidos continua lendo o status que o aviso gravou.
- Chargeback. O estorno que o aviso já trata continua valendo.

## 7. Regras de negócio

Decisões confirmadas na sessão:

- Regra 1: A rota de fechamento do provedor brasileiro cria a cobrança direto. Ela não cria sessão de checkout e não devolve link para outra página.
- Regra 2: Os meios aceitos são Pix, cartão e boleto. Meio ausente ou diferente desses três recusa a compra sem criar pedido.
- Regra 3: O valor é a soma dos itens precificados no servidor mais o frete escolhido. O corpo não informa esse total.
- Regra 4: Parcelamento existe só no cartão, de 1 a 12. Uma parcela, ou quantidade ausente, cobra o valor único. De 2 a 12 cobra a quantidade e o total do pedido, sem acréscimo. Acima de 12 recusa sem chamar o provedor. Pix e boleto ignoram quantidade de parcelas e cobram o total numa cobrança só.
- Regra 5: Pix vence na data civil do Brasil em que a cobrança é criada. Boleto vence três dias corridos depois dessa data. Cartão envia a data de hoje porque o provedor exige uma data. A captura do cartão é imediata.
- Regra 6: O pedido nasce pendente antes da chamada ao provedor. O id do pedido é a referência enviada na cobrança. Essa referência não muda nas tentativas da mesma compra.
- Regra 7: O carrinho perde as linhas do pedido somente quando existe cobrança para ele. A saída usa as linhas gravadas no pedido.
- Regra 8: Recusa definitiva apaga o pedido e a identidade daquela compra. O carrinho permanece.
- Regra 9: Timeout ou resposta perdida não é recusa. O pedido fica pendente, o carrinho permanece e a API não cria outra cobrança na mesma chamada.
- Regra 10: A tentativa seguinte procura um pedido pendente do mesmo comprador que ainda não tem id de cobrança. Se houver mais de um, vale o mais recente. Ela consulta o provedor por essa referência antes de criar.
- Regra 11: Se a consulta achar cobrança, ela vale, mesmo com o carrinho diferente. A API grava o id, tira do carrinho só as linhas daquele pedido e responde sucesso.
- Regra 12: Se a consulta não achar cobrança e itens, frete, total e meio forem os mesmos do pedido, a API cria a cobrança nesse pedido.
- Regra 13: Se a consulta não achar cobrança e itens, frete, total ou meio tiverem mudado, a API apaga o pedido pendente e cria outro com o carrinho atual. Endereço e identidade permanecem os do pedido quando os quatro campos são os mesmos.
- Regra 14: Cartão e boleto ficam pagos na confirmação do pagamento. Pix fica pago no recebimento do valor. Um recebimento que chega depois do pago não muda o pedido.
- Regra 15: Vencido, captura de cartão recusada ou risco reprovado cancelam o pedido somente se ele ainda está pendente. Análise de risco em espera deixa o pedido pendente.
- Regra 16: Estorno cancela o pedido e marca o pagamento como estornado, inclusive se o pedido já estava pago.
- Regra 17: O mesmo aviso, recebido de novo, não aplica o efeito outra vez.
- Regra 18: Número, validade e código do cartão seguem para o provedor e não são gravados. O checkbox de salvar informações não altera conta, endereço nem cartão.
- Regra 19: Os dados do titular enviados com o cartão são os da compra: nome, e-mail, CPF, telefone, CEP e número do endereço. O nome impresso é o do cartão. O IP é o do aparelho de quem paga, não o do servidor.
- Regra 20: Se a resposta do cartão exigir desafio do emissor, a API trata como recusa. Não devolve a URL. Apaga o pedido e mantém o carrinho. Se a resposta já trouxer uma cobrança, a API cancela essa cobrança no provedor antes de apagar o pedido.
- Regra 21: A mensagem de recusa de cartão pede para revisar os dados ou usar outro meio. Ela não repete o texto cru do provedor.
- Regra 22: Cliente do provedor já ligado à conta é reutilizado quando o e-mail da compra é o e-mail da conta. Nos outros casos a API cria o cliente para a cobrança e não grava esse cliente na conta do visitante.
- Regra 23: O aviso de pagamento acha o pedido pela referência, que é o id do pedido, ou pelo id da cobrança guardado. Uma parcela posterior do mesmo cartão chega com outro id de cobrança e a mesma referência. Ela não cancela nem reabre um pedido já pago.
- Regra 24: Dois processamentos da mesma compra no mesmo instante podem criar duas cobranças. Esta entrega não impede esse caso.

## 8. Fluxos principais

### Fluxo 1 — Pix aceito

1. A pessoa envia a compra com o meio Pix, junto com identidade, endereço e frete que o fechamento já exige.
2. A API valida a compra, cria o pedido pendente e envia a cobrança com a referência desse pedido e vencimento no dia.
3. O provedor aceita. A API grava o id da cobrança, tira do carrinho as linhas do pedido e devolve o id do pedido, o QR, o copia-e-cola e a expiração.
4. O pedido continua pendente até o aviso de recebimento.

### Fluxo 2 — Boleto aceito

1. A pessoa envia a compra com o meio boleto.
2. A API cria o pedido pendente e a cobrança com vencimento em três dias corridos, sem multa e sem juros.
3. A API grava o id da cobrança, esvazia as linhas do pedido e devolve linha digitável, código de barras, endereço do PDF e vencimento.
4. O pedido continua pendente até o aviso de confirmação.

### Fluxo 3 — Cartão aceito

1. A pessoa envia a compra com o meio cartão, os dados do cartão e a quantidade de parcelas de 1 a 12.
2. A API cria o pedido pendente e envia a cobrança com o cartão, o titular da compra e o IP de quem paga.
3. O provedor aceita sem pedir desafio. A API grava o id da cobrança, esvazia as linhas do pedido e devolve o id do pedido com a mensagem de cobrança aceita.
4. A resposta não diz que está pago. O pedido fica pendente até a confirmação, ou permanece pendente se o aviso for de análise de risco em espera.

### Fluxo 4 — Cartão recusado

1. A pessoa envia o cartão.
2. O provedor recusa, ou exige desafio do emissor.
3. A API não devolve texto cru nem URL de desafio. Apaga o pedido. O carrinho fica.
4. Se o desafio veio junto com uma cobrança já criada, a API cancela essa cobrança antes de apagar o pedido.

### Fluxo 5 — Chamada perdida e nova tentativa

1. A API cria o pedido e a chamada ao provedor estoura o tempo.
2. A API responde erro genérico, deixa o pedido pendente e não mexe no carrinho.
3. A pessoa pede de novo.
4. A API acha esse pedido, consulta a referência e só cria cobrança se não existir nenhuma.
5. Se o carrinho mudou e não há cobrança, a API apaga esse pedido e segue com um pedido novo.

### Fluxo 6 — Aviso de pagamento

1. O provedor avisa que o Pix foi recebido, ou que o cartão ou o boleto foi confirmado.
2. A API acha o pedido pela referência ou pelo id da cobrança e marca pago.
3. Se o aviso for de vencimento, captura recusada ou risco reprovado, e o pedido ainda estiver pendente, a API cancela.
4. O mesmo aviso, de novo, não muda o pedido outra vez.

## 9. Critérios de aceite

- O comprador consegue pagar Pix, cartão e boleto sem receber link de sessão nem link de fatura.
- O sistema deve criar o pedido pendente antes da chamada e usar o id dele como referência.
- O sistema deve esvaziar só as linhas daquele pedido quando a cobrança existe.
- O sistema deve apagar o pedido e manter o carrinho numa recusa definitiva.
- O sistema não deve criar outra cobrança depois de um timeout sem antes consultar a referência.
- O sistema não deve dizer que o cartão está pago na resposta da criação.
- O sistema não deve gravar número, validade ou código do cartão.
- O sistema não deve devolver a URL de desafio do emissor.
- Quando o Pix é recebido, o sistema deve marcar o pedido pago.
- Quando o cartão ou o boleto é confirmado, o sistema deve marcar o pedido pago.
- Quando a cobrança vence e o pedido ainda está pendente, o sistema deve cancelar.
- Quando o pedido já está pago, um recebimento posterior ou uma parcela posterior não deve cancelar nem reabrir o pedido.

## 10. Stack

API Node com Express e TypeScript, MongoDB, carrinho de visitante e de conta, pedido, identidade da compra e o provedor brasileiro de cobrança já integrado. O fechamento continua na rota que hoje cria a sessão desse provedor. O aviso de pagamento continua no recebimento de webhooks que já existe.

Nada de fila, trava distribuída ou outro provedor de pagamento.

## 11. Justificativa da stack

A compra, o visitante, o frete, a identidade e o cliente do provedor já existem. A troca é o tipo de cobrança e o que a resposta e o aviso fazem com o pedido. Um provedor novo, ou uma trava nova, aumentaria o recorte sem mudar a regra que já foi fechada: a referência do pedido e a consulta antes de criar de novo.

## 12. Fases de construção

### Fase 1 — Cobrança na resposta da loja

Objetivo: a rota deixa de abrir sessão e passa a criar a cobrança dos três meios.
Specs:

- Spec 01 — Pix e o pedido como referência
- Spec 02 — Boleto
- Spec 03 — Cartão

### Fase 2 — Pago e cancelado pelo aviso

Objetivo: o status do pedido acompanha o meio, sem depender da sessão de checkout.
Specs:

- Spec 04 — Aviso de pagamento

### Fase 3 — Repetir a mesma compra

Objetivo: timeout e segundo clique não criam outra cobrança quando a primeira já existe.
Specs:

- Spec 05 — Nova tentativa pela referência

## 13. Specs funcionais detalhadas

> Cada spec deve ser autossuficiente: um agente de codificação vai ler SÓ esta spec (mais as dependências) para montar o plano técnico e implementar. Preencha todos os campos; se um não se aplica, escreva "Não se aplica" e o porquê.

### Spec 01 — Pix e o pedido como referência

- **Fase:** 1
- **Objetivo (o quê):** Fechar uma compra Pix cria o pedido pendente, cria a cobrança com o id do pedido como referência, esvazia as linhas desse pedido e devolve QR e copia-e-cola. A resposta não tem link de saída.
- **Intenção (por quê):** O comprador precisa pagar o Pix na loja, e uma chamada perdida precisa ter um pedido estável para achar a cobrança depois. Sem a referência gravada antes da chamada, a retentativa não tem o que consultar.
- **Contexto:** O fechamento atual valida identidade, CPF, endereço, frete e itens, cria o pedido, grava a identidade da compra, esvazia o carrinho e abre uma sessão de checkout. Visitante e conta já passam por esse fechamento. O cliente do provedor já é reutilizado quando o e-mail da compra é o da conta. Esta spec troca a sessão pela cobrança Pix e adia o esvaziamento do carrinho até a cobrança existir. Cartão e boleto deixam de cair na sessão: até as specs deles, esses meios recusam sem criar pedido e sem criar sessão.
- **Atores:** Visitante e cliente logado. O admin não dispara esta spec.
- **Descrição do comportamento:** A pessoa pede o fechamento com meio Pix. A API aplica as validações que o fechamento já aplica. Se forem válidas, cria o pedido pendente, com total de itens mais frete, e a identidade da compra. Envia a cobrança Pix para o cliente do provedor, com vencimento na data civil do Brasil de hoje e com a referência igual ao id do pedido. Se o provedor aceita, grava o id da cobrança no pedido, tira do carrinho as linhas gravadas nesse pedido e responde sucesso com o id do pedido, a imagem do QR, o copia-e-cola e a expiração. O pedido permanece pendente. Se o provedor recusa de forma definitiva, apaga o pedido e a identidade e responde erro, com o carrinho intacto. Se a chamada estoura o tempo ou a resposta se perde, o pedido fica pendente, o carrinho fica intacto e a API não tenta criar outra cobrança nessa mesma chamada. A resposta desse caso é erro genérico. A consulta da retentativa é a Spec 05.
- **Entradas e saídas:** Entram os dados que o fechamento já recebe: comprador, itens, meio, nome, e-mail, CPF, telefone, frete e endereço. Para esta spec o meio é Pix. Sai, no sucesso, o id do pedido, a imagem do QR em base64, o copia-e-cola e a expiração. Sai, na recusa, um erro sem link. Não sai link de sessão nem link de fatura.
- **Dados/entidades envolvidos (conceitual):** Pedido: itens, total, frete, endereço, meio, status pendente, status de pagamento pendente, id da cobrança quando ela existe, referência igual ao próprio id. Identidade da compra, como o fechamento já grava. Cliente do provedor, reutilizado ou criado para a cobrança. Carrinho do visitante ou da conta.
- **Estados e transições:** Sem pedido, a validação falha e nada é gravado. Validação ok cria pedido pendente sem id de cobrança. Aceite grava o id da cobrança e esvazia as linhas. Recusa definitiva apaga pedido e identidade. Timeout deixa o pedido pendente sem id de cobrança. Pago não acontece nesta spec.
- **Regras de negócio:** Regras 1, 2, 3, 5, 6, 7, 8, 9 e 22. A regra 4 não cria parcela no Pix.
- **Validações:** As mesmas do fechamento atual para identidade, CPF, e-mail, telefone, endereço, frete e itens. Meio diferente de Pix, cartão ou boleto recusa sem pedido. Cartão e boleto, nesta spec, recusam sem pedido e sem sessão.
- **Fluxo do usuário (passo a passo):**
  1. A pessoa envia a compra Pix.
  2. A API recusa dados incompletos sem criar pedido.
  3. A API cria o pedido pendente e a cobrança.
  4. No aceite, devolve QR e copia-e-cola e tira as linhas do carrinho.
  5. Na recusa, apaga o pedido e devolve erro.
- **Casos de borda e erros:** Provedor recusa a cobrança: pedido e identidade somem, carrinho fica, resposta de erro. Timeout: pedido pendente sem id de cobrança, carrinho fica, erro genérico, sem segunda criação na mesma chamada. Cliente do provedor não pode ser criado: a API não segue para a cobrança, apaga o pedido se ele já tiver nascido e mantém o carrinho. Visitante com e-mail de uma conta continua com a regra atual de para quem o pedido aponta. Cupom enviado no corpo é ignorado e não muda o total.
- **Impacto no existente:** A rota deixa de criar sessão e de devolver o link. O esvaziamento do carrinho, que hoje ocorre ao criar o pedido, passa a ocorrer só com cobrança aceita. O pedido guarda o id da cobrança no lugar do id da sessão. Cartão e boleto deixam de abrir a sessão enquanto as specs 02 e 03 não os implementam.
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado uma compra Pix válida, quando o provedor aceita, então a resposta traz id do pedido, QR, copia-e-cola e expiração, sem link de sessão ou de fatura, e o carrinho perde as linhas desse pedido.
  - Dado uma compra Pix válida, quando o provedor recusa, então não resta pedido nem identidade e o carrinho continua igual.
  - Dado que a chamada estoura o tempo, quando a API responde, então existe um pedido pendente sem id de cobrança, o carrinho está intacto e não houve uma segunda criação nessa chamada.
  - Dado o meio cartão ou boleto, quando a pessoa fecha a compra nesta spec, então a API recusa sem criar pedido e sem criar sessão.
- **Definição de pronto:** Pix válido devolve os dados do QR, recusa não deixa pedido, e a rota não devolve mais link de checkout.
- **Dependências:** Nenhuma. O fechamento, a identidade, o carrinho e o cliente do provedor já existem.
- **Fora do escopo desta spec:** Boleto, cartão, aviso de pago, consulta da retentativa quando a pessoa pede de novo.

### Spec 02 — Boleto

- **Fase:** 1
- **Objetivo (o quê):** O meio boleto cria uma cobrança com vencimento em três dias corridos e devolve linha digitável, código de barras, endereço do PDF e a data de vencimento.
- **Intenção (por quê):** O comprador precisa pagar o boleto na loja, com um prazo bastante para o banco e sem multa que o recorte não definiu.
- **Contexto:** A Spec 01 cria o pedido pendente, usa a referência, esvazia o carrinho só no aceite e apaga o pedido na recusa. O boleto hoje entra na sessão junto com Pix e cartão. Esta spec passa a aceitar boleto nessa mesma rota, com o ciclo de vida da Spec 01.
- **Atores:** Visitante e cliente logado.
- **Descrição do comportamento:** Com o meio boleto e a compra válida, a API cria o pedido pendente e a cobrança no valor de itens mais frete, vencendo três dias corridos após a data civil do Brasil de hoje. Não envia multa nem juros. Não envia quantidade de parcelas. No aceite, grava o id da cobrança, esvazia as linhas do pedido e responde o id do pedido, a linha digitável, o código de barras, o endereço do PDF e o vencimento. Na recusa definitiva, apaga pedido e identidade e mantém o carrinho. No timeout, deixa o pedido pendente sem segunda criação na mesma chamada.
- **Entradas e saídas:** Entram os mesmos dados do fechamento, com meio boleto. Sai, no sucesso, id do pedido, linha digitável, código de barras, endereço do PDF e vencimento. Não sai link de sessão nem link de fatura. A quantidade de parcelas, se vier, é ignorada.
- **Dados/entidades envolvidos (conceitual):** Os mesmos da Spec 01. A cobrança de boleto tem vencimento, linha digitável, código de barras e endereço do PDF.
- **Estados e transições:** Iguais às da Spec 01, para o meio boleto. Pago continua fora desta spec.
- **Regras de negócio:** Regras 1, 3, 4, 5, 6, 7, 8, 9 e 22.
- **Validações:** As do fechamento atual. Meio boleto passa a ser aceito. Vencimento é calculado pela API, não vem do corpo.
- **Fluxo do usuário (passo a passo):**
  1. A pessoa envia a compra com boleto.
  2. A API cria o pedido e a cobrança para três dias corridos.
  3. No aceite, devolve os dados do boleto e tira as linhas do carrinho.
  4. Na recusa, apaga o pedido e mantém o carrinho.
- **Casos de borda e erros:** Recusa e timeout seguem a Spec 01. Quantidade de parcelas enviada junto não divide o boleto. Corpo com multa ou juros é ignorado. O PDF é o endereço devolvido pelo provedor, não um arquivo gerado pela loja.
- **Impacto no existente:** O meio boleto deixa de abrir sessão e passa a ter resposta própria. O prazo deixa de ser o da página do provedor.
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado uma compra boleto válida, quando o provedor aceita, então a resposta traz linha digitável, código de barras, endereço do PDF e vencimento em três dias corridos, e o carrinho perde as linhas do pedido.
  - Dado que o corpo pede parcelas ou multa, quando a cobrança é criada, então ela é uma cobrança única, sem multa e sem juros.
  - Dado que o provedor recusa, quando a API responde, então não resta pedido e o carrinho permanece.
- **Definição de pronto:** Boleto aceito devolve os quatro dados de pagamento, com vencimento de três dias e sem acréscimo.
- **Dependências:** Spec 01 — pedido pendente, referência, esvaziar só no aceite, apagar na recusa.
- **Fora do escopo desta spec:** Cartão, aviso de pago, carnê, retentativa da Spec 05.

### Spec 03 — Cartão

- **Fase:** 1
- **Objetivo (o quê):** O meio cartão cobra na hora, de 1 a 12 vezes sem juros, e responde que a cobrança foi aceita. Recusa, inclusive desafio do emissor, apaga o pedido e não mostra o motivo cru nem uma URL.
- **Intenção (por quê):** O comprador digita o cartão na loja. A loja não pode guardar o cartão, não pode tratar desafio como sucesso e não pode apresentar um parcelamento mais caro do que o pedido.
- **Contexto:** A Spec 01 define o ciclo do pedido. O formulário já envia número, nome impresso, validade, código e a quantidade de parcelas. O titular da compra já está na identidade e no endereço. O provedor exige o IP de quem paga quando o cartão vai na criação.
- **Atores:** Visitante e cliente logado.
- **Descrição do comportamento:** A API confere a quantidade de parcelas antes de criar o pedido. Ausente ou 1 segue como cobrança única, só com o valor do pedido. De 2 a 12 segue com a quantidade e o total do pedido, sem valor de parcela inflado. Acima de 12, ou quantidade inválida, recusa sem criar pedido e sem chamar o provedor. Dados do cartão incompletos também recusam sem pedido. Na compra válida, cria o pedido pendente e envia o cartão, o titular da compra e o IP de quem paga, com vencimento na data de hoje. Se o provedor aceita e não pede desafio, grava o id da cobrança, esvazia as linhas e responde sucesso com o id do pedido e a mensagem de cobrança aceita. A resposta não diz que está pago, mesmo se o provedor já confirmar na mesma resposta. Se o status devolvido for análise de risco em espera, a cobrança existe: o pedido fica pendente, o carrinho esvazia as linhas e a resposta continua sendo cobrança aceita. Se o provedor recusa, a API responde o erro genérico da regra 21, apaga o pedido e a identidade e mantém o carrinho. Se a resposta pedir desafio do emissor, a API não devolve a URL. Se essa resposta trouxer cobrança, cancela a cobrança no provedor e só então apaga o pedido. O comprador recebe o mesmo erro genérico e o carrinho fica. Número, validade e código não são gravados em pedido, conta, log de erro nem aviso.
- **Entradas e saídas:** Entram os dados do fechamento, mais número do cartão, nome impresso, mês e ano de validade, código de segurança e quantidade de parcelas. Entra também o IP de quem chamou a API. Sai, no aceite, o id do pedido e a mensagem de cobrança aceita. Sai, na recusa, o erro genérico. Não saem os dados do cartão de volta, nem URL de desafio, nem link de fatura.
- **Dados/entidades envolvidos (conceitual):** Pedido e identidade, como na Spec 01. Cobrança de cartão: valor único ou quantidade e total, titular da compra, IP do pagador. O cartão em si não é uma entidade gravada.
- **Estados e transições:** Parcelas inválidas ou cartão incompleto: sem pedido. Aceite: pedido pendente com id de cobrança e carrinho sem aquelas linhas. Análise em espera: o mesmo estado pendente. Recusa ou desafio: sem pedido. Pago fica para a Spec 04.
- **Regras de negócio:** Regras 1, 3, 4, 5, 6, 7, 8, 18, 19, 20 e 21.
- **Validações:** Número, nome impresso, validade e código presentes. Quantidade de parcelas inteira, de 1 a 12, ou ausente como 1. Identidade, endereço, frete e itens como no fechamento atual. CEP e número do endereço presentes, porque o titular enviado ao provedor precisa deles.
- **Fluxo do usuário (passo a passo):**
  1. A pessoa envia o cartão e as parcelas.
  2. A API recusa parcelas acima de 12 ou cartão incompleto sem criar pedido.
  3. A API cria o pedido e envia a cobrança.
  4. No aceite, devolve cobrança aceita e tira as linhas do carrinho.
  5. Na recusa ou no desafio, apaga o pedido, cancela cobrança criada só no caso do desafio e devolve o erro genérico.
- **Casos de borda e erros:** Provedor recusa o cartão: erro genérico, sem o texto do provedor, sem pedido. Desafio com cobrança já criada: a cobrança é cancelada; se o cancelamento falhar, o pedido ainda é apagado, o carrinho fica e a resposta continua o erro genérico. A cobrança que não pôde ser cancelada fica sem pedido. Timeout segue a Spec 01. Checkbox de salvar informações marcado ou desmarcado não grava nada além do que o pedido e a identidade já guardam. Parcelas no Pix ou no boleto não são esta spec.
- **Impacto no existente:** O cartão deixa de ser pago na página do provedor. O pedido de cartão aceito fica pendente até o aviso, mesmo quando a criação já volta confirmada. O fechamento passa a ler dados de cartão e o IP do pagador, sem persistir o cartão.
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado um cartão válido em 1 vez, quando o provedor aceita, então a resposta diz que a cobrança foi aceita, não diz que está pago, e o pedido fica pendente com id de cobrança.
  - Dado um cartão válido em 12 vezes, quando a cobrança é criada, então o total cobrado é o total do pedido, dividido em 12, sem acréscimo.
  - Dado quantidade 13, quando a pessoa envia o cartão, então a API recusa sem criar pedido e sem chamar o provedor.
  - Dado que o provedor recusa ou pede desafio, quando a API responde, então a mensagem é genérica, não há URL, não resta pedido e o carrinho permanece.
  - Dado o aceite, quando se consulta o que ficou gravado, então número, validade e código do cartão não estão no pedido nem na conta.
- **Definição de pronto:** Cartão de 1 a 12 é cobrado sem juros, recusa e desafio não deixam pedido nem URL, e o cartão não fica armazenado.
- **Dependências:** Spec 01 — ciclo do pedido, referência, carrinho e recusa.
- **Fora do escopo desta spec:** Aviso que marca pago, token para a próxima compra, concluir o desafio, trava de clique duplo.

### Spec 04 — Aviso de pagamento

- **Fase:** 2
- **Objetivo (o quê):** O aviso do provedor marca o pedido pago ou cancelado conforme o meio, achando o pedido pela referência ou pelo id da cobrança.
- **Intenção (por quê):** Criar a cobrança não significa que o dinheiro foi pago. Pix não avisa confirmação. Cartão só avisa o crédito na conta cerca de 32 dias depois. O pedido precisa mudar no momento em que o cliente pagou, e sumir da pendência quando ninguém paga.
- **Contexto:** O recebimento de avisos já existe, confere o segredo e ignora o mesmo aviso recebido de novo. Hoje ele procura o pedido pela sessão de checkout e marca pago na confirmação. Pix de cobrança direta não manda essa confirmação. Esta spec troca a busca e os efeitos. Estorno já cancela e marca estornado. Isso permanece.
- **Atores:** O provedor dispara o aviso. Visitante, cliente e admin apenas enxergam o status do pedido nas listagens que já existem.
- **Descrição do comportamento:** O aviso traz o evento, o id do aviso, a cobrança e a referência. A API recusa aviso sem o segredo esperado, como hoje. Acha o pedido pela referência quando ela for um id de pedido desta loja. Se não achar pela referência, acha pelo id da cobrança guardado no pedido. Se não achar, responde erro para o provedor poder tentar de novo, sem criar pedido. O mesmo id de aviso não aplica o efeito duas vezes. Confirmação marca pago o cartão e o boleto que ainda não estão pagos, e marca o pedido como confirmado. Recebimento marca pago o Pix que ainda não está pago. Recebimento de cartão ou boleto que já está pago não muda nada. Recebimento de Pix que já está pago não muda nada. Vencido, captura de cartão recusada ou risco reprovado cancelam somente o pedido ainda pendente, com pagamento falho. Análise de risco em espera deixa pendente. Risco aprovado não marca pago por si. O pago do cartão continua dependendo da confirmação. Estorno marca estornado e cancela, mesmo se já estava pago. Aviso de cobrança criada não tira o pedido de pendente. Parcela posterior, com outro id de cobrança e a mesma referência, segue a mesma regra: não reabre nem cancela um pedido já pago. Aviso de uma sessão de checkout antiga, sem referência de pedido e sem id de cobrança conhecido, continua podendo achar o pedido pelo identificador de sessão que ele já guardava, para não perder compras antigas ainda abertas.
- **Entradas e saídas:** Entra o aviso do provedor. Sai a atualização do pedido. A resposta ao provedor continua acusando o recebimento quando o efeito foi aplicado ou quando o aviso era repetido. Sai erro quando o pedido desta cobrança nova não existe.
- **Dados/entidades envolvidos (conceitual):** Aviso: id único, evento, id da cobrança, referência do pedido. Pedido: status da compra e status do pagamento. Status de pagamento: pendente, pago, falho, estornado. Status da compra: pendente, confirmado, cancelado. Os status de enviado e entregue que já existem não são mexidos por esta spec.
- **Estados e transições:** Pendente mais confirmação de cartão ou boleto vira confirmado e pago. Pendente mais recebimento de Pix vira confirmado e pago. Pendente mais vencido, captura recusada ou risco reprovado vira cancelado e falho. Pago mais recebimento permanece pago. Pago mais vencido de parcela permanece pago. Qualquer estado pago ou pendente mais estorno vira cancelado e estornado. Pendente mais análise em espera permanece pendente.
- **Regras de negócio:** Regras 14, 15, 16, 17 e 23.
- **Validações:** Segredo do aviso igual ao esperado. Evento desconhecido responde erro, como o recebimento já faz para evento que não trata. Referência que não é um pedido desta loja não cria pedido.
- **Fluxo do usuário (passo a passo):**
  1. O provedor envia o aviso.
  2. A API confere o segredo e se esse aviso já foi aplicado.
  3. A API acha o pedido.
  4. A API aplica pago, cancelado ou estorno, ou não muda nada quando a regra manda ignorar.
- **Casos de borda e erros:** Aviso repetido responde sucesso sem mudar o pedido. Pedido já pago recebe confirmação de novo e continua pago. Pix pendente recebe só o recebimento e fica pago. Cartão pendente recebe só o recebimento, sem confirmação anterior, e continua pendente, porque o crédito na conta não substitui a confirmação. Boleto vencido e depois pago: o vencido cancela se ainda estava pendente; um aviso posterior de confirmação não reabre o cancelado. Esta entrega não reabre cancelado. Cobrança de desafio que foi cancelada na Spec 03 e mesmo assim avisa: sem pedido, a API responde erro. Compras antigas com sessão de checkout continuam localizáveis pelo id de sessão.
- **Impacto no existente:** A busca principal deixa de ser a sessão de checkout. Pix passa a poder ficar pago. Vencido passa a cancelar pendente. Captura recusada e risco reprovado passam a cancelar pendente. Estorno e o descarte de aviso repetido permanecem.
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado um Pix pendente, quando chega o recebimento, então o pedido fica confirmado e pago.
  - Dado um cartão pendente, quando chega a confirmação, então o pedido fica confirmado e pago.
  - Dado um cartão já pago, quando chega o recebimento dias depois, então o pedido continua pago.
  - Dado um boleto pendente, quando chega vencido, então o pedido fica cancelado e o pagamento fica falho.
  - Dado um pedido já pago, quando chega vencido de outra parcela com a mesma referência, então o pedido continua pago.
  - Dado um aviso já aplicado, quando ele chega de novo, então o pedido não muda.
  - Dado um segredo errado, quando o aviso chega, então a API recusa e não muda pedido.
- **Definição de pronto:** Pix, cartão e boleto mudam de status pelos eventos desta spec, e a sessão de checkout deixa de ser a única forma de achar o pedido.
- **Dependências:** Spec 01 — pedido com referência e, no aceite, id da cobrança. Spec 02 e Spec 03 para existirem boleto e cartão novos. Avisos de Pix já podem ser verificados só com a Spec 01.
- **Fora do escopo desta spec:** Criar a cobrança, devolver QR ou boleto, chargeback, reabrir pedido cancelado, avisar a loja por e-mail.

### Spec 05 — Nova tentativa pela referência

- **Fase:** 3
- **Objetivo (o quê):** Um novo fechamento do mesmo comprador reusa o pedido pendente sem cobrança, consulta a referência e só cria cobrança se ainda não existir.
- **Intenção (por quê):** O provedor não recusa uma segunda cobrança com a mesma referência. Quem clica de novo depois de um timeout precisa cair na cobrança que talvez já tenha nascido, ou numa compra nova se o carrinho mudou.
- **Contexto:** A Spec 01 deixa o pedido pendente sem id de cobrança quando a resposta se perde, com o carrinho ainda cheio. As specs 02 e 03 usam o mesmo ciclo. O comprador pode mudar quantidade, frete, endereço ou meio antes de tentar outra vez. Dois cliques no mesmo instante continuam fora desta spec.
- **Descrição do comportamento:** Antes de criar um pedido novo, a API procura o pedido pendente mais recente daquele comprador, visitante ou conta, que ainda não tem id de cobrança. Se não houver, segue o fluxo normal da spec do meio. Se houver, consulta no provedor as cobranças daquela referência. Se existir cobrança, grava o id no pedido, tira do carrinho somente as linhas gravadas naquele pedido e responde o sucesso do meio, mesmo que o carrinho atual esteja diferente. Não cria outra cobrança. Se não existir cobrança e itens, frete, total e meio do pedido forem iguais ao fechamento que está sendo pedido, cria a cobrança nesse pedido, com a mesma referência. Se não existir cobrança e algum desses quatro tiver mudado, apaga o pedido pendente e a identidade dele e começa um pedido novo com o carrinho atual, no fluxo normal do meio. Endereço ou identidade diferentes, com os quatro campos iguais, não disparam pedido novo: a cobrança sai no pedido que já existe. Se a consulta ao provedor falhar, a API não cria cobrança nem pedido novo. Responde erro genérico, deixa o pedido pendente e mantém o carrinho. A comparação de itens olha produto, quantidade, tamanho e modelo das linhas do pedido contra as linhas que este fechamento cobraria. Frete compara serviço e preço. Total é o total do pedido. Meio é Pix, cartão ou boleto.
- **Entradas e saídas:** Entram os mesmos dados de um fechamento. Sai a mesma resposta de sucesso do meio, quando a cobrança existe ou é criada. Sai erro genérico quando a consulta falha. Não sai uma segunda cobrança para a mesma referência enquanto a consulta mostra que a primeira existe.
- **Dados/entidades envolvidos (conceitual):** Pedido pendente sem id de cobrança. Referência igual ao id do pedido. Cobrança encontrada no provedor. Carrinho atual e linhas do pedido, que podem divergir.
- **Estados e transições:** Pedido sem cobrança mais cobrança encontrada passa a ter id de cobrança, e as linhas dele saem do carrinho. Pedido sem cobrança, consulta vazia e carrinho igual permanece o mesmo pedido e ganha a cobrança criada agora. Pedido sem cobrança, consulta vazia e carrinho diferente é apagado. Outro pedido nasce no lugar. Consulta falha: o pedido segue sem id de cobrança.
- **Regras de negócio:** Regras 6, 7, 10, 11, 12, 13 e 24.
- **Validações:** A consulta só reusa pedido do mesmo comprador. Pedido que já tem id de cobrança não entra nesta busca. Pedido de outro visitante ou de outra conta não é reusado. A validação do meio e do cartão continua a das specs 01, 02 e 03 antes de criar um pedido novo. No reuso com carrinho igual, o cartão enviado nesta tentativa é o que segue para o provedor. O cartão da tentativa anterior não foi gravado.
- **Fluxo do usuário (passo a passo):**
  1. A pessoa pede o fechamento outra vez.
  2. A API procura pedido pendente seu sem id de cobrança.
  3. A API consulta a referência no provedor.
  4. Se achar, conclui aquele pedido e responde sucesso.
  5. Se não achar e a compra for a mesma, cria a cobrança naquele pedido.
  6. Se não achar e a compra tiver mudado, apaga o pedido e cria outro.
- **Casos de borda e erros:** Não há pedido pendente sem cobrança: o fechamento cria um pedido novo, como nas specs 01 a 03. A consulta falha: erro genérico, sem criação. Carrinho ganhou quantidade e a cobrança antiga existe: a cobrança antiga vale, saem só as linhas do pedido antigo, e o que não estava naquele pedido permanece no carrinho. Meio mudou de Pix para cartão e não há cobrança: o pedido Pix pendente é apagado e nasce um pedido de cartão. Dois fechamentos ao mesmo tempo podem ambos não achar cobrança e ambos criar. Esta spec não cobre esse caso. Pedido pendente que já tem cobrança, como um Pix aguardando pagamento, não é reusado. O carrinho dele já foi esvaziado na criação.
- **Impacto no existente:** O fechamento deixa de sempre criar um pedido novo quando o mesmo comprador tem um pendente sem cobrança. O esvaziamento no reuso usa as linhas do pedido achado, não o carrinho inteiro do momento.
- **Critérios de aceite (Dado/Quando/Então):**
  - Dado um pedido pendente sem cobrança e uma cobrança já criada com a referência dele, quando a pessoa fecha de novo, então a API grava esse id, não cria outra cobrança e responde sucesso.
  - Dado que o carrinho mudou e a cobrança da referência existe, quando a pessoa fecha de novo, então saem do carrinho só as linhas daquele pedido.
  - Dado que não existe cobrança e itens, frete, total e meio são os mesmos, quando a pessoa fecha de novo, então a cobrança nasce naquele pedido.
  - Dado que não existe cobrança e o meio mudou, quando a pessoa fecha de novo, então o pedido antigo é apagado e nasce outro.
  - Dado que a consulta ao provedor falha, quando a pessoa fecha de novo, então não nasce pedido novo nem cobrança nova.
- **Definição de pronto:** Repetir o fechamento depois de um timeout reaproveita a cobrança existente ou o mesmo pedido, e só abre pedido novo quando a compra mudou e ainda não há cobrança.
- **Dependências:** Spec 01, Spec 02 e Spec 03 — cada meio precisa saber criar a cobrança e responder o sucesso. Spec 04 não é necessária para criar ou reusar, e passa a achar o pedido reusado pela mesma referência.
- **Fora do escopo desta spec:** Trava contra dois processamentos simultâneos. Guardar o cartão da primeira tentativa para reenviar sem a pessoa digitar de novo. Reabrir um pedido que já tem cobrança.

## 14. Ordem recomendada de implementação

1. Spec 01 — Pix e o pedido como referência
2. Spec 04 — Aviso de pagamento
3. Spec 02 — Boleto
4. Spec 03 — Cartão
5. Spec 05 — Nova tentativa pela referência

A Spec 01 tira o link de sessão e cria a referência. A Spec 04 em seguida faz o Pix poder ficar pago, que é o fechamento do primeiro meio. Boleto e cartão reutilizam esse ciclo. A retentativa por último, porque ela consulta uma cobrança que as specs anteriores já sabem criar. Seguir essa ordem evita implementar a repetição antes de existir cobrança, e evita marcar pago com a busca antiga pela sessão.
