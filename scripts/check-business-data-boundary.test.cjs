const assert = require('assert');
const { Linter } = require('eslint');
const rule = require('./eslint-rules/no-business-network.cjs');

const linter = new Linter();
linter.defineRule('no-business-network', rule);
const verify = (code, severity) => linter.verify(code, {
  parserOptions: { ecmaVersion: 2022, sourceType: 'module', ecmaFeatures: { jsx: true } },
  rules: { 'no-business-network': [severity] },
});

const migratedViolation = verify('axiosInstance.get("/api/rows");', 'error');
assert.strictEqual(migratedViolation.length, 1, 'a migrated page request must fail');
assert.strictEqual(migratedViolation[0].severity, 2);

const legacyViolation = verify('fetch("/api/rows");', 'warn');
assert.strictEqual(legacyViolation.length, 1, 'an unmigrated page request must warn');
assert.strictEqual(legacyViolation[0].severity, 1);

assert.strictEqual(verify('const rows = useQuery(options);', 'error').length, 0);
console.log('Negative proof passed: direct request fails in error mode and warns in migration mode.');
