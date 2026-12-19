/**
 * Measure maintained platform code using physical comment-only lines.
 * A line containing executable code is counted as code even if it also has a comment.
 * Dependencies, tests, delivered components, model implementations and build output are excluded.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const require = createRequire(import.meta.url);
const babel = require('@babel/parser');
const vue = require('@vue/compiler-sfc');
const postcss = require('postcss');
const options = process.argv.slice(2);
const option = (name) => options.find((value) => value.startsWith(name + '='))?.slice(name.length + 1);

/** Select source maintained with the platform, including the raw JavaScript runtime. */
function isPlatformSource(path) {
  if (/^backend\/[^/]+\.py$/.test(path)) return true;
  if (path.startsWith('src/')) return /\.(js|vue|css|html)$/.test(path) || path === 'src/services/legacy-runtime.txt';
  if (path.startsWith('tools/') && !path.startsWith('tools/flight_model_package/')) return /\.(py|mjs)$/.test(path);
  return ['check_modules.py', 'index.html', 'vite.config.js', '启动故障注入平台.cmd'].includes(path);
}

/** Find Python for tokenization; --python=PATH supports nonstandard installations. */
function pythonExecutable() {
  const configured = option('--python') || process.env.PYTHON;
  if (configured) return configured;
  const candidates = process.platform === 'win32' ? ['python.exe', 'py.exe'] : ['python3', 'python'];
  const installations = join(homedir(), 'AppData', 'Local', 'Programs', 'Python');
  if (process.platform === 'win32' && existsSync(installations)) {
    for (const name of readdirSync(installations)) candidates.push(join(installations, name, 'python.exe'));
  }
  for (const candidate of candidates) {
    try {
      execFileSync(candidate, ['-c', 'import tokenize'], { stdio: 'ignore' });
      return candidate;
    } catch { /* Continue until an installed interpreter accepts the tokenizer probe. */ }
  }
  throw new Error('Python 3 is required; supply --python=PATH if it is not on PATH.');
}

const tracked = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], { cwd: root, encoding: 'utf8' }).split('\0');
// Include new, nonignored source files before their first commit as well as tracked files.
const paths = [...new Set(tracked)].filter(isPlatformSource).sort();
const pythonPaths = paths.filter((path) => path.endsWith('.py'));
// tokenize distinguishes real # comments from hashes inside strings and embedded templates.
const pythonProgram = [
  'import io, json, pathlib, sys, tokenize',
  'root, paths = json.load(sys.stdin)',
  'result = {}',
  'for path in paths:',
  '    source = (pathlib.Path(root) / path).read_text(encoding="utf-8-sig")',
  '    result[path] = [token.start[0] for token in tokenize.generate_tokens(io.StringIO(source).readline) if token.type == tokenize.COMMENT]',
  'print(json.dumps(result))'
].join('\n');
const pythonComments = JSON.parse(execFileSync(pythonExecutable(), ['-B', '-X', 'utf8', '-c', pythonProgram], {
  input: JSON.stringify([root, pythonPaths]), encoding: 'utf8', maxBuffer: 16 * 1024 * 1024
}));

/** Find JavaScript comments without treating URL literals or template contents as comments. */
function scriptRanges(source, offset = 0) {
  return babel.parse(source, { sourceType: 'unambiguous', allowReturnOutsideFunction: true }).comments
    .map((comment) => [offset + comment.start, offset + comment.end]);
}

/** Collect parser-backed comment spans for each language embedded in a Vue file. */
function commentRanges(path, source) {
  const ranges = [];
  const htmlRanges = (text, offset = 0) => {
    for (const match of text.matchAll(/<!--[\s\S]*?-->/g)) ranges.push([offset + match.index, offset + match.index + match[0].length]);
  };
  const cssRanges = (text, offset = 0) => {
    postcss.parse(text).walkComments((comment) => ranges.push([
      offset + comment.source.start.offset, offset + comment.source.end.offset
    ]));
  };
  if (/\.(js|mjs|txt)$/.test(path)) return scriptRanges(source);
  if (path.endsWith('.vue')) {
    const { descriptor, errors } = vue.parse(source, { filename: path });
    if (errors.length) throw new Error(path + ': ' + errors.join('; '));
    for (const block of [descriptor.script, descriptor.scriptSetup].filter(Boolean)) ranges.push(...scriptRanges(block.content, block.loc.start.offset));
    for (const block of descriptor.styles) cssRanges(block.content, block.loc.start.offset);
    if (descriptor.template) htmlRanges(descriptor.template.content, descriptor.template.loc.start.offset);
  } else if (path.endsWith('.css')) cssRanges(source);
  else if (path.endsWith('.html')) htmlRanges(source);
  return ranges;
}

/** Count blank, code and comment-only lines; blank lines inside blocks remain blank. */
function countFile(path) {
  const source = readFileSync(join(root, path), 'utf8');
  const lines = source.split(/\r?\n/);
  const result = { path, code: 0, comment: 0, blank: 0 };
  let codeLines;
  if (path.endsWith('.cmd')) {
    codeLines = lines.map((line) => /^\s*(?:@?rem(?:\s|$)|::)/i.test(line) ? '' : line);
  } else if (path.endsWith('.py')) {
    const commentLines = new Set(pythonComments[path]);
    codeLines = lines.map((line, index) => commentLines.has(index + 1) && line.trimStart().startsWith('#') ? '' : line);
  } else {
    const masked = source.split('');
    for (const [start, end] of commentRanges(path, source)) {
      for (let index = start; index < end; index++) if (masked[index] !== '\r' && masked[index] !== '\n') masked[index] = ' ';
    }
    codeLines = masked.join('').split(/\r?\n/);
  }
  lines.forEach((line, index) => {
    if (!line.trim()) result.blank++;
    else if (codeLines[index].trim()) result.code++;
    else result.comment++;
  });
  result.percent = 100 * result.comment / (result.code + result.comment || 1);
  return result;
}

const files = paths.map(countFile);
const total = files.reduce((sum, file) => ({
  code: sum.code + file.code, comment: sum.comment + file.comment, blank: sum.blank + file.blank
}), { code: 0, comment: 0, blank: 0 });
const percent = 100 * total.comment / (total.code + total.comment || 1);
const report = {
  metric: 'comment-only lines / (code lines + comment-only lines)',
  excludes: ['tests', 'dependencies', 'build output', 'component implementations', 'model implementations', 'data and configuration files'],
  fileCount: files.length, ...total, percent, files
};
if (option('--json')) writeFileSync(option('--json'), JSON.stringify(report, null, 2) + '\n');
console.log('Platform source: ' + paths.length + ' files; ' + total.code + ' code lines; ' + total.comment + ' comment lines; ' + percent.toFixed(2) + '% comments.');
const minimum = Number(option('--minimum') ?? 0);
if (!Number.isFinite(minimum) || minimum < 0 || minimum > 100) throw new Error('--minimum must be between 0 and 100.');
if (percent < minimum) {
  console.error('Comment coverage is below ' + minimum + '%.');
  process.exitCode = 1;
}
