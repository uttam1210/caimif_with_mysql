import type { Config } from 'jest';
import nextJest from 'next/jest.js';

const createJestConfig = nextJest({
  // Provide the path to your Next.js app to load next.config.js and .env files
  dir: './',
});

// Add any custom config to be passed to Jest
const config: Config = {
  coverageProvider: 'v8',
  testEnvironment: 'jsdom',
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  testMatch: ['<rootDir>/tests/**/*.test.ts', '<rootDir>/tests/**/*.test.tsx'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
};

// Ensure next/jest also transforms pure-ESM packages such as jose
const jestConfig = createJestConfig(config);

export default async function resolvedJestConfig() {
  const resolvedConfig = await jestConfig();
  resolvedConfig.transformIgnorePatterns = [
    '/node_modules/(?!(jose)/)',
    '^.+\\.module\\.(css|sass|scss)$',
  ];
  return resolvedConfig;
}