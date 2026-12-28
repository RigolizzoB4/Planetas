// craco.config.js
// Pasta frontend/plugins/ foi removida (era plugin interno do Emergent, não faz parte do projeto)
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
require("dotenv").config();

// A versão de cada arquivo pesado, tirada do conteúdo dele: entra no endereço (src/lib/arquivo.js), e o navegador o guarda por um ano
const PUBLICA = path.join(__dirname, 'public');
const versoes = () => Object.fromEntries(['models', 'textures', 'viagem'].flatMap((pasta) => fs.readdirSync(path.join(PUBLICA, pasta), { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile())
  .map((f) => {
    const inteiro = path.join(f.parentPath || f.path, f.name);
    return [`/${path.relative(PUBLICA, inteiro).split(path.sep).join('/')}`, crypto.createHash('sha1').update(fs.readFileSync(inteiro)).digest('hex').slice(0, 8)];
  })));

const webpackConfig = {
  eslint: {
    configure: {
      extends: ["plugin:react-hooks/recommended"],
      rules: {
        "react-hooks/rules-of-hooks": "error",
        "react-hooks/exhaustive-deps": "warn",
      },
    },
  },
  webpack: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
    configure: (webpackConfig) => {
      webpackConfig.watchOptions = {
        ...webpackConfig.watchOptions,
        ignored: [
          '**/node_modules/**',
          '**/.git/**',
          '**/build/**',
          '**/dist/**',
          '**/coverage/**',
          '**/public/**',
        ],
      };
      // Sem valor, cada uma destas faria o build embutir no site todas as REACT_APP_* da Vercel (autor, mensagem do commit).
      const ambiente = webpackConfig.plugins.find((p) => p.constructor.name === 'DefinePlugin').definitions['process.env'];
      ['REACT_APP_BACKEND_URL', 'REACT_APP_AJUSTE'].forEach((nome) => { ambiente[nome] ??= '""'; });
      // Os arquivos que index.html já pede têm de sair com o mesmo endereço que o código usa: senão, seriam baixados duas vezes
      const lista = versoes(), naPagina = webpackConfig.plugins.find((p) => p.constructor.name === 'InterpolateHtmlPlugin');
      ambiente.VERSOES = JSON.stringify(lista);
      Object.entries(lista).forEach(([arquivo, v]) => { naPagina.replacements[arquivo] = `${process.env.PUBLIC_URL || ''}${arquivo}?v=${v}`; });
      return webpackConfig;
    },
  },
  jest: {
    configure: {
      // mesmo alias '@' do webpack, para os testes importarem os componentes
      moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
    },
  },
};

module.exports = webpackConfig;
