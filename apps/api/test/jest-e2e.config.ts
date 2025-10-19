import type { Config } from 'jest';
import baseConfig from '../jest.config';

const config: Config = {
  ...baseConfig,
  rootDir: '../',
  testRegex: '.*\\.e2e-spec\\.ts$',
  coverageDirectory: '../../coverage-api-e2e',
  moduleNameMapper: {
    ...(baseConfig.moduleNameMapper ?? {}),
    '^@prisma/client$': '<rootDir>/test/utils/prisma-client.ts'
  }
};

export default config;
