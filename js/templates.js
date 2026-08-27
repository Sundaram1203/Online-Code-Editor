/**
 * templates.js — starter project and the examples gallery.
 *
 * Each example is a self-contained snippet that demonstrates one JavaScript
 * concept and prints something useful to the console when it runs.
 */

export const STARTER_FILES = [
  {
    name: 'main.js',
    content: `// Welcome to DevPad — press Ctrl + Enter (⌘ + Enter) to run.
// Your code executes inside a Web Worker, so an infinite loop
// can never freeze this page.

const project = {
  name: 'DevPad',
  runsOn: ['Chrome', 'Firefox', 'Safari', 'Edge'],
  storage: { preferences: 'localStorage', files: 'IndexedDB' },
};

console.log('Hello from', project.name);
console.table(project.runsOn.map((browser, index) => ({ index, browser })));
console.info('Open Settings → Examples to browse ready-made snippets.');
`,
  },
  {
    name: 'utils.js',
    content: `// A small module-style utility file. Edit freely — everything you type
// is saved to IndexedDB, so it survives a refresh or a browser restart.

export const sum = (...numbers) => numbers.reduce((total, n) => total + n, 0);

export const groupBy = (items, keyFn) =>
  items.reduce((groups, item) => {
    const key = keyFn(item);
    (groups[key] ??= []).push(item);
    return groups;
  }, {});

console.log('sum(1, 2, 3) =', sum(1, 2, 3));
console.log(groupBy(['ant', 'bee', 'ape'], (word) => word[0]));
`,
  },
  {
    name: 'preview.html',
    content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Preview</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; display: grid; place-items: center; height: 100vh; background: #0f131c; color: #dfe5f1; }
    .card { padding: 32px 40px; border: 1px solid #212838; border-radius: 16px; text-align: center; }
    button { margin-top: 16px; padding: 8px 16px; border-radius: 8px; border: 1px solid #7c7bff; background: #7c7bff; color: #fff; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h1 id="title">HTML runs in a sandboxed iframe</h1>
    <p>Console output still lands in the DevPad console.</p>
    <button id="tap">Count a click</button>
  </div>
  <script>
    let clicks = 0;
    document.getElementById('tap').addEventListener('click', () => {
      clicks += 1;
      document.getElementById('title').textContent = 'Clicks: ' + clicks;
      console.log('Clicked', clicks, 'time(s)');
    });
    console.log('Preview document loaded');
  <\/script>
</body>
</html>
`,
  },
];

export const EXAMPLES = [
  {
    id: 'hello-world',
    name: 'Hello world',
    description: 'The smallest possible run.',
    tag: 'Basics',
    fileName: 'hello-world.js',
    code: `console.log('Hello World');\n`,
  },
  {
    id: 'variables',
    name: 'Variables & scope',
    description: 'let, const and block scoping.',
    tag: 'Basics',
    fileName: 'variables.js',
    code: `const APP = 'DevPad';   // cannot be reassigned
let runs = 0;           // block scoped

{
  let runs = 99;        // shadows the outer binding
  console.log('inner runs:', runs);
}

runs += 1;
console.log(APP, 'runs:', runs);
console.log('typeof APP:', typeof APP);
`,
  },
  {
    id: 'functions',
    name: 'Functions',
    description: 'Declarations, arrows, defaults and closures.',
    tag: 'Basics',
    fileName: 'functions.js',
    code: `function multiply(a, b = 2) {
  return a * b;
}

const square = (n) => n * n;

const counter = () => {
  let count = 0;
  return () => (count += 1);   // closure keeps \`count\` alive
};

const next = counter();
console.log(multiply(6));
console.log(square(7));
console.log(next(), next(), next());
`,
  },
  {
    id: 'template-literals',
    name: 'Template literals',
    description: 'Interpolation and multi-line strings.',
    tag: 'Basics',
    fileName: 'template-literals.js',
    code: `const user = { name: 'Ada', role: 'engineer' };

const line = \`\${user.name} works as an \${user.role}\`;
const block = \`
  Name : \${user.name}
  Role : \${user.role.toUpperCase()}
\`;

console.log(line);
console.log(block);
`,
  },
  {
    id: 'arrays',
    name: 'Array methods',
    description: 'map, filter, reduce and friends.',
    tag: 'Data',
    fileName: 'array-methods.js',
    code: `const numbers = [1, 2, 3, 4, 5, 6];

const doubled = numbers.map((n) => n * 2);
const evens = numbers.filter((n) => n % 2 === 0);
const total = numbers.reduce((sum, n) => sum + n, 0);

console.log('doubled:', doubled);
console.log('evens  :', evens);
console.log('total  :', total);
console.log('sorted desc:', [...numbers].sort((a, b) => b - a));
console.log('flat:', [[1, 2], [3, [4]]].flat(2));
`,
  },
  {
    id: 'objects',
    name: 'Objects',
    description: 'Shorthand, computed keys and Object helpers.',
    tag: 'Data',
    fileName: 'objects.js',
    code: `const key = 'level';
const player = {
  name: 'Nova',
  [key]: 12,
  greet() {
    return \`Hi, I am \${this.name}\`;
  },
};

console.log(player.greet());
console.log(Object.keys(player));
console.log(Object.entries({ a: 1, b: 2 }));
console.log(Object.fromEntries([['x', 10], ['y', 20]]));
console.log(player);
`,
  },
  {
    id: 'destructuring',
    name: 'Destructuring',
    description: 'Pull values out of objects and arrays.',
    tag: 'Syntax',
    fileName: 'destructuring.js',
    code: `const settings = { theme: 'dark', editor: { fontSize: 14, wrap: false } };

const { theme, editor: { fontSize, wrap = true } } = settings;
const [first, second = 'none', ...rest] = ['alpha', undefined, 'gamma', 'delta'];

console.log({ theme, fontSize, wrap });
console.log({ first, second, rest });

const swap = (a, b) => [b, a];
console.log(swap(1, 2));
`,
  },
  {
    id: 'spread',
    name: 'Spread & rest',
    description: 'Copy, merge and collect values.',
    tag: 'Syntax',
    fileName: 'spread.js',
    code: `const base = { theme: 'dark', fontSize: 14 };
const merged = { ...base, fontSize: 16, wrap: true };

const a = [1, 2];
const b = [3, 4];

const collect = (...values) => values.length;

console.log(merged);
console.log([...a, ...b]);
console.log('argument count:', collect('a', 'b', 'c'));
console.log('max:', Math.max(...[4, 9, 2]));
`,
  },
  {
    id: 'map-set',
    name: 'Map & Set',
    description: 'Keyed collections and unique values.',
    tag: 'Data',
    fileName: 'map-set.js',
    code: `const visits = new Map();
visits.set('home', 12).set('docs', 4).set('about', 1);

console.log('map size:', visits.size);
console.log('docs visits:', visits.get('docs'));
console.log([...visits.keys()]);
console.log(visits);

const tags = new Set(['js', 'css', 'js', 'html']);
tags.add('css');
console.log('unique tags:', [...tags]);
console.log(tags);
`,
  },
  {
    id: 'classes',
    name: 'Classes',
    description: 'Fields, methods, inheritance and getters.',
    tag: 'Syntax',
    fileName: 'classes.js',
    code: `class Shape {
  #sides;                      // private field

  constructor(name, sides) {
    this.name = name;
    this.#sides = sides;
  }

  get sides() { return this.#sides; }

  describe() { return \`\${this.name} has \${this.#sides} sides\`; }
}

class Square extends Shape {
  constructor(size) {
    super('Square', 4);
    this.size = size;
  }
  get area() { return this.size ** 2; }
}

const square = new Square(5);
console.log(square.describe());
console.log('area:', square.area);
console.log('sides:', square.sides);
`,
  },
  {
    id: 'promises',
    name: 'Promises',
    description: 'Chaining, Promise.all and rejection.',
    tag: 'Async',
    fileName: 'promises.js',
    code: `const wait = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

wait(100, 'first').then((value) => {
  console.log('resolved:', value);
  return wait(80, 'second');
}).then((value) => console.log('then:', value));

Promise.all([wait(50, 1), wait(70, 2), wait(30, 3)])
  .then((values) => console.log('all:', values));

Promise.reject(new Error('something failed'))
  .catch((error) => console.warn('caught:', error.message));
`,
  },
  {
    id: 'async-await',
    name: 'Async / await',
    description: 'Sequential and parallel awaits.',
    tag: 'Async',
    fileName: 'async-await.js',
    code: `const wait = (ms, value) => new Promise((resolve) => setTimeout(() => resolve(value), ms));

async function run() {
  console.time('sequential');
  await wait(120, null);
  await wait(120, null);
  console.timeEnd('sequential');

  console.time('parallel');
  const [a, b] = await Promise.all([wait(120, 'a'), wait(120, 'b')]);
  console.timeEnd('parallel');
  console.log('results:', a, b);
}

run();
`,
  },
  {
    id: 'fetch',
    name: 'Fetch API',
    description: 'Requests a public API from inside the worker.',
    tag: 'Async',
    fileName: 'fetch-api.js',
    code: `async function loadUsers() {
  const response = await fetch('https://jsonplaceholder.typicode.com/users');

  if (!response.ok) throw new Error(\`Request failed: \${response.status}\`);

  const users = await response.json();
  console.log('users received:', users.length);
  console.table(users.slice(0, 5).map(({ id, name, email }) => ({ id, name, email })));
}

loadUsers().catch((error) => console.error(error));
`,
  },
  {
    id: 'error-handling',
    name: 'Error handling',
    description: 'try/catch/finally and custom errors.',
    tag: 'Robustness',
    fileName: 'error-handling.js',
    code: `class ValidationError extends Error {
  constructor(field) {
    super(\`"\${field}" is required\`);
    this.name = 'ValidationError';
    this.field = field;
  }
}

function createUser(data) {
  if (!data.email) throw new ValidationError('email');
  return { ...data, id: 1 };
}

try {
  console.log(createUser({ name: 'Ada' }));
} catch (error) {
  if (error instanceof ValidationError) console.error(error.name + ':', error.message);
  else throw error;
} finally {
  console.info('validation finished');
}

// Uncomment to see DevPad report an uncaught error with a line number:
// undefinedFunction();
`,
  },
  {
    id: 'optional-chaining',
    name: 'Optional chaining',
    description: '?. and ?? against missing data.',
    tag: 'Syntax',
    fileName: 'optional-chaining.js',
    code: `const response = { data: { user: { name: 'Ada', settings: null } } };

console.log(response.data?.user?.name);
console.log(response.data?.account?.balance);          // undefined, no crash
console.log(response.data?.user?.settings?.theme ?? 'dark');
console.log(response.getUser?.() ?? 'no method');

const count = 0;
console.log('|| gives:', count || 'fallback');          // 'fallback'
console.log('?? gives:', count ?? 'fallback');          // 0
`,
  },
  {
    id: 'dom',
    name: 'DOM manipulation',
    description: 'Runs as HTML in the sandboxed preview.',
    tag: 'Browser',
    fileName: 'dom-example.html',
    code: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>DOM example</title>
  <style>
    body { font-family: system-ui, sans-serif; padding: 24px; }
    li { padding: 4px 0; }
    .done { text-decoration: line-through; opacity: .5; }
  </style>
</head>
<body>
  <h2>Tasks</h2>
  <ul id="list"></ul>
  <button id="add">Add task</button>

  <script>
    const list = document.getElementById('list');
    let count = 0;

    const addTask = () => {
      count += 1;
      const item = document.createElement('li');
      item.textContent = 'Task ' + count;
      list.append(item);
      console.log('added Task', count);
    };

    // Event delegation: one listener for every current and future item.
    list.addEventListener('click', (event) => {
      if (event.target.tagName !== 'LI') return;
      event.target.classList.toggle('done');
      console.log('toggled:', event.target.textContent);
    });

    document.getElementById('add').addEventListener('click', addTask);
    addTask();
  <\/script>
</body>
</html>
`,
  },
];

export const getExample = (id) => EXAMPLES.find((example) => example.id === id) ?? null;
