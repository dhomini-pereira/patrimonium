# Patrimonium Mobile

Aplicativo React Native + Expo do Patrimonium.

## Tecnologias

- React Native 0.81
- Expo SDK 54
- TypeScript strict
- React Navigation
- Zustand
- Expo SecureStore
- Socket.io Client

## Desenvolvimento

```bash
npm install
npm start
```

O app usa `https://patrimonium-api.vercel.app` por padrão; as rotas da API são acessadas sob `/api/v1`. Configure `EXPO_PUBLIC_API_URL` no ambiente para apontar para uma API local, por exemplo ao testar em um aparelho físico:

```powershell
$env:EXPO_PUBLIC_API_URL = "http://192.168.1.10:3333"
npm start
```

Inicie a API e aplique as migrações antes do primeiro uso (`npm run db:migrate` na pasta `patrimonium-api`). O cadastro cria um espaço pessoal e inicia a sessão; a afiliação a um Núcleo Familiar é opcional e feita depois do login, por um convite de uso único válido por 24 horas.

O app inclui login, cadastro, afiliação familiar, cotações e módulos de metas, patrimônio e assinaturas alinhados ao Stitch. O painel carrega saldo atual e histórico mensal, fluxo de receitas e despesas, lançamentos recentes, compromissos planejados, assinaturas, lembretes, metas, patrimônio e indicadores de saúde financeira quando disponíveis. Também exibe cotações atuais de Bitcoin, MXRF11 e dólar em reais. A previsão até o fim do mês considera somente lançamentos planejados cadastrados; previsões de assinaturas não são lançamentos e não alteram o saldo.

A aba Lançamentos consulta um mês por vez e combina lançamentos, parcelas de cartão e ocorrências previstas das assinaturas ativas. As parcelas aparecem individualmente (por exemplo, 3/10) no mês correspondente. Ocorrências previstas de assinatura são calculadas para exibição, sem gravar novos lançamentos. A navegação também permite trocar de aba arrastando horizontalmente.

No cadastro de patrimônio, categorias comuns de bens já estão disponíveis para seleção. Se o bem estiver sendo pago em parcelas, informe valor, quantidade e vencimento inicial para incluir as prestações como despesas planejadas nos lançamentos dos meses correspondentes. Campos de data usam um calendário no tema do aplicativo; os modais podem ser fechados tocando fora do conteúdo.

## Estrutura

- `src/navigation`: autenticação e navegação principal
- `src/screens`: Dashboard, transações e módulos
- `src/components`: componentes reutilizáveis
- `src/services`: integração com a API
- `src/store`: sessão e tema
- `src/theme`: tokens visuais do Patrimonium

## Navegação

- Início
- Lançamentos
- Adicionar
- Cartões
- Mais

O reset solicitado recriou o banco local e apagou os usuários anteriores; crie uma conta novamente para validar o aplicativo.
