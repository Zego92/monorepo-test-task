/**
 * Monorepo boundaries for nestjs-technical-task.
 * See `.cursor/rules/monorepo-boundaries.mdc` for the human-readable matrix.
 *
 * Conventions used below:
 *   - Sources live in `libs/<pkg>/src/**` and `libs/infrastructure/<pkg>/src/**`.
 *   - Apps live in `apps/<app>/src/**` (plus Next.js folders under `apps/web`).
 *   - Tests (`**\/*.spec.ts`, `**\/*.test.ts`, `**\/__tests__/**`) are excluded.
 */

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment:
        'Circular dependencies are not allowed; refactor via ports or extraction.',
      from: {},
      to: {
        circular: true,
      },
    },

    {
      name: 'no-domain-depends-on-framework',
      severity: 'error',
      comment:
        '`libs/domain` must be free of framework and adapter imports. ' +
        '`libs/contracts` is intentionally excluded: it is a framework-free ' +
        'shared kernel of Zod schemas and DTO types; the reverse dependency ' +
        '(contracts → domain) is blocked by `no-contracts-depends-on-internal`.',
      from: { path: '^libs/domain/src' },
      to: {
        path: [
          '^node_modules/@nestjs(/|$)',
          '^node_modules/kafkajs',
          '^node_modules/mongoose',
          '^node_modules/@nestjs/mongoose',
          '^node_modules/ioredis',
          '^node_modules/rxjs',
          '^libs/application/src',
          '^libs/limits/src',
          '^libs/infrastructure/(kafka|mongo|redis)/src',
          '^apps/',
        ],
      },
    },

    {
      name: 'no-contracts-depends-on-internal',
      severity: 'error',
      comment:
        '`libs/contracts` holds Zod schemas; it must not import any other @nt/* package or infra driver.',
      from: { path: '^libs/contracts/src' },
      to: {
        path: [
          '^node_modules/@nestjs(/|$)',
          '^node_modules/kafkajs',
          '^node_modules/mongoose',
          '^node_modules/@nestjs/mongoose',
          '^node_modules/ioredis',
          '^libs/application/src',
          '^libs/domain/src',
          '^libs/limits/src',
          '^libs/infrastructure/(kafka|mongo|redis)/src',
          '^apps/',
        ],
      },
    },

    {
      name: 'no-application-depends-on-infra',
      severity: 'error',
      comment:
        '`libs/application` contains ports and use cases; it must not import concrete adapters or drivers.',
      from: { path: '^libs/application/src' },
      to: {
        path: [
          '^node_modules/kafkajs',
          '^node_modules/mongoose',
          '^node_modules/@nestjs/mongoose',
          '^node_modules/ioredis',
          '^libs/limits/src',
          '^libs/infrastructure/(kafka|mongo|redis)/src',
          '^apps/',
        ],
      },
    },

    {
      name: 'no-limits-depends-on-infra',
      severity: 'error',
      comment:
        '`libs/limits` rules must depend on ports only, not on Kafka/Mongo/Redis drivers or infra adapters.',
      from: { path: '^libs/limits/src' },
      to: {
        path: [
          '^node_modules/kafkajs',
          '^node_modules/mongoose',
          '^node_modules/@nestjs/mongoose',
          '^node_modules/ioredis',
          '^libs/infrastructure/(kafka|mongo|redis)/src',
          '^apps/',
        ],
      },
    },

    {
      name: 'no-infra-kafka-cross-depends',
      severity: 'error',
      comment:
        '`libs/infrastructure/kafka` must not import from mongo or redis adapters.',
      from: { path: '^libs/infrastructure/kafka/src' },
      to: { path: '^libs/infrastructure/(mongo|redis)/src' },
    },

    {
      name: 'no-infra-mongo-cross-depends',
      severity: 'error',
      comment:
        '`libs/infrastructure/mongo` must not import from kafka or redis adapters.',
      from: { path: '^libs/infrastructure/mongo/src' },
      to: { path: '^libs/infrastructure/(kafka|redis)/src' },
    },

    {
      name: 'no-infra-redis-cross-depends',
      severity: 'error',
      comment:
        '`libs/infrastructure/redis` must not import from kafka or mongo adapters.',
      from: { path: '^libs/infrastructure/redis/src' },
      to: { path: '^libs/infrastructure/(kafka|mongo)/src' },
    },

    {
      name: 'no-api-imports-consumer-or-web',
      severity: 'error',
      comment: '`apps/api` must not import from `apps/consumer` or `apps/web`.',
      from: { path: '^apps/api/' },
      to: { path: '^apps/(consumer|web)/' },
    },

    {
      name: 'no-consumer-imports-api-or-web',
      severity: 'error',
      comment: '`apps/consumer` must not import from `apps/api` or `apps/web`.',
      from: { path: '^apps/consumer/' },
      to: { path: '^apps/(api|web)/' },
    },

    {
      name: 'no-web-imports-api-or-consumer',
      severity: 'error',
      comment: '`apps/web` must not import from `apps/api` or `apps/consumer`.',
      from: { path: '^apps/web/' },
      to: { path: '^apps/(api|consumer)/' },
    },

    {
      name: 'no-web-depends-on-backend',
      severity: 'error',
      comment:
        '`apps/web` is a Next.js client; it must not import Nest apps, infra adapters, or Node-only drivers.',
      from: { path: '^apps/web/' },
      to: {
        path: [
          '^libs/application/src',
          '^libs/domain/src',
          '^libs/limits/src',
          '^libs/infrastructure/(kafka|mongo|redis)/src',
          '^apps/(api|consumer)/',
          '^node_modules/kafkajs',
          '^node_modules/mongoose',
          '^node_modules/@nestjs/mongoose',
          '^node_modules/ioredis',
        ],
      },
    },

    {
      name: 'no-orphan-sources',
      severity: 'warn',
      comment:
        'Source file is not reachable from any entry point — dead code.',
      from: {
        orphan: true,
        pathNot: [
          '(^|/)\\.[^/]+\\.(js|cjs|mjs|ts|json)$',
          '\\.d\\.ts$',
          '(^|/)tsconfig\\.[^/]+\\.json$',
          '(^|/)(babel|webpack|next|postcss|tailwind|jest|vitest|tsup)\\.config\\.[cm]?[jt]s$',
          // qualified jest/vitest configs (e.g. `jest.integration.config.cjs`)
          '(^|/)(jest|vitest)\\.integration\\.config\\.[cm]?[jt]s$',
          '(^|/)(jest|vitest)\\.unit\\.config\\.[cm]?[jt]s$',
          '(^|/)eslint\\.config\\.mjs$',
          '(^|/)\\.dependency-cruiser\\.cjs$',
          // vitest `setupFiles` are listed in vitest.config.ts but
          // dep-cruiser does not follow config-field string references
          '^apps/web/test/setup\\.ts$',
          // Next.js App Router providers are reached from `app/layout.tsx`
          // via the `@/*` tsconfig path alias, which only exists in
          // `apps/web/tsconfig.json`. Our `options.tsConfig` points at
          // `tsconfig.base.json` (shared across all packages) and does not
          // carry this alias, so dep-cruiser cannot resolve the import.
          '^apps/web/src/components/providers/query-provider\\.tsx$',
        ],
      },
      to: {},
    },
  ],

  options: {
    doNotFollow: {
      path: 'node_modules',
    },
    exclude: {
      path: [
        '(^|/)test_task(/|$)',
        '(^|/)__tests__(/|$)',
        '\\.spec\\.(ts|tsx|js|jsx)$',
        '\\.test\\.(ts|tsx|js|jsx)$',
        '(^|/)(dist|\\.turbo|\\.next|coverage|build)(/|$)',
      ],
    },
    includeOnly: {
      path: '^(apps|libs)/',
    },
    tsConfig: {
      fileName: 'tsconfig.base.json',
    },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
      mainFields: ['main', 'types'],
    },
    moduleSystems: ['cjs', 'es6'],
    tsPreCompilationDeps: true,
    reporterOptions: {
      text: {
        highlightFocused: true,
      },
      dot: {
        collapsePattern: '^(apps|libs)/[^/]+',
      },
      archi: {
        collapsePattern: '^(apps|libs)/[^/]+',
      },
    },
  },
};
