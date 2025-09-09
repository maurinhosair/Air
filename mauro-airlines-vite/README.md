
# Mauro Airlines — Deploy super simples (estático)

## Como rodar localmente
1. Instale o Node 18+.
2. Dentro da pasta do projeto:
   ```bash
   npm install
   npm run dev
   ```
   Abra http://localhost:5173

## Como publicar (Vercel)
1. Crie um repositório no GitHub e suba estes arquivos.
2. Acesse vercel.com → "Add New Project" → Import seu repositório.
3. Framework: "Vite". Build: `npm run build`. Output: `dist` (padrão).
4. Deploy. Pronto: link público disponível.

> Este projeto é **estático** (sem backend). Para usar APIs reais (Kiwi/Amadeus etc.),
> crie rotas serverless `/api` em um projeto Next.js ou adicione um pequeno backend separado.
> Aqui você já tem UI completa, mapas, gráficos e filtros — ideal para mostrar à família e amigos.
