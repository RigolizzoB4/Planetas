# Suíte de ponta a ponta

Precisa do Playwright com Chromium fora do projeto (achado pelo `NODE_PATH`) e do Python 3 para servir o build.

```sh
cd frontend
CI=true npm run build
NODE_PATH="$(npm root -g)" node e2e/suite.mjs            # tudo, cerca de 9 minutos sem GPU
NODE_PATH="$(npm root -g)" node e2e/suite.mjs busca esteira   # só alguns blocos
```

Blocos: `abertura jornada viagem licoes lista esteira busca botoes links teclado celular telas quadros legendas preparo notebook reduzido semmemoria filme moldura semwebgl`.
Se nada responder em `http://localhost:4191/`, a suíte serve o `build/` sozinha. Sai com código 1 se algo falhar.

- `URL_DO_SITE`: outro endereço local. `FOTOS`: pasta das capturas (padrão `e2e/capturas`, fora do git). `DETALHE=1`: lista também o que passou.
- `CHROME=1`: usa o Chrome instalado e a placa de vídeo da máquina, no lugar do Chromium de teste.
- O relógio da página é congelado e anda por passos: por isso 2 minutos de viagem cabem em segundos, e o resultado não depende da velocidade da máquina.
- Só pedidos locais passam: a página não busca nada em outro endereço.
- `nota` é observação, não reprova.
