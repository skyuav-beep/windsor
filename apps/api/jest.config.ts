import type { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testEnvironment: 'node',
  testRegex: '.*\\.spec\\.ts$',
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest'
  },
  globals: {
    'ts-jest': {
      tsconfig: './tsconfig.spec.json'
    }
  },
  coverageDirectory: '../coverage-api',
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
    '^@windsor/core$': '<rootDir>/../../packages/core/src/index.ts',
    '^@windsor/core/(.*)$': '<rootDir>/../../packages/core/src/$1'
  }
};

export default config;
