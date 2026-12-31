let firebaseRulesConfig = null;
try {
  const mod = await import('@firebase/eslint-plugin-security-rules');
  firebaseRulesConfig = mod.default?.configs?.['flat/recommended'] ?? null;
} catch {
  // Optional plugin: install @firebase/eslint-plugin-security-rules to enable Firestore rules linting
  firebaseRulesConfig = null;
}

export default [
  {
    ignores: ['dist/**/*', 'node_modules/**/*', 'src/**/*', 'public/**/*'],
  },
  ...(firebaseRulesConfig ? [firebaseRulesConfig] : []),
];
