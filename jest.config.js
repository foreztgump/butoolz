// jest.config.js
export default {
    preset: 'ts-jest',
    testEnvironment: 'node',
    // dancing-links ships ES modules only: point Jest at its entry and compile it like our own code.
    moduleNameMapper: { '^dancing-links$': '<rootDir>/node_modules/dancing-links/built/lib/index.js' },
    transformIgnorePatterns: ['/node_modules/(?!dancing-links/)'],
    transform: {
        '^.+\\.[tj]sx?$': ['ts-jest', {
            tsconfig: 'tsconfig.test.json',
        }],
    },
};
