const fs = require('fs');
const path = require('path');
const { Linter } = require('eslint');

const root = path.resolve(__dirname, '..');
const config = require('./business-data-boundary.json');
const rule = require('./eslint-rules/no-business-network.cjs');
const migrated = new Set(config.migratedFiles);
const transports = new Set(config.transportExceptions.map((item) => item.file));
const exceptions = new Map(config.exceptions.map((item) => [item.file, item]));
const linter = new Linter();
linter.defineRule('no-business-network', rule);

function collect(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) return collect(absolute);
    return /\.(js|jsx|ts|tsx)$/.test(entry.name) ? [absolute] : [];
  });
}

const files = [...collect(path.join(root, 'src/features')), ...collect(path.join(root, 'src/pages')), ...collect(path.join(root, 'src/components'))]
  .filter((file) => !transports.has(path.relative(root, file).replace(/\\/g, '/')));
const findings = [];

for (const file of files) {
  const relative = path.relative(root, file).replace(/\\/g, '/');
  const severity = migrated.has(relative) ? 'error' : 'warn';
  const allowMethods = exceptions.get(relative)?.allowMethods || [];
  const messages = linter.verify(fs.readFileSync(file, 'utf8'), {
    parserOptions: { ecmaVersion: 2022, sourceType: 'module', ecmaFeatures: { jsx: true } },
    rules: { 'no-business-network': [severity, { allowMethods }] },
  }, { filename: file });
  findings.push(...messages.map((message) => ({ file: relative, severity, line: message.line, message: message.message })));
}

const errors = findings.filter((item) => item.severity === 'error');
const warnings = findings.filter((item) => item.severity === 'warn');
const warningFiles = new Set(warnings.map((item) => item.file));
console.log(`Business data boundary: ${files.length} files scanned; ${migrated.size} migrated; ${warningFiles.size} warning file(s), ${warnings.length} callsite(s); ${errors.length} error(s).`);
warnings.slice(0, 20).forEach((item) => console.log(`WARN ${item.file}:${item.line} ${item.message}`));
if (warnings.length > 20) console.log(`... ${warnings.length - 20} warning(s) omitted`);
errors.forEach((item) => console.error(`ERROR ${item.file}:${item.line} ${item.message}`));
if (errors.length) process.exitCode = 1;
