/**
 * format.js — code formatting.
 *
 * Prettier is loaded from a CDN when available. If it is not (offline, blocked
 * CDN), a small brace-aware re-indenter keeps the command useful instead of
 * failing outright.
 */
import { extensionOf } from '../utils/helpers.js';

const PARSERS = { js: 'babel', mjs: 'babel', json: 'json', css: 'css', html: 'html' };

export const prettierAvailable = () => Boolean(window.prettier && window.prettierPlugins);

/**
 * @returns {Promise<{code: string, engine: 'prettier'|'basic'}>}
 */
export async function formatSource(source, fileName, { tabWidth = 2 } = {}) {
  const parser = PARSERS[extensionOf(fileName)];

  if (parser && prettierAvailable() && parser !== 'html') {
    const formatted = await window.prettier.format(source, {
      parser,
      plugins: window.prettierPlugins,
      tabWidth,
      singleQuote: true,
      semi: true,
      printWidth: 100,
    });
    return { code: formatted, engine: 'prettier' };
  }

  return { code: basicIndent(source, tabWidth), engine: 'basic' };
}

/**
 * Re-indents by bracket depth. Characters inside strings, comments and
 * template literals are skipped so they can't shift the depth.
 */
export function basicIndent(source, tabWidth = 2) {
  const unit = ' '.repeat(tabWidth);
  let depth = 0;
  let inBlockComment = false;

  return source
    .split('\n')
    .map((rawLine) => {
      const line = rawLine.trim();
      if (!line) return '';

      if (inBlockComment) {
        const closes = line.includes('*/');
        const output = ' '.repeat(depth * tabWidth) + (closes ? line : ` ${line}`);
        if (closes) inBlockComment = false;
        return output;
      }

      const { opens, closes, startsBlockComment } = scan(line);
      const indent = Math.max(0, depth - (closes > opens ? closes - opens : line.match(/^[)\]}]/) ? 1 : 0));
      const output = unit.repeat(indent) + line;

      depth = Math.max(0, depth + opens - closes);
      if (startsBlockComment) inBlockComment = true;
      return output;
    })
    .join('\n');
}

function scan(line) {
  let opens = 0;
  let closes = 0;
  let quote = null;
  let startsBlockComment = false;

  for (let index = 0; index < line.length; index += 1) {
    const char = line[index];
    const next = line[index + 1];

    if (quote) {
      if (char === '\\') index += 1;
      else if (char === quote) quote = null;
      continue;
    }
    if (char === '"' || char === "'" || char === '`') { quote = char; continue; }
    if (char === '/' && next === '/') break;
    if (char === '/' && next === '*') { startsBlockComment = !line.includes('*/', index + 2); break; }

    if ('{[('.includes(char)) opens += 1;
    if ('}])'.includes(char)) closes += 1;
  }

  return { opens, closes, startsBlockComment };
}
