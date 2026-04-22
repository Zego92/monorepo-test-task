import { defineConfig } from 'tsup';
import swc from 'unplugin-swc';

export default defineConfig({
  entry: ['src/main.ts'],
  outDir: 'dist',
  format: ['esm'],
  target: 'node22',
  platform: 'node',
  sourcemap: true,
  clean: true,
  splitting: false,
  dts: false,
  skipNodeModulesBundle: true,
  noExternal: [
    '@nt/application',
    '@nt/contracts',
    '@nt/domain',
    '@nt/infra-kafka',
    '@nt/infra-mongo',
    '@nt/infra-redis',
    '@nt/limits',
  ],
  esbuildPlugins: [
    swc.esbuild({
      tsconfigFile: false,
      jsc: {
        parser: { syntax: 'typescript', decorators: true },
        transform: { legacyDecorator: true, decoratorMetadata: true },
        target: 'es2022',
        keepClassNames: true,
      },
      sourceMaps: true,
    }),
  ],
});
