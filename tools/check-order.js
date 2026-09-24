// Load-order check: finds code that runs while a script loads and uses a name declared in a LATER script.
// Usage: node tools/check-order.js   (needs the acorn parser: from node_modules, or any copy passed as ACORN=path)
// Local variables inside top-level (function () { ... })() blocks can show up as false alarms.
const fs = require('fs'), path = require('path');
const acorn = require(process.env.ACORN || 'acorn');
const dir = path.join(__dirname, '..') + '/';
const html = fs.readFileSync(dir + 'index.html', 'utf8');
const files = [...html.matchAll(/<script src="(js\/[^"]+)"/g)].map(m => m[1]);
const ARRAY_EAGER = new Set(['forEach', 'map', 'filter', 'reduce', 'some', 'every', 'find', 'findIndex', 'sort', 'flatMap']);
const isFn = n => n && /^(FunctionDeclaration|FunctionExpression|ArrowFunctionExpression)$/.test(n.type);

const declFile = {}, fnBody = {}, asts = [];
files.forEach((f, i) => {
  const ast = acorn.parse(fs.readFileSync(dir + f, 'utf8'), { ecmaVersion: 2022, sourceType: 'script', locations: true });
  asts.push(ast);
  for (const st of ast.body) {
    if (st.type === 'FunctionDeclaration') { declFile[st.id.name] = i; fnBody[st.id.name] = st; }
    if (st.type === 'VariableDeclaration') for (const d of st.declarations) {
      const ids = []; collectPattern(d.id, ids); ids.forEach(n => { declFile[n] = i; if (isFn(d.init)) fnBody[n] = d.init; });
    }
    if (st.type === 'ClassDeclaration') declFile[st.id.name] = i;
  }
});
function collectPattern(p, out) {
  if (!p) return;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') p.properties.forEach(q => collectPattern(q.value || q.argument, out));
  else if (p.type === 'ArrayPattern') p.elements.forEach(e => collectPattern(e, out));
  else if (p.type === 'RestElement') collectPattern(p.argument, out);
  else if (p.type === 'AssignmentPattern') collectPattern(p.left, out);
}
// identifiers used by code that runs now; closures only count when run at once (IIFE, array callbacks, eager calls)
function eagerRefs(node, out, parent) {
  if (!node || typeof node.type !== 'string') return;
  if (isFn(node) && parent !== 'run') return;             // deferred closure
  if (node.type === 'Identifier') { out.push(node); return; }
  if (node.type === 'MemberExpression') { eagerRefs(node.object, out); if (node.computed) eagerRefs(node.property, out); return; }
  if (node.type === 'Property' || node.type === 'MethodDefinition') { if (node.computed) eagerRefs(node.key, out); eagerRefs(node.value, out, node.kind === 'init' && !node.method ? undefined : 'skip'); return; }
  if (node.type === 'CallExpression' || node.type === 'NewExpression') {
    if (isFn(node.callee)) eagerRefs(node.callee.body, out, 'run');
    else if (node.callee.type === 'Identifier') out.push(Object.assign({}, node.callee, { called: true }));
    else eagerRefs(node.callee, out);
    const arrEager = node.callee.type === 'MemberExpression' && !node.callee.computed && ARRAY_EAGER.has(node.callee.property.name);
    const calleeName = node.callee.type === 'Identifier' ? node.callee.name : null;
    for (const a of node.arguments) {
      if (isFn(a) && (arrEager || (calleeName && fnBody[calleeName]))) { eagerRefs(a.body, out, 'run'); a.params.forEach(p => eagerRefs(p, out)); }
      else eagerRefs(a, out);
    }
    return;
  }
  for (const k in node) {
    if (k === 'loc' || k === 'start' || k === 'end') continue;
    const v = node[k];
    if (Array.isArray(v)) v.forEach(c => eagerRefs(c, out)); else if (v && typeof v.type === 'string') eagerRefs(v, out);
  }
}
function localsOf(fn) {
  const names = new Set();
  fn.params && fn.params.forEach(p => { const o = []; collectPattern(p, o); o.forEach(n => names.add(n)); });
  (function walk(n) {
    if (!n || typeof n.type !== 'string') return;
    if (n.type === 'VariableDeclarator') { const o = []; collectPattern(n.id, o); o.forEach(x => names.add(x)); }
    if (n.type === 'FunctionDeclaration' && n.id) names.add(n.id.name);
    if (n.type === 'CatchClause' && n.param) { const o = []; collectPattern(n.param, o); o.forEach(x => names.add(x)); }
    if (isFn(n)) n.params.forEach(p => { const o = []; collectPattern(p, o); o.forEach(x => names.add(x)); });
    for (const k in n) { if (k === 'loc') continue; const v = n[k]; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v.type === 'string') walk(v); }
  })(fn.body);
  return names;
}
const problems = new Map();
asts.forEach((ast, i) => {
  const seen = new Set(), queue = [];
  const roots = [];
  for (const st of ast.body) if (st.type !== 'FunctionDeclaration') eagerRefs(st, roots);
  roots.forEach(id => queue.push({ id, via: [] }));
  while (queue.length) {
    const { id, via, shadow } = queue.shift(), n = id.name;
    if (!(n in declFile) || (shadow && shadow.has(n))) continue;
    if (declFile[n] > i) {
      const key = files[i] + ' -> ' + n + ' (' + files[declFile[n]] + ')';
      if (!problems.has(key)) problems.set(key, (via.length ? via.join(' > ') + ' > ' : '') + n + ' @line ' + id.loc.start.line);
      continue;
    }
    if (fnBody[n] && id.called && !seen.has(n)) {
      seen.add(n); const inner = [], loc = localsOf(fnBody[n]);
      eagerRefs(fnBody[n].body, inner, 'run');
      inner.forEach(x => queue.push({ id: x, via: via.concat(n), shadow: loc }));
    }
  }
});
for (const [k, v] of problems) console.log(k + '   via ' + v);
console.log(problems.size + ' problems');
