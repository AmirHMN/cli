import oclif from 'eslint-config-oclif'
import prettier from 'eslint-config-prettier'

export default [
  {
    ignores: ['dist/**', 'bin/**', 'node_modules/**'],
  },
  ...oclif,
  prettier,
  {
    rules: {
      // This codebase uses snake_case for locals and helpers throughout
      // (config_json, selected_service, read_config_file). Renaming it all
      // would be a far larger change than anything lint is meant to catch.
      camelcase: 'off',

      // `const cli = this` is the established pattern in every command.
      '@typescript-eslint/no-this-alias': 'off',
      'unicorn/no-this-assignment': 'off',

      // Purely cosmetic ordering/spacing rules. They produce hundreds of
      // findings on existing code without surfacing a single real defect.
      '@stylistic/lines-between-class-members': 'off',
      '@stylistic/padding-line-between-statements': 'off',
      'perfectionist/sort-classes': 'off',
      'perfectionist/sort-imports': 'off',
      'perfectionist/sort-interfaces': 'off',
      'perfectionist/sort-named-imports': 'off',
      'perfectionist/sort-object-types': 'off',
      'perfectionist/sort-objects': 'off',
      'unicorn/switch-case-braces': 'off',

      // Style preferences that do not indicate defects here.
      complexity: 'off',
      'max-params': 'off',
      'unicorn/import-style': 'off',
      'unicorn/no-array-callback-reference': 'off',
      'unicorn/no-array-for-each': 'off',
      'unicorn/no-array-reduce': 'off',
      'unicorn/prefer-logical-operator-over-ternary': 'off',
    },
  },
]
