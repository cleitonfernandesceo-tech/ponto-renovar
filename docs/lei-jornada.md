# Limites da lei da jornada — como o app se mantém em dia

Atualizado em 13/12/2026. Não é parecer jurídico: o contador confirma o que for de lei.

## Onde fica cada coisa
- **Limites da lei** (horas por semana, horas por dia, dias de repouso, divisor do salário-hora): tabela `LEI_JORNADA` no `ponto-renovar.jsx`, uma linha por mudança, cada uma com a data em que passa a valer e a base legal.
- **Horário da Renovar** (quem entra quando): `expedienteDoDia` no mesmo arquivo. Muda só quando o dono decide.

## O que já está na tabela (fontes oficiais)
| Desde | Semana | Dia | Repouso | Divisor | Base |
|---|---|---|---|---|---|
| 05/10/1988 | 44h | 8h | 1 dia | 220 | CF art. 7º XIII e XV |
| 16/12/2026 | 42h | 8h | 2 dias | 210 | EC 141/2026 art. 6º I e art. 10 I |
| 16/12/2027 | 40h | 8h | 2 dias | 200 | EC 141/2026 art. 6º II |

Divisores 210 e 200: anúncio do decreto que regulamenta a EC (MTE, 19/11/2026). Limite de 8h por dia e compensação só por convenção ou acordo coletivo: Portaria MTE 2.041/2026 (DOU 23/11/2026).

## O que lê a tabela
- Cadastro do colaborador: a jornada contratual não passa do máximo da lei no dia.
- Folha: divisor do salário-hora pela lei do dia 1º da competência.
- Radar de conformidade: semana com menos de 2 dias de descanso a partir de 16/12/2026.
- Vigia no painel do gestor: se o horário programado passa de um limite que já vale ou começa em até 120 dias, aparece um aviso. O app **nunca** troca o horário sozinho.

## Quando sair lei nova
1. Acrescentar a linha na tabela `LEI_JORNADA` (data e base legal).
2. Rodar `node testes.mjs` e `node build.mjs`.
3. Abrir PR em rascunho; só vai ao ar com o "pode" do dono.

## Convenção do comércio de BH (CONVENCAO_COLETIVA)

| Desde | Limite por dia | Fonte |
|---|---|---|
| 16/12/2026 | 8h25 | Informado pelo dono em 13/12/2026: a convenção do comércio de BH (SECBHR) permite até 8h25 por dia para distribuir as 42h. O PDF da convenção fica em um site que este servidor não consegue abrir; conferir o texto com o contador. |

Grade da loja a partir de 16/12/2026: segunda a sexta, 8h30 às 18h24 (8h24 de trabalho, 1h de almoço e lanche das 17h às 17h30), sem sábado. Soma 42h por semana.

`limiteDiarioMinEm(data)` usa o maior entre o limite da lei e o da convenção em vigor naquele dia. O aviso do painel só soma uma semana inteira dentro da mesma lei.

## Vigia mensal (tools/vigia-leis.mjs)

Todo dia 1 do mês às 9h (Brasília; mudou de semanal para mensal a pedido do dono em 13/12/2026) o GitHub Actions (`.github/workflows/vigia-leis.yml`) lê:
- os dados abertos da Câmara dos Deputados, buscando projetos sobre a jornada de trabalho (inclui a lei das micro e pequenas empresas, que ainda é projeto);
- as páginas das convenções Fecomércio e Sindilojas no site do Sindicato dos Comerciários de BH, procurando PDFs de convenção e aditivos.

O site do Planalto recusa leitura vinda dos servidores do GitHub (fora do Brasil), por isso a Câmara entra no lugar.

O que ele viu fica na branch `vigia-estado`. Se aparecer item novo ligado a jornada, descanso ou convenção, ele abre um aviso (issue com o rótulo `vigia-leis`), e o GitHub manda e-mail ao dono. Ele não muda o app: a atualização de `LEI_JORNADA` ou `CONVENCAO_COLETIVA` vem em um PR em rascunho e só vai ao ar com o "pode" do dono.
