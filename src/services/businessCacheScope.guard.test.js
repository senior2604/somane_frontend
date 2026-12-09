import fs from 'fs';
import path from 'path';
import { BUSINESS_CACHE_MAP_EXCEPTIONS, PERSISTENT_STORAGE_EXCEPTIONS } from './businessCacheScope';

const sourceRoot = path.resolve(__dirname, '..');

const collectSourceFiles = (directory) => fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
  const entryPath = path.join(directory, entry.name);
  if (entry.isDirectory()) return collectSourceFiles(entryPath);
  return /\.(js|jsx)$/.test(entry.name) ? [entryPath] : [];
});

describe('business cache isolation guard', () => {
  const sourceFiles = collectSourceFiles(sourceRoot);
  const sources = sourceFiles.map((file) => ({
    file: path.relative(sourceRoot, file).replace(/\\/g, '/'),
    text: fs.readFileSync(file, 'utf8'),
  }));

  it('requires a registered clearer for every module-level business cache Map', () => {
    const unregistered = [];
    const exceptions = new Map(BUSINESS_CACHE_MAP_EXCEPTIONS.map((item) => [`${item.file}:${item.variable}`, item]));
    sources.forEach(({ file, text }) => {
      const declarations = [...text.matchAll(/^const\s+([\w$]+)\s*=\s*new Map\(\);/gm)];
      declarations.forEach(([, name]) => {
        const hasClearer = text.includes('registerBusinessCacheClearer')
          && new RegExp(`${name}\\.clear\\s*\\(`).test(text);
        const exception = exceptions.get(`${file}:${name}`);
        if (!hasClearer && !exception?.reason?.trim()) unregistered.push(`${file}: ${name}`);
      });
    });
    expect(unregistered).toEqual([]);
    exceptions.forEach((entry) => expect(entry.reason.trim()).not.toBe(''));
  });

  it('does not access legacy unscoped navigation or framework-selection storage directly', () => {
    const violations = [];
    const rawStorageArgument = /(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem)\(\s*(?:['"](?:somane:compta:memory|somane:navigation)|(?:NAVIGATION|HISTORY|CURRENT_PAGE|PREVIOUS_PAGE)_?(?:CURRENT_PAGE|PREVIOUS_PAGE|HISTORY)?_?KEY|FRAMEWORK_SESSION_KEY|['"][^'"]*_selected_framework['"])/;
    sources.forEach(({ file, text }) => {
      if (/\.test\.(js|jsx)$/.test(file)) return;
      text.split(/\r?\n/).forEach((line, index) => {
        if (/^\s*\/\//.test(line)) return;
        if (rawStorageArgument.test(line)) violations.push(`${file}:${index + 1}`);
      });
    });
    expect(violations).toEqual([]);
  });

  it('requires a central scope helper or a reasoned exception for every persistent-storage module', () => {
    const exceptions = new Map(PERSISTENT_STORAGE_EXCEPTIONS.map((item) => [item.file, item]));
    const centralFiles = new Set([
      'services/businessCacheScope.js',
      'utils/navigationMemory.js',
      'services/session.js',
    ]);
    const violations = sources.flatMap(({ file, text }) => {
      const executableText = text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      if (/\.test\.(js|jsx)$/.test(file) || !/(?:localStorage|sessionStorage)\.(?:getItem|setItem|removeItem|clear)\s*\(/.test(executableText)) return [];
      if (centralFiles.has(file) || exceptions.has(file)) return [];
      if (/businessCacheKey|businessContextStorageKey|readFrameworkSelection|writeFrameworkSelection/.test(text)) return [];
      return [file];
    });
    expect(violations).toEqual([]);
    exceptions.forEach((entry) => {
      expect(entry.reason.trim()).not.toBe('');
      expect(entry.key || entry.keyPrefix).toBeTruthy();
    });
  });

  it('keeps every direct persistent-storage exception explicit and reasoned', () => {
    expect(PERSISTENT_STORAGE_EXCEPTIONS.length).toBeGreaterThan(0);
    PERSISTENT_STORAGE_EXCEPTIONS.forEach((exception) => {
      expect(exception.key || exception.keyPrefix).toBeTruthy();
      expect(exception.reason.trim()).not.toBe('');
    });
  });
});
