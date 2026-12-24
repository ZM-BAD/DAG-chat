#!/usr/bin/env node

/**
 * JSX i18n Checker
 *
 * Fails if a JSX attribute contains a hardcoded string literal with Chinese
 * characters (e.g. `title="中文"`). Text intended for users must go through
 * i18n (`t()`), not a literal attribute value.
 *
 * Uses the Oxc parser so the project does not need the classic TypeScript API.
 *
 * Usage:
 *   node scripts/check-jsx-i18n.mjs
 */

import { parseSync } from 'oxc-parser';
import { readdirSync, readFileSync } from 'fs';
import { join, dirname, relative } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const srcDir = join(__dirname, '..', 'src');
const CJK_RE = /[\u4e00-\u9fff]/;

function collectSourceFiles(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectSourceFiles(fullPath));
    } else if (/\.(ts|tsx)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files.sort();
}

function getAttributeName(name) {
  if (name.type === 'JSXIdentifier') return name.name;
  if (name.type === 'JSXNamespacedName') {
    return `${name.namespace.name}:${name.name.name}`;
  }
  return '<unknown>';
}

function offsetToLineColumn(source, offset) {
  let line = 1;
  let lineStart = 0;
  for (let i = 0; i < offset; i++) {
    if (source.charCodeAt(i) === 10) {
      line++;
      lineStart = i + 1;
    }
  }
  return { line, column: offset - lineStart + 1 };
}

function walk(node, visit) {
  if (node == null || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const child of node) walk(child, visit);
    return;
  }
  if (typeof node.type === 'string') visit(node);
  for (const [key, value] of Object.entries(node)) {
    if (key === 'start' || key === 'end' || key === 'type') continue;
    if (value && typeof value === 'object') walk(value, visit);
  }
}

const violations = [];
let parseErrorCount = 0;

for (const filePath of collectSourceFiles(srcDir)) {
  const source = readFileSync(filePath, 'utf8');
  const parsed = parseSync(filePath, source);
  if (parsed.errors.length > 0) {
    parseErrorCount += parsed.errors.length;
    for (const error of parsed.errors) {
      console.error(
        `${relative(process.cwd(), filePath)}: parse error: ${error.message}`,
      );
    }
    continue;
  }

  walk(parsed.program, (node) => {
    if (node.type !== 'JSXAttribute') return;
    const value = node.value;
    if (value?.type !== 'Literal' || typeof value.value !== 'string') return;
    if (!CJK_RE.test(value.value)) return;

    const { line, column } = offsetToLineColumn(source, node.start);
    violations.push({
      file: relative(process.cwd(), filePath),
      line,
      column,
      attribute: getAttributeName(node.name),
      value: value.value,
    });
  });
}

if (violations.length > 0) {
  console.error('Hardcoded Chinese found in JSX attributes:');
  for (const v of violations) {
    console.error(
      `  ${v.file}:${v.line}:${v.column}  ${v.attribute}="${v.value}"`,
    );
  }
  console.error(
    '\nJSX attribute values must not contain hardcoded Chinese text. Use i18n (t() function) instead.',
  );
}

if (parseErrorCount > 0) {
  console.error(
    `JSX i18n check failed: ${parseErrorCount} file parse error(s).`,
  );
}

if (violations.length > 0 || parseErrorCount > 0) {
  process.exit(1);
}

console.log('JSX i18n check passed.');
