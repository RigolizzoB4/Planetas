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
