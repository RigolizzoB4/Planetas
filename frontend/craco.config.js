// craco.config.js
// Pasta frontend/plugins/ foi removida (era plugin interno do Emergent, não faz parte do projeto)
const path = require("path");
require("dotenv").config();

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
