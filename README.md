# Macro Tracker

App para acompanhar calorias, macros (proteína, carboidrato, gordura) e peso, feito para os alimentos e marcas do Brasil: você cadastra os seus alimentos com os valores da embalagem e vai reutilizando.

Feito em HTML + CSS + JavaScript puro, sem build e sem dependências, pensado primeiro para celular (mesma linha do Placar Global). No iPhone, abra no Safari e use "Adicionar à Tela de Início" para usar em tela cheia, como um app.

## Como rodar

```bash
python3 -m http.server 8000
```

e acesse http://localhost:8000. (O IndexedDB precisa de um servidor; abrir o arquivo direto pode não salvar.)

## O que tem

- **Diário**: refeições do dia (café, almoço, lanche, jantar, ceia), cada alimento com sua quantidade. Toque no ＋ para adicionar, toque num item para mudar a quantidade, trocar de refeição ou remover.
- **Histórico**: setas ‹ › ou toque na data para ir a qualquer dia anterior.
- **Metas**: calorias e macros por dia, com anel e barras de progresso.
- **Alimentos**: cadastro próprio (nome, marca, porção em g, ml ou unidade, kcal e macros). Se deixar as calorias em branco, são calculadas pelos macros. Os mais usados aparecem primeiro.
- **Peso**: registro diário e gráfico (30 dias, 90 dias, tudo).
- **Gamificação**: anéis animados, "+kcal" subindo, confete ao bater metas, sequência de dias com registro 🔥.
- **Backup**: exportar e importar um arquivo `.json` (aba Metas). Os dados ficam só no aparelho.

## Estrutura

```
index.html              # casca do app e barra de abas
css/styles.css          # estilos
js/db.js                # armazenamento local (IndexedDB) e backup
js/fx.js                # confete, texto flutuante, avisos
js/ui.js                # datas, números, cálculo de macros, gaveta (bottom sheet)
js/screens/diario.js    # diário do dia, adicionar/editar registros, sequência
js/screens/alimentos.js # cadastro de alimentos
js/screens/peso.js      # peso e gráfico
js/screens/ajustes.js   # metas e backup
js/app.js               # roteamento (#/dia/AAAA-MM-DD, #/alimentos, #/peso, #/ajustes)
manifest.webmanifest, icon.svg
```

Os registros do diário guardam uma cópia do alimento, então editar ou excluir um alimento não muda o histórico.

## Próximas ideias

Tabela TACO pré-carregada, código de barras (Open Food Facts), refeições salvas/receitas, copiar refeição de outro dia, conquistas, relatórios semanais.
