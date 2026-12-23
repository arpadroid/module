import TestComponent from './components/testComponent/testComponent.js';

export * from './components/testComponent/testComponent.js';
export const testFunction = () => {
    console.log('TestComponent', TestComponent);
    return 'Hello from test project';
};
