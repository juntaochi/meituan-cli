// @ts-check
'use strict';

const { defineConfig } = require('eslint');

module.exports = {
  root: true,
  parser: '@typescript-eslint/parser',
  plugins: ['@typescript-eslint'],
  extends: [
    'eslint:recommended',
    'plugin:@typescript-eslint/recommended',
  ],
  rules: {
    'no-console': 'error',
    '@typescript-eslint/no-unused-vars': 'error',
  },
  env: {
    node: true,
    es2022: true,
  },
};
