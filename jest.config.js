// jest.config.js
module.exports = {
  testEnvironment: 'node',
  transform: {
    // Asegura que App.js y App.test.js (con import/export) se transpilen con Babel
    '^.+\\.[jt]sx?$': 'babel-jest',
  },
  moduleNameMapper: {
    'react-native': '<rootDir>/__mocks__/react-native.js',
  },
  transformIgnorePatterns: ['node_modules'],
};
