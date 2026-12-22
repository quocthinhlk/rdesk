import type { CourseContent } from '../lesson-types.ts';

const content: CourseContent = {
  slug: 'javascript-and-react',
  modules: [
    // Module 1: The language
    {
      lessons: [
        {
          title: 'Values, variables, functions',
          minutes: 30,
          summary:
            'Meet the building blocks of JavaScript: values and their types, `const` and `let`, conditions, and functions you can reuse.',
          body: [
            {
              kind: 'p',
              text: 'JavaScript is the programming language of the browser. HTML gives a page structure, CSS gives it style, and JavaScript makes it **do** things. In this first module you will learn the language itself by building a small text-based guessing game that runs in the browser console. You can follow along by opening developer tools (F12) and using the Console tab, or by creating a `game.js` file loaded from an HTML page.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>Guessing game</title>
    <script src="game.js" defer></script>
  </head>
  <body>
    <p>Open the console to play.</p>
  </body>
</html>`,
              caption: 'index.html — `defer` runs the script after the page is parsed.',
            },
            { kind: 'h', text: 'Values and types' },
            {
              kind: 'p',
              text: 'Every piece of data is a **value**, and every value has a type. The ones you will use most are:',
            },
            {
              kind: 'table',
              head: ['Type', 'Examples', 'Notes'],
              rows: [
                ['number', '`42`, `3.14`, `-1`', 'Integers and decimals share one type.'],
                ['string', '`\'hello\'`, `"hi"`', 'Text. Backtick strings can embed values.'],
                ['boolean', '`true`, `false`', 'The result of comparisons.'],
                ['undefined', '`undefined`', 'A variable with no value yet.'],
                ['null', '`null`', 'An intentional "nothing".'],
                ['object', "`{ name: 'Ada' }`, `[1, 2]`", 'Collections; covered in the next lesson.'],
              ],
            },
            {
              kind: 'code',
              lang: 'js',
              code: `typeof 42;          // 'number'
typeof 'hi';        // 'string'
typeof true;        // 'boolean'
0.1 + 0.2;          // 0.30000000000000004 (floating point!)
'5' + 1;            // '51'  (string concatenation)
Number('5') + 1;    // 6`,
            },
            { kind: 'h', text: 'Variables: const and let' },
            {
              kind: 'p',
              text: 'A variable is a name for a value. Use `const` when the name will always refer to the same value, and `let` when you need to reassign it. Prefer `const` by default; it makes code easier to follow. You will see `var` in old code; avoid it in new code because its scoping rules are confusing.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `const maxTries = 5;
let triesLeft = maxTries;
triesLeft = triesLeft - 1; // fine: let can change
// maxTries = 10;          // TypeError: assignment to constant variable

const playerName = 'Ada';
const greeting = \`Welcome, \${playerName}! You have \${triesLeft} tries.\`;
console.log(greeting);`,
              caption:
                'Template literals are written between backticks and insert values with a dollar sign and curly braces.',
            },
            {
              kind: 'p',
              text: "Compare values with `===` (strictly equal) and `!==`. The loose `==` converts types first (`'5' == 5` is `true`), which causes bugs, so stick to the strict versions. Combine conditions with `&&` (and), `||` (or) and `!` (not).",
            },
            { kind: 'h', text: 'Functions' },
            {
              kind: 'p',
              text: 'A **function** is a reusable block of code. It takes **parameters** and can **return** a value. There are two common ways to write one: a function declaration and an arrow function.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const checkGuess = (guess, secret) => {
  if (guess === secret) {
    return 'correct';
  } else if (guess < secret) {
    return 'too low';
  }
  return 'too high';
};

const secret = randomInt(1, 20);
console.log(checkGuess(10, secret));`,
            },
            {
              kind: 'p',
              text: 'Variables declared with `const` or `let` inside a function, or inside any `{ }` block, are only visible there. This is called **block scope**, and it keeps parts of your program from interfering with each other.',
            },
            { kind: 'h', text: 'Loops' },
            {
              kind: 'p',
              text: 'To repeat work, use a loop. A `while` loop keeps going while a condition is true; a `for` loop is handy when you count. In the browser, `prompt()` shows a simple input box, which is enough for a first game.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `let tries = 0;
let result = '';

while (result !== 'correct' && tries < maxTries) {
  const guess = Number(prompt('Guess a number from 1 to 20'));
  tries += 1;
  result = checkGuess(guess, secret);
  console.log(\`Guess \${tries}: \${guess} is \${result}\`);
}`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: '[The Modern JavaScript Tutorial](https://javascript.info/) covers each of these topics in depth with small tasks. Its first part, "The JavaScript language", pairs well with this module.',
            },
            { kind: 'h', text: 'Reading errors and debugging' },
            {
              kind: 'p',
              text: 'Errors are normal; reading them is a skill. The console shows the error type, a message and the file and line number. Click the file link to jump to the line. The two errors you will see most are:',
            },
            {
              kind: 'table',
              head: ['Error', 'Usually means'],
              rows: [
                ['`ReferenceError: x is not defined`', 'A typo in a name, or using a variable outside its scope.'],
                [
                  '`TypeError: x is not a function`',
                  'Calling something that is not a function, often a misspelled method.',
                ],
                [
                  '`TypeError: Cannot read properties of undefined`',
                  'Reading a property on a value that is `undefined`.',
                ],
                [
                  '`SyntaxError`',
                  'A missing bracket, quote or comma. The line number may be just after the real mistake.',
                ],
              ],
            },
            {
              kind: 'code',
              lang: 'js',
              code: `console.log('secret is', secret);      // print values
console.table([{ guess: 5 }, { guess: 12 }]); // arrays of objects as a table

function checkGuess(guess, secret) {
  debugger; // pauses here when developer tools are open
  return guess === secret ? 'correct' : 'wrong';
}`,
            },
            {
              kind: 'p',
              text: 'The `debugger` statement pauses the program when developer tools are open, so you can inspect every variable and step through the code line by line. Remove it when you are done.',
            },
          ],
          takeaways: [
            'Values have types such as number, string, boolean, undefined, null and object.',
            'Use `const` by default and `let` when you must reassign; avoid `var`.',
            'Compare with `===` and `!==`, never the loose `==`.',
            'Functions take parameters and return values; arrow functions are a shorter syntax.',
          ],
          exercise: {
            title: 'Build the first version of the guessing game',
            steps: [
              'Create `index.html` and `game.js` as shown and open the page with the console visible.',
              'Write `randomInt` and `checkGuess` and test them by calling them in the console.',
              'Add the `while` loop so the player gets five tries.',
              'After the loop, print a win message or reveal the secret number with a template literal.',
              'Handle bad input: if `Number(...)` gives `NaN`, tell the player and do not count the try (hint: `Number.isNaN`).',
            ],
          },
          quiz: [
            {
              question: "What does `'5' + 1` evaluate to in JavaScript?",
              options: ['`6`', "`'51'`", '`NaN`', 'An error'],
              answer: 1,
              explain:
                'When one side of `+` is a string, JavaScript converts the other side to a string and joins them.',
            },
            {
              question: 'Which declaration should you use for a value that is never reassigned?',
              options: ['`var`', '`let`', '`const`'],
              answer: 2,
              explain: '`const` signals that the name will not be reassigned and prevents accidental changes.',
            },
          ],
        },
        {
          title: 'Arrays and objects',
          minutes: 30,
          summary:
            'Store lists and records with arrays and objects, transform them with `map`, `filter` and `find`, and use destructuring and spread.',
          body: [
            {
              kind: 'p',
              text: 'Real programs work with collections: a list of high scores, a player with a name and health points, a set of rooms in a game. JavaScript gives you two main structures: **arrays** for ordered lists and **objects** for named properties. You will use both to turn your guessing game into a tiny text adventure.',
            },
            { kind: 'h', text: 'Arrays' },
            {
              kind: 'code',
              lang: 'js',
              code: `const inventory = ['map', 'lamp'];
inventory.push('key');        // add to the end
inventory.length;             // 3
inventory[0];                 // 'map' (indexes start at 0)
inventory.includes('lamp');   // true
inventory.indexOf('key');     // 2

for (const item of inventory) {
  console.log(\`You carry a \${item}.\`);
}`,
            },
            {
              kind: 'p',
              text: 'Array methods that take a function, often called **callbacks**, are the everyday tools of modern JavaScript. They do not change the original array; they return a new value.',
            },
            {
              kind: 'table',
              head: ['Method', 'Returns', 'Example'],
              rows: [
                ['`map(fn)`', 'A new array with each item transformed.', '`scores.map((s) => s * 2)`'],
                ['`filter(fn)`', 'A new array with items where `fn` returns true.', '`scores.filter((s) => s > 10)`'],
                ['`find(fn)`', 'The first matching item, or `undefined`.', "`rooms.find((r) => r.id === 'hall')`"],
                ['`some(fn)`', '`true` if any item matches.', "`items.some((i) => i === 'key')`"],
                ['`reduce(fn, start)`', 'A single combined value.', '`scores.reduce((sum, s) => sum + s, 0)`'],
              ],
            },
            { kind: 'h', text: 'Objects' },
            {
              kind: 'p',
              text: 'An object groups related values under **keys**. Read a property with a dot, or with square brackets when the key is in a variable.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `const player = {
  name: 'Ada',
  health: 10,
  inventory: ['map'],
};

player.health -= 3;
player.inventory.push('lamp');

const key = 'name';
console.log(player[key]); // 'Ada'

const rooms = [
  { id: 'hall', description: 'A dusty hall.', exits: { north: 'library' } },
  { id: 'library', description: 'Shelves of old books.', exits: { south: 'hall' } },
];

const current = rooms.find((room) => room.id === 'hall');
console.log(current.exits.north); // 'library'`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'A `const` object can still be changed inside: `const` only stops you from pointing the name at a different object. Also, assigning an object to another variable does **not** copy it; both names refer to the same object.',
            },
            { kind: 'h', text: 'Destructuring, spread and optional chaining' },
            {
              kind: 'p',
              text: 'These newer syntax features appear everywhere in modern code, especially in React, so it is worth getting comfortable with them now.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `// Destructuring: pull values out into variables
const { name, health } = player;
const [first, second] = inventory;

// Spread: copy and extend (a shallow copy)
const healed = { ...player, health: 10 };
const moreItems = [...inventory, 'rope'];

// Optional chaining and nullish coalescing
const next = current.exits?.west ?? 'nowhere';
console.log(next); // 'nowhere'`,
            },
            {
              kind: 'list',
              items: [
                '`?.` stops and returns `undefined` if the left side is `null` or `undefined`, instead of throwing an error.',
                '`??` gives a fallback only for `null` or `undefined`, unlike `||`, which also replaces `0` and empty strings.',
                'Spread copies only one level deep; nested arrays and objects are still shared.',
              ],
            },
            {
              kind: 'p',
              text: 'Objects and arrays convert to and from text with JSON, the format almost every web API uses. `JSON.stringify(player)` produces a string; `JSON.parse(text)` turns it back into an object. You will use this for saving data in the browser module.',
            },
            { kind: 'h', text: 'Sorting, looping over objects and copying' },
            {
              kind: 'p',
              text: 'Most array methods return a new array, but a few change the original in place: `push`, `pop`, `splice`, `reverse` and `sort`. `sort` has a second surprise: by default it compares items as **strings**, so numbers sort oddly.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `const scores = [10, 9, 100, 25];
scores.toSorted();               // [10, 100, 25, 9]  — compared as text!
scores.toSorted((a, b) => a - b); // [9, 10, 25, 100] — numeric, original unchanged

const players = [{ name: 'Ada', score: 7 }, { name: 'Lin', score: 12 }];
const ranked = players.toSorted((a, b) => b.score - a.score);

// Looping over an object's keys and values
const exits = { north: 'library', east: 'kitchen' };
for (const [direction, room] of Object.entries(exits)) {
  console.log(\`\${direction} leads to the \${room}\`);
}
Object.keys(exits); // ['north', 'east']

// A deep copy, including nested arrays and objects
const saved = structuredClone(player);`,
            },
            {
              kind: 'p',
              text: '`toSorted` is the non-mutating version of `sort` and is available in current browsers; in older environments, copy first with `[...scores].sort(...)`. `structuredClone` makes a full deep copy, unlike spread, which only copies one level.',
            },
          ],
          takeaways: [
            'Arrays hold ordered lists; objects hold named properties.',
            '`map`, `filter`, `find` and `reduce` transform data without changing the original.',
            'Objects are passed by reference; use spread to make shallow copies.',
            'Destructuring, `?.` and `??` make code shorter and safer.',
          ],
          exercise: {
            title: 'Turn the game into a text adventure',
            steps: [
              'Create an array of at least four room objects, each with `id`, `description` and `exits`.',
              'Create a `player` object with `name`, `room` and an empty `inventory` array.',
              'Write `move(direction)` that uses `find` and `?.` to change rooms, or prints "You cannot go that way".',
              'Add an `items` array to some rooms and a `take(item)` function that moves an item into the inventory.',
              'Use `prompt` in a loop to read commands like `north` or `take lamp` until the player types `quit`.',
            ],
          },
          quiz: [
            {
              question: 'What does `[1, 2, 3, 4].filter((n) => n % 2 === 0)` return?',
              options: ['`[2, 4]`', '`[1, 3]`', '`2`', '`[false, true, false, true]`'],
              answer: 0,
              explain: '`filter` keeps the items for which the callback returns `true`: the even numbers.',
            },
            {
              question: 'What is `0 ?? 5`?',
              options: ['`5`', '`0`', '`undefined`'],
              answer: 1,
              explain:
                '`??` only falls back when the left side is `null` or `undefined`; `0` is kept. `0 || 5` would give `5`.',
            },
          ],
        },
        {
          title: 'Modules',
          minutes: 25,
          summary:
            'Split code into files with ES modules using `import` and `export`, and finish your text-based game with a clean structure.',
          body: [
            {
              kind: 'p',
              text: 'As programs grow, one file becomes hard to read. **ES modules** let you split code into files, each with its own scope, and share only what you choose. Every modern browser and Node.js supports them, and every React project you build later is made of modules.',
            },
            { kind: 'h', text: 'Exporting and importing' },
            {
              kind: 'p',
              text: 'A module **exports** values (functions, constants, classes) and other modules **import** them. There are two kinds of export: **named** exports (many per file, imported with braces using the same name) and a **default** export (one per file, imported with any name).',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `// rooms.js
export const rooms = [
  { id: 'hall', description: 'A dusty hall.', exits: { north: 'library' }, items: ['lamp'] },
  { id: 'library', description: 'Shelves of old books.', exits: { south: 'hall' }, items: ['key'] },
];

export function findRoom(id) {
  return rooms.find((room) => room.id === id);
}`,
            },
            {
              kind: 'code',
              lang: 'js',
              code: `// player.js
export default function createPlayer(name) {
  return { name, room: 'hall', inventory: [] };
}`,
            },
            {
              kind: 'code',
              lang: 'js',
              code: `// main.js
import createPlayer from './player.js';
import { findRoom } from './rooms.js';

const player = createPlayer('Ada');
console.log(findRoom(player.room).description);`,
            },
            {
              kind: 'table',
              head: ['Syntax', 'Meaning'],
              rows: [
                ['`export function f() {}`', 'Named export.'],
                ['`export default value`', 'Default export (one per module).'],
                ["`import { f } from './a.js'`", 'Import a named export.'],
                ["`import { f as g } from './a.js'`", 'Import and rename.'],
                ["`import thing from './a.js'`", 'Import the default export.'],
                ["`import * as a from './a.js'`", 'Import everything as one object.'],
              ],
            },
            { kind: 'h', text: 'Loading modules in the browser' },
            {
              kind: 'p',
              text: 'Mark the entry script with `type="module"`. Module scripts are deferred automatically and run in strict mode. In the browser, import paths must include the file extension, such as `./rooms.js`.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<script type="module" src="main.js"></script>`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Browsers refuse to load modules from `file://` pages for security reasons. Serve the folder with a small local server, for example `npx serve .` or `python3 -m http.server`, and open the address it prints.',
            },
            { kind: 'h', text: 'Packages and tooling' },
            {
              kind: 'p',
              text: "Imports that are not paths, like `import { useState } from 'react'`, refer to **packages** installed with a package manager such as npm. A build tool (Vite is a popular one) resolves those names, bundles your modules and serves them during development. You will use Vite when you start with React.",
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `# Create a package.json and install a package
npm init -y
npm install some-package`,
            },
            { kind: 'h', text: 'How to split your code' },
            {
              kind: 'list',
              items: [
                'Group by purpose: data (`rooms.js`), logic (`commands.js`), input and output (`main.js`).',
                'Keep functions that compute things separate from functions that print or prompt. Pure functions are easy to test.',
                'Prefer named exports in most files; they keep names consistent across the project.',
                'Avoid circular imports, where two modules import each other; they cause confusing bugs.',
              ],
            },
            {
              kind: 'code',
              lang: 'js',
              code: `// commands.js — pure logic, no prompt or console
import { findRoom } from './rooms.js';

export function move(player, direction) {
  const next = findRoom(player.room).exits[direction];
  if (!next) {
    return { player, message: 'You cannot go that way.' };
  }
  return { player: { ...player, room: next }, message: findRoom(next).description };
}`,
              caption: 'Returning a new player object instead of changing it prepares you for React state.',
            },
            { kind: 'h', text: 'Loading a module only when needed' },
            {
              kind: 'p',
              text: 'A static `import` at the top of a file loads the module before your code runs. Sometimes you only need code later, for example a large help text or a feature few people use. **Dynamic import**, written as a function call, loads a module on demand and returns a promise.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `async function showHelp() {
  const { helpText } = await import('./help.js');
  console.log(helpText);
}`,
            },
            {
              kind: 'p',
              text: 'Two more facts about modules help you reason about them:',
            },
            {
              kind: 'list',
              items: [
                'A module runs **once**, the first time it is imported. Every other import gets the same instance, so a module-level variable is shared by everyone who imports it.',
                'Imports are **live, read-only bindings**: you cannot assign to an imported variable, but if the exporting module changes it, importers see the new value.',
                'Top-level variables in a module are private to that file unless exported; they never leak into the global scope.',
              ],
            },
          ],
          takeaways: [
            'ES modules split code into files with their own scope.',
            "Use named exports for most things and a default export for a file's main value.",
            'Load modules with `<script type="module">` from a local server, not from `file://`.',
            'Separate pure logic from input and output code.',
          ],
          exercise: {
            title: 'Finish the text-based game (module project)',
            steps: [
              'Split your adventure into `rooms.js`, `commands.js`, `player.js` and `main.js`.',
              'Make `move` and `take` pure: they return a new player and a message instead of printing.',
              'Load `main.js` with `type="module"` and run the page from a local server.',
              'Add a goal: for example, the player wins by carrying the key into a locked room.',
              'Ask a friend to play it and fix anything that confused them. This is your module project.',
            ],
          },
          quiz: [
            {
              question: 'How do you import a named export `findRoom` from `rooms.js`?',
              options: [
                "`import findRoom from './rooms.js'`",
                "`import { findRoom } from './rooms.js'`",
                "`require('findRoom')`",
                "`import './rooms.js'.findRoom`",
              ],
              answer: 1,
              explain: 'Named exports are imported with braces and the same name (or renamed with `as`).',
            },
            {
              question:
                'Your module page shows a CORS error when opened by double-clicking `index.html`. What fixes it?',
              options: [
                'Remove `type="module"`.',
                'Rename files to `.mjs`.',
                'Serve the folder with a local web server.',
              ],
              answer: 2,
              explain: 'Browsers do not load module scripts from `file://` URLs; a local server serves them over HTTP.',
            },
          ],
        },
      ],
    },
    // Module 2: The browser
    {
      lessons: [
        {
          title: 'The DOM',
          minutes: 25,
          summary:
            'Read and change the page from JavaScript: select elements, update text and classes, and create new elements safely.',
          body: [
            {
              kind: 'p',
              text: 'When the browser loads HTML, it builds a tree of objects called the **DOM** (Document Object Model). JavaScript can read and change that tree, and the page updates immediately. In this module you will build a to-do list that remembers its items; this lesson sets up the page and renders the list.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <title>To-do</title>
    <link rel="stylesheet" href="styles.css">
    <script type="module" src="app.js"></script>
  </head>
  <body>
    <main>
      <h1>My to-dos</h1>
      <form id="new-todo">
        <label for="todo-text">New to-do</label>
        <input id="todo-text" name="text" required>
        <button type="submit">Add</button>
      </form>
      <p id="count"></p>
      <ul id="todo-list"></ul>
    </main>
  </body>
</html>`,
            },
            { kind: 'h', text: 'Selecting elements' },
            {
              kind: 'p',
              text: '`document.querySelector` takes any CSS selector and returns the first match (or `null`). `querySelectorAll` returns all matches as a list you can loop over with `for...of` or `forEach`.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `const list = document.querySelector('#todo-list');
const count = document.querySelector('#count');
const allButtons = document.querySelectorAll('button');

console.log(list.tagName);        // 'UL'
console.log(allButtons.length);`,
            },
            { kind: 'h', text: 'Changing content, attributes and classes' },
            {
              kind: 'table',
              head: ['Property or method', 'What it does'],
              rows: [
                ["`el.textContent = '...'`", 'Sets plain text. Safe: HTML in the string is shown as text.'],
                ["`el.innerHTML = '...'`", 'Parses a string as HTML. Risky with user input.'],
                ["`el.classList.add/remove/toggle('x')`", 'Changes CSS classes.'],
                ["`el.setAttribute('name', 'value')`", 'Sets an attribute.'],
                ['`el.dataset.id`', 'Reads or writes a `data-id` attribute.'],
                ['`el.hidden = true`', 'Hides the element.'],
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Never put text typed by users into `innerHTML`. Someone could type HTML containing a script and it would run on your page (a cross-site scripting, or XSS, attack). Use `textContent` or create elements instead.',
            },
            { kind: 'h', text: 'Creating elements and rendering a list' },
            {
              kind: 'p',
              text: 'A clean pattern is to keep your data in a plain array and write one `render` function that rebuilds the list from it. Whenever the data changes, call `render()` again. React works on the same idea, as you will see later.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `// app.js
let todos = [
  { id: 1, text: 'Learn the DOM', done: true },
  { id: 2, text: 'Handle events', done: false },
];

const list = document.querySelector('#todo-list');
const count = document.querySelector('#count');

function render() {
  list.replaceChildren(); // remove old items

  for (const todo of todos) {
    const li = document.createElement('li');
    li.dataset.id = String(todo.id);
    li.classList.toggle('done', todo.done);

    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = todo.done;

    const label = document.createElement('span');
    label.textContent = todo.text;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.textContent = 'Delete';

    li.append(checkbox, label, remove);
    list.append(li);
  }

  const left = todos.filter((t) => !t.done).length;
  count.textContent = \`\${left} of \${todos.length} left\`;
}

render();`,
            },
            {
              kind: 'code',
              lang: 'css',
              code: `.done span {
  text-decoration: line-through;
  color: #64748b;
}`,
            },
            {
              kind: 'p',
              text: 'Because the script is a module (or uses `defer`), it runs after the HTML is parsed, so `querySelector` finds the elements. A plain `<script>` in the `<head>` without `defer` would run too early and get `null`.',
            },
            { kind: 'h', text: 'Templates and moving around the tree' },
            {
              kind: 'p',
              text: 'Building every element with `createElement` gets long. The HTML `<template>` element holds markup that is not shown; you clone it, fill in the parts that change, and insert it. It keeps the structure in HTML where it is easy to read.',
            },
            {
              kind: 'code',
              lang: 'html',
              code: `<template id="todo-template">
  <li>
    <input type="checkbox">
    <span class="text"></span>
    <button type="button">Delete</button>
  </li>
</template>`,
            },
            {
              kind: 'code',
              lang: 'js',
              code: `const template = document.querySelector('#todo-template');

function createItem(todo) {
  const li = template.content.firstElementChild.cloneNode(true);
  li.dataset.id = String(todo.id);
  li.querySelector('.text').textContent = todo.text;
  li.querySelector('input').checked = todo.done;
  return li;
}`,
            },
            {
              kind: 'p',
              text: 'Every element also links to its neighbors: `parentElement`, `children`, `firstElementChild`, `nextElementSibling`, and the very useful `closest(selector)`, which walks up the tree to the nearest ancestor that matches. You will use `closest` in the next lesson.',
            },
          ],
          takeaways: [
            'The DOM is a live tree of objects built from your HTML.',
            'Use `querySelector` and `querySelectorAll` with CSS selectors to find elements.',
            'Prefer `textContent` and `createElement`; avoid `innerHTML` with user input.',
            'Keep data in an array and rebuild the view from it with a `render` function.',
          ],
          exercise: {
            title: 'Render the to-do list',
            steps: [
              'Create `index.html`, `styles.css` and `app.js` as in this lesson and serve them locally.',
              'Write the `render` function and check that both starting to-dos appear.',
              'Add a third to-do to the array in the console, call `render()` and see it appear.',
              'Style done items with the `.done` class.',
              'Show "Nothing to do!" instead of the count when the array is empty.',
            ],
          },
          quiz: [
            {
              question: 'Why is `textContent` safer than `innerHTML` for user-typed text?',
              options: [
                'It is faster to type.',
                'It shows HTML as plain text instead of running it.',
                'It works in more browsers.',
              ],
              answer: 1,
              explain: '`textContent` never parses HTML, so a typed `<script>` or `<img onerror>` cannot run.',
            },
            {
              question: "What does `document.querySelector('.missing')` return when nothing matches?",
              options: ['An empty array', '`undefined`', 'It throws an error', '`null`'],
              answer: 3,
              explain: '`querySelector` returns `null` when nothing matches, so check before using the result.',
            },
          ],
        },
        {
          title: 'Events',
          minutes: 25,
          summary:
            'Respond to clicks, typing and form submits with event listeners, and use event delegation to handle a whole list with one listener.',
          body: [
            {
              kind: 'p',
              text: 'Pages become interactive by reacting to **events**: a click, a key press, a form submit, a page scroll. You attach a function to an element with `addEventListener`, and the browser calls it every time that event happens. In this lesson your to-do list learns to add, tick and delete items.',
            },
            { kind: 'h', text: 'Listening for events' },
            {
              kind: 'code',
              lang: 'js',
              code: `const button = document.querySelector('button');

button.addEventListener('click', (event) => {
  console.log('Clicked!', event.target);
});`,
            },
            {
              kind: 'p',
              text: 'The listener receives an **event object** with details: `event.target` is the element where the event started, `event.key` tells you which key was pressed, and so on.',
            },
            {
              kind: 'table',
              head: ['Event', 'Fires when'],
              rows: [
                ['`click`', 'An element is clicked, or activated with Enter/Space on a button.'],
                ['`submit`', 'A form is submitted (button click or Enter in a field).'],
                ['`input`', 'The value of a field changes, on every keystroke.'],
                ['`change`', 'A checkbox is toggled, a select changes, or a text field loses focus after a change.'],
                ['`keydown`', 'A key is pressed.'],
              ],
            },
            { kind: 'h', text: 'Handling a form submit' },
            {
              kind: 'p',
              text: 'Listen for `submit` on the form, not `click` on the button: this also catches the Enter key. Call `event.preventDefault()` to stop the browser from reloading the page, which is what forms do by default.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `const form = document.querySelector('#new-todo');

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const text = String(data.get('text')).trim();
  if (text === '') return;

  todos = [...todos, { id: Date.now(), text, done: false }];
  form.reset();
  render();
});`,
            },
            { kind: 'h', text: 'Event delegation' },
            {
              kind: 'p',
              text: 'Your `render` function recreates the list items every time, so listeners attached to each item would be lost. Events **bubble**: after firing on the clicked element they travel up through its parents. You can put **one** listener on the `<ul>` and work out which item was clicked with `closest()`.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `list.addEventListener('click', (event) => {
  const li = event.target.closest('li');
  if (!li) return;
  const id = Number(li.dataset.id);

  if (event.target.matches('button')) {
    todos = todos.filter((t) => t.id !== id);
    render();
  }
});

list.addEventListener('change', (event) => {
  if (!event.target.matches('input[type="checkbox"]')) return;
  const id = Number(event.target.closest('li').dataset.id);
  todos = todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
  render();
});`,
              caption: 'Notice we create new arrays with `filter` and `map` instead of mutating.',
            },
            {
              kind: 'list',
              items: [
                '`event.target` is the element that started the event; `event.currentTarget` is the one the listener is attached to.',
                '`event.stopPropagation()` stops bubbling. You rarely need it; prefer checking the target.',
                'Use real `<button>` and `<input>` elements so keyboard users get the same events.',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'To remove a listener later, pass the same function reference to `removeEventListener`, or pass `{ once: true }` as the third argument to `addEventListener` for a listener that runs only once.',
            },
            { kind: 'h', text: 'Keyboard shortcuts and live input' },
            {
              kind: 'p',
              text: 'The `input` event fires on every change to a field, which is perfect for live feedback. `keydown` lets you add shortcuts; check `event.key` for the key name, such as `Escape`, `Enter` or `a`.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `const input = document.querySelector('#todo-text');
const hint = document.createElement('p');
input.after(hint);

input.addEventListener('input', () => {
  const left = 80 - input.value.length;
  hint.textContent = \`\${left} characters left\`;
  hint.classList.toggle('warning', left < 0);
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    input.value = '';
    input.blur();
  }
  // "/" focuses the field, unless the user is already typing somewhere
  if (event.key === '/' && document.activeElement === document.body) {
    event.preventDefault();
    input.focus();
  }
});`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Single-key shortcuts can clash with screen reader and browser shortcuts. Only trigger them when focus is not in a text field, and document them on the page.',
            },
          ],
          takeaways: [
            '`addEventListener(type, fn)` runs `fn` with an event object each time the event fires.',
            'Handle forms with the `submit` event and `event.preventDefault()`.',
            'Events bubble, so one listener on a parent can handle all its children.',
            'Use `closest()` and `matches()` to find which child was involved.',
          ],
          exercise: {
            title: 'Make the to-do list interactive',
            steps: [
              'Add the `submit` handler so new to-dos are added and the field is cleared.',
              'Add the delegated `click` handler for Delete buttons.',
              'Add the delegated `change` handler for the checkboxes.',
              'Add a "Clear completed" button that removes all done items.',
              'Check that everything works with only the keyboard: Tab, Space and Enter.',
            ],
          },
          quiz: [
            {
              question: 'Why call `event.preventDefault()` in a form `submit` handler?',
              options: [
                'To stop the browser from submitting and reloading the page.',
                'To clear the form fields.',
                'To stop other listeners from running.',
              ],
              answer: 0,
              explain:
                "A form's default action is to send a request and load a new page; `preventDefault` cancels that.",
            },
            {
              question: 'What is event delegation?',
              options: [
                'Passing an event to a web worker.',
                'Attaching one listener to a parent and using bubbling to handle events from its children.',
                'Calling `dispatchEvent` on every element.',
                'Using `setTimeout` to delay an event.',
              ],
              answer: 1,
              explain: 'Events bubble up, so a single parent listener can handle many children, even ones added later.',
            },
          ],
        },
        {
          title: 'Fetch and async/await',
          minutes: 30,
          summary:
            'Load data over the network with `fetch`, understand promises, and write readable asynchronous code with `async` and `await`, including error handling.',
          body: [
            {
              kind: 'p',
              text: 'Many tasks take time: downloading data, reading a file, waiting for a timer. JavaScript does not stop and wait; it starts the task and carries on, then handles the result when it arrives. This is **asynchronous** code. In this lesson your to-do app loads a starter list from a JSON file using `fetch`.',
            },
            { kind: 'h', text: 'Promises' },
            {
              kind: 'p',
              text: 'An asynchronous function returns a **promise**: an object representing a value that will be ready later. A promise is **pending**, then either **fulfilled** with a value or **rejected** with an error. `fetch(url)` returns a promise for a `Response`.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `fetch('starter-todos.json')
  .then((response) => response.json())
  .then((data) => console.log(data))
  .catch((error) => console.error('Failed:', error));`,
              caption: 'The older `.then` style. It works, but chains get hard to read.',
            },
            { kind: 'h', text: 'async and await' },
            {
              kind: 'p',
              text: 'Inside a function marked `async`, you can write `await` before a promise. The function pauses at that line until the promise settles, while the rest of the page keeps running. The code reads top to bottom like normal code. In ES modules you can also use `await` at the top level of the file.',
            },
            {
              kind: 'code',
              lang: 'json',
              code: `[
  { "id": 1, "text": "Read the async lesson", "done": false },
  { "id": 2, "text": "Try fetch in the console", "done": false }
]`,
              caption: 'starter-todos.json, next to index.html.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `async function loadStarterTodos() {
  const response = await fetch('starter-todos.json');
  if (!response.ok) {
    throw new Error(\`HTTP \${response.status}\`);
  }
  return response.json();
}

try {
  todos = await loadStarterTodos();
  render();
} catch (error) {
  count.textContent = 'Could not load your to-dos. Please refresh to try again.';
  console.error(error);
}`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: '`fetch` only rejects on network failures. A 404 or 500 response still fulfills the promise. Always check `response.ok` (true for status 200–299) and throw yourself if it is false.',
            },
            { kind: 'h', text: 'Sending data' },
            {
              kind: 'p',
              text: 'To send data to an API, pass an options object with the method, headers and a body. JSON bodies must be turned into a string with `JSON.stringify`.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `async function saveTodo(todo) {
  const response = await fetch('/api/todos', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(todo),
  });
  if (!response.ok) throw new Error(\`HTTP \${response.status}\`);
  return response.json();
}`,
              caption:
                'This needs a server that accepts the request; `/api/todos` is a placeholder for your own backend.',
            },
            { kind: 'h', text: 'Running tasks together and showing state' },
            {
              kind: 'list',
              items: [
                '`await Promise.all([a(), b()])` runs several requests at the same time and waits for all of them.',
                'Show a loading message before you await, and replace it with the result or an error message after.',
                'Disable a submit button while its request is running so it cannot be sent twice.',
                'Requests to another domain are subject to CORS: that server must allow your site, or the browser blocks the response.',
              ],
            },
            {
              kind: 'code',
              lang: 'js',
              code: `count.textContent = 'Loading…';
const [todosData, tipsData] = await Promise.all([
  fetch('starter-todos.json').then((r) => r.json()),
  fetch('tips.json').then((r) => r.json()),
]);`,
            },
            {
              kind: 'p',
              text: 'The "Promises, async/await" chapter of [The Modern JavaScript Tutorial](https://javascript.info/) explains the event loop that makes all of this work, if you want to see under the hood.',
            },
            { kind: 'h', text: 'Timeouts and retries' },
            {
              kind: 'p',
              text: 'A request on a bad connection can hang for a long time. `AbortSignal.timeout(ms)` gives you a signal that cancels the request after a delay. When the request is aborted, `fetch` rejects with an error you can catch.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `async function getJson(url, { retries = 2 } = {}) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!response.ok) throw new Error(\`HTTP \${response.status}\`);
      return await response.json();
    } catch (error) {
      if (attempt >= retries) throw error;
      // wait a little longer each time: 500ms, 1000ms, ...
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
}`,
            },
            {
              kind: 'list',
              items: [
                'Only retry requests that are safe to repeat, like loading data. Retrying a payment or a "create" request could do it twice.',
                'Do not retry forever; give up after a few attempts and show a clear message.',
                'An `AbortController` lets you cancel a request yourself, for example when the user leaves the page section. You will use one in the TypeScript module.',
              ],
            },
          ],
          takeaways: [
            'Asynchronous work returns promises that later fulfill or reject.',
            '`async`/`await` lets you write asynchronous code that reads top to bottom.',
            'Wrap awaits in `try`/`catch` and always check `response.ok`.',
            'Use `Promise.all` to run independent requests in parallel.',
          ],
          exercise: {
            title: 'Load starter to-dos',
            steps: [
              'Create `starter-todos.json` with three items and serve the folder locally.',
              'Write `loadStarterTodos` with `async`/`await` and a `response.ok` check.',
              'Show "Loading…" before the request and render the list after.',
              'Rename the JSON file temporarily to cause a 404 and check that your error message appears.',
              'Use the Network tab in developer tools to see the request and its status code.',
            ],
          },
          quiz: [
            {
              question: 'A `fetch` call gets a 404 response. What happens by default?',
              options: [
                'The promise rejects and `catch` runs.',
                'The promise fulfills with a response whose `ok` is `false`.',
                'The browser shows an error page.',
              ],
              answer: 1,
              explain: '`fetch` rejects only on network errors; you must check `response.ok` for HTTP errors.',
            },
            {
              question: 'Where can you use `await`?',
              options: [
                'Anywhere in any script.',
                'Only inside loops.',
                'Only inside `try` blocks.',
                'Inside `async` functions, or at the top level of an ES module.',
              ],
              answer: 3,
              explain: '`await` works in `async` functions and at the top level of modules.',
            },
          ],
        },
        {
          title: 'Local storage',
          minutes: 20,
          summary:
            'Save data in the browser with `localStorage` so your to-do list survives a page reload, and learn its limits.',
          body: [
            {
              kind: 'p',
              text: "Right now your to-dos disappear when you refresh the page, because they only live in memory. The **Web Storage API** gives every site a small key-value store in the browser. `localStorage` keeps data until it is cleared; `sessionStorage` keeps it only while the tab is open. With a few lines your list will remember itself, completing this module's project.",
            },
            { kind: 'h', text: 'The API' },
            {
              kind: 'code',
              lang: 'js',
              code: `localStorage.setItem('theme', 'dark');
localStorage.getItem('theme');      // 'dark'
localStorage.getItem('missing');    // null
localStorage.removeItem('theme');
localStorage.clear();               // removes everything for this site`,
            },
            {
              kind: 'p',
              text: 'Storage only holds **strings**. To store arrays or objects, convert them to JSON with `JSON.stringify` when saving and back with `JSON.parse` when loading.',
            },
            { kind: 'h', text: 'Saving the to-do list' },
            {
              kind: 'code',
              lang: 'js',
              code: `const STORAGE_KEY = 'todos-v1';

function loadTodos() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (saved === null) return null;
  try {
    return JSON.parse(saved);
  } catch {
    return null; // corrupted data: start fresh
  }
}

function saveTodos() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

// On start: saved data wins, otherwise fall back to the starter file
todos = loadTodos() ?? (await loadStarterTodos());
render();`,
            },
            {
              kind: 'p',
              text: 'Where should you call `saveTodos()`? The simplest reliable answer is at the end of `render()`, because every change already ends with a render. That way you cannot forget to save after a new action.',
            },
            {
              kind: 'code',
              lang: 'js',
              code: `function render() {
  // ...build the list as before...
  saveTodos();
}`,
            },
            { kind: 'h', text: 'Limits and good practice' },
            {
              kind: 'table',
              head: ['Fact', 'What it means for you'],
              rows: [
                ['Per origin', 'Each scheme + domain + port has its own storage; other sites cannot read yours.'],
                ['Small quota', 'Browsers allow only a few megabytes. Fine for settings and lists, not for files.'],
                ['Synchronous', 'Reads and writes block the page briefly; keep the data small.'],
                ['Per browser and device', "Data does not sync to the user's phone or another browser."],
                ['Can be cleared', 'Users and browsers can delete it at any time; never treat it as a backup.'],
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'Any script running on your page can read `localStorage`. Do not store passwords, access tokens or other secrets there.',
            },
            {
              kind: 'list',
              items: [
                'Put a version in your key (`todos-v1`). If you change the data shape later, use a new key or migrate the old data.',
                'Wrap `JSON.parse` in `try`/`catch`; one bad value should not break your whole app.',
                'The `storage` event fires in **other** tabs of the same site when storage changes, so you can keep tabs in sync.',
              ],
            },
            {
              kind: 'code',
              lang: 'js',
              code: `window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY) {
    todos = loadTodos() ?? [];
    render();
  }
});`,
              caption: 'Open the app in two tabs and watch changes appear in both.',
            },
            { kind: 'h', text: 'Other places to keep data' },
            {
              kind: 'p',
              text: '`localStorage` is the simplest option, but not the only one. Knowing the alternatives helps you choose when your app grows.',
            },
            {
              kind: 'table',
              head: ['Option', 'Good for', 'Watch out'],
              rows: [
                [
                  '`sessionStorage`',
                  'Temporary data for one tab, such as a half-filled form.',
                  'Gone when the tab closes.',
                ],
                [
                  'Cookies',
                  'Small values the server must see, such as a login session.',
                  'Sent with every request to the server.',
                ],
                ['IndexedDB', 'Larger structured data and files, offline apps.', 'More complex, asynchronous API.'],
                ['A server database', 'Data that must sync across devices or users.', 'Needs a backend and accounts.'],
              ],
            },
            {
              kind: 'p',
              text: 'For the to-do list, `localStorage` is exactly right: small data, one person, one browser. If you later want your list on your phone too, that is the moment to add a backend.',
            },
          ],
          takeaways: [
            '`localStorage` stores strings per site and keeps them across reloads.',
            'Use `JSON.stringify` to save and `JSON.parse` (in `try`/`catch`) to load.',
            'Saving at the end of `render()` means every change is persisted.',
            'Storage is small, per device and readable by your scripts: never store secrets.',
          ],
          exercise: {
            title: 'A to-do list that remembers (module project)',
            steps: [
              'Add `loadTodos` and `saveTodos` and call `saveTodos` from `render`.',
              'Reload the page and confirm your list, including ticked items, is still there.',
              'Find the stored value in developer tools (Application or Storage tab) and read the JSON.',
              'Add a filter (All / Active / Done) and remember the chosen filter in storage too.',
              'Add the `storage` listener and test with two tabs. Your remembering to-do list is the module project.',
            ],
          },
          quiz: [
            {
              question:
                "What does `localStorage.getItem('todos')` return when you saved an array with `setItem('todos', JSON.stringify(arr))`?",
              options: ['The array', 'A JSON string', 'An object with an `items` key'],
              answer: 1,
              explain: 'Storage only holds strings, so you get the JSON string back and must `JSON.parse` it.',
            },
            {
              question: 'Which of these is a bad thing to keep in `localStorage`?',
              options: ['A theme setting', "A user's draft note", 'A to-do list', 'An access token for an account'],
              answer: 3,
              explain: 'Any script on the page can read `localStorage`, so it is not a safe place for secrets.',
            },
          ],
        },
      ],
    },
    // Module 3: React
    {
      lessons: [
        {
          title: 'Components and props',
          minutes: 30,
          summary:
            'Create a React project with Vite, write function components with JSX, and pass data to them with props.',
          body: [
            {
              kind: 'p',
              text: 'In the to-do app you kept data in an array and wrote a `render` function that rebuilt the page. **React** is a library built on that idea: you describe what the UI should look like for the current data, and React updates the DOM for you. In this module you will build a searchable book list.',
            },
            { kind: 'h', text: 'Starting a project' },
            {
              kind: 'p',
              text: 'Vite creates a ready-to-run React project. You need Node.js installed.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `npm create vite@latest book-list -- --template react
cd book-list
npm install
npm run dev`,
              caption: 'Open the local address it prints. Edits to files in src/ appear instantly.',
            },
            { kind: 'h', text: 'Components and JSX' },
            {
              kind: 'p',
              text: 'A **component** is a JavaScript function whose name starts with a capital letter and that returns **JSX**: HTML-like syntax inside JavaScript. Components let you split the UI into reusable pieces.',
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `// src/App.jsx
export default function App() {
  return (
    <main className="app">
      <h1>My books</h1>
      <p>Books I have read and want to read.</p>
    </main>
  );
}`,
            },
            {
              kind: 'list',
              items: [
                'A component returns one root element. Use a fragment `<>...</>` to group elements without an extra wrapper.',
                'Use `className` instead of `class`, and `htmlFor` instead of `for`.',
                'Every tag must be closed, including void elements: `<img />`, `<input />`.',
                'Curly braces `{ }` insert any JavaScript expression: `<p>{books.length} books</p>`.',
              ],
            },
            { kind: 'h', text: 'Props' },
            {
              kind: 'p',
              text: '**Props** are the inputs of a component, passed like HTML attributes. The component receives them as one object, which you usually destructure in the parameter list. Props are read-only: a component must never change its own props.',
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `// src/BookCard.jsx
export function BookCard({ title, author, year, read = false }) {
  return (
    <article className="book-card">
      <h2>{title}</h2>
      <p>
        {author} · {year}
      </p>
      {read && <span className="badge">Read</span>}
    </article>
  );
}`,
              caption: '`read = false` is a default value; `{read && ...}` renders the badge only when true.',
            },
            { kind: 'h', text: 'Rendering lists' },
            {
              kind: 'p',
              text: 'To show an array, `map` it to JSX. Give each item a `key` prop that is unique and stable among its siblings, such as an id from your data. React uses keys to match items between renders. Do not use the array index as a key if items can be reordered, added or removed.',
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `// src/App.jsx
import { BookCard } from './BookCard.jsx';

const books = [
  { id: 'b1', title: 'The Hobbit', author: 'J. R. R. Tolkien', year: 1937, read: true },
  { id: 'b2', title: 'Dune', author: 'Frank Herbert', year: 1965, read: false },
  { id: 'b3', title: 'Frankenstein', author: 'Mary Shelley', year: 1818, read: true },
];

export default function App() {
  return (
    <main className="app">
      <h1>My books</h1>
      <div className="book-grid">
        {books.map((book) => (
          <BookCard key={book.id} title={book.title} author={book.author} year={book.year} read={book.read} />
        ))}
      </div>
    </main>
  );
}`,
            },
            {
              kind: 'p',
              text: "You can also pass JSX between a component's tags; it arrives as the special `children` prop. This is how layout components like a `Card` or `Page` wrap other content.",
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `function Section({ title, children }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

// <Section title="Favorites"><BookCard ... /></Section>`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'The official [Learn React](https://react.dev/learn) guide is excellent and up to date. Its "Describing the UI" chapter matches this lesson.',
            },
            { kind: 'h', text: 'Conditional rendering' },
            {
              kind: 'p',
              text: 'Components often show different things depending on data. Because JSX is JavaScript, you use ordinary JavaScript to decide: an `if` with an early return, the ternary operator `? :`, or `&&`.',
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `function BookList({ books }) {
  if (books.length === 0) {
    return <p>No books yet. Add your first one!</p>;
  }

  return (
    <ul>
      {books.map((book) => (
        <li key={book.id}>
          {book.title} {book.read ? '✓' : '(to read)'}
        </li>
      ))}
    </ul>
  );
}

// Careful: if count is 0, this renders "0" on the page
{count && <p>{count} books</p>}
// Safer:
{count > 0 && <p>{count} books</p>}`,
            },
            {
              kind: 'p',
              text: "Returning `null` from a component renders nothing. Keep components small: when a component's JSX gets longer than a screen, look for a piece you can extract into its own component with a clear name.",
            },
          ],
          takeaways: [
            'Components are capitalized functions that return JSX.',
            'JSX uses `className`, closes every tag, and inserts expressions with `{ }`.',
            'Props pass read-only data into components; `children` passes nested JSX.',
            'When rendering lists with `map`, give each item a stable, unique `key`.',
          ],
          exercise: {
            title: 'Show a static book list',
            steps: [
              'Create the project with Vite and start the dev server.',
              'Create `BookCard.jsx` with `title`, `author`, `year` and `read` props.',
              'Put an array of at least six books in `App.jsx` and render them with `map` and `key`.',
              'Add simple CSS so the cards sit in a responsive grid (reuse your Grid skills).',
              'Make a `Section` component and split the list into "Read" and "To read" using `filter`.',
            ],
          },
          quiz: [
            {
              question: 'Which attribute sets a CSS class in JSX?',
              options: ['`class`', '`className`', '`cssClass`', '`styleName`'],
              answer: 1,
              explain: 'JSX uses `className` because `class` is a reserved word in JavaScript.',
            },
            {
              question: 'What makes a good `key` when rendering a list of books?',
              options: ['The array index', 'A random number generated each render', 'A stable unique id from the data'],
              answer: 2,
              explain:
                'Keys must stay the same for the same item across renders; a data id does, random numbers and shifting indexes do not.',
            },
          ],
        },
        {
          title: 'State',
          minutes: 30,
          summary:
            'Make components remember and change data with `useState`, handle events, build controlled inputs and add search to your book list.',
          body: [
            {
              kind: 'p',
              text: 'Props come from the parent. **State** is data a component owns and can change: the text in a search box, whether a menu is open, the list of books. When state changes, React calls your component again and updates the screen to match. You no longer write `render()` by hand.',
            },
            { kind: 'h', text: 'useState' },
            {
              kind: 'p',
              text: '`useState` is a **Hook**: a special function you call at the top level of a component. It returns the current value and a function to change it.',
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `import { useState } from 'react';

function ReadToggle() {
  const [read, setRead] = useState(false);

  return (
    <button type="button" onClick={() => setRead(!read)}>
      {read ? 'Read ✓' : 'Mark as read'}
    </button>
  );
}`,
            },
            {
              kind: 'list',
              items: [
                'Call Hooks only at the top level of a component, never inside conditions or loops.',
                'Event handlers are passed as functions: `onClick={handleClick}`, not `onClick={handleClick()}`.',
                'Setting state does not change the variable immediately; the new value appears on the next render.',
                'When the new value depends on the old one, pass a function: `setCount((c) => c + 1)`.',
              ],
            },
            { kind: 'h', text: 'Never mutate state' },
            {
              kind: 'p',
              text: 'React decides whether to re-render by checking if you gave it a **new** value. If you change an array or object in place, React may not notice. Create new arrays and objects instead, exactly like you did in the to-do app with `map`, `filter` and spread.',
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `const [books, setBooks] = useState(initialBooks);

// Wrong: mutates the existing array
// books.push(newBook); setBooks(books);

// Right: new arrays and objects
setBooks([...books, newBook]);
setBooks(books.filter((b) => b.id !== id));
setBooks(books.map((b) => (b.id === id ? { ...b, read: !b.read } : b)));`,
            },
            { kind: 'h', text: 'Controlled inputs and search' },
            {
              kind: 'p',
              text: 'A **controlled input** takes its `value` from state and updates state in `onChange`. React state is then the single source of truth. Anything you can calculate from existing state or props, like the filtered list, should be calculated during render, not stored in another state variable.',
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `import { useState } from 'react';
import { BookCard } from './BookCard.jsx';
import { initialBooks } from './books.js';

export default function App() {
  const [books, setBooks] = useState(initialBooks);
  const [query, setQuery] = useState('');

  const visible = books.filter((book) =>
    \`\${book.title} \${book.author}\`.toLowerCase().includes(query.trim().toLowerCase()),
  );

  function toggleRead(id) {
    setBooks(books.map((b) => (b.id === id ? { ...b, read: !b.read } : b)));
  }

  return (
    <main className="app">
      <h1>My books</h1>
      <label htmlFor="search">Search</label>
      <input id="search" type="search" value={query} onChange={(e) => setQuery(e.target.value)} />
      <p>
        {visible.length} of {books.length} books
      </p>
      <div className="book-grid">
        {visible.map((book) => (
          <BookCard key={book.id} {...book} onToggle={() => toggleRead(book.id)} />
        ))}
      </div>
    </main>
  );
}`,
              caption: '`{...book}` spreads every property of the book as a prop.',
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `export function BookCard({ title, author, year, read, onToggle }) {
  return (
    <article className="book-card">
      <h2>{title}</h2>
      <p>
        {author} · {year}
      </p>
      <button type="button" onClick={onToggle}>
        {read ? 'Read ✓' : 'Mark as read'}
      </button>
    </article>
  );
}`,
            },
            { kind: 'h', text: 'Lifting state up' },
            {
              kind: 'p',
              text: 'When two components need the same data, move the state to their closest common parent and pass it down as props, along with functions to change it (like `onToggle` above). Data flows down; events flow up. The "Managing State" chapter of [Learn React](https://react.dev/learn) covers this pattern in detail.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Install the React Developer Tools browser extension to inspect components, their props and their state live.',
            },
            { kind: 'h', text: 'Forms with several fields' },
            {
              kind: 'p',
              text: "For a form with several inputs, keep one state object and update the right field using the input's `name`. The computed key syntax `[name]: value` sets the property whose name is stored in a variable.",
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `const emptyBook = { title: '', author: '', year: '' };

function AddBookForm({ onAdd }) {
  const [form, setForm] = useState(emptyBook);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function handleSubmit(event) {
    event.preventDefault();
    onAdd({ ...form, id: crypto.randomUUID(), year: Number(form.year), read: false });
    setForm(emptyBook);
  }

  return (
    <form onSubmit={handleSubmit}>
      <label htmlFor="title">Title</label>
      <input id="title" name="title" value={form.title} onChange={handleChange} required />
      <label htmlFor="author">Author</label>
      <input id="author" name="author" value={form.author} onChange={handleChange} required />
      <label htmlFor="year">Year</label>
      <input id="year" name="year" type="number" value={form.year} onChange={handleChange} />
      <button type="submit">Add book</button>
    </form>
  );
}`,
            },
            {
              kind: 'p',
              text: 'In the parent, `onAdd` is a function that calls `setBooks((prev) => [...prev, book])`. The form owns its draft; the list owns the books.',
            },
          ],
          takeaways: [
            '`useState` gives a component a value it remembers and a setter that triggers a re-render.',
            'Never mutate state; create new arrays and objects.',
            'Controlled inputs read `value` from state and update it in `onChange`.',
            'Derive values like filtered lists during render instead of storing them in extra state.',
            'Share state by lifting it to the closest common parent.',
          ],
          exercise: {
            title: 'Add search and toggles to the book list',
            steps: [
              'Move your books array into `books.js` and export it as `initialBooks`.',
              'Store the books in state in `App` and add the controlled search input.',
              'Pass an `onToggle` callback to `BookCard` and flip the `read` flag immutably.',
              'Add a select to filter by All / Read / To read, and combine it with the search.',
              'Add a small form that adds a new book to the list (use `crypto.randomUUID()` for the id).',
            ],
          },
          quiz: [
            {
              question: 'Which code correctly adds a book to state?',
              options: [
                '`books.push(book)`',
                '`setBooks(books.push(book))`',
                '`setBooks([...books, book])`',
                '`books = [...books, book]`',
              ],
              answer: 2,
              explain:
                'You must call the setter with a new array; mutating or reassigning the variable does not update React.',
            },
            {
              question: 'You have `books` and `query` in state. How should you get the filtered list?',
              options: [
                'Calculate it during render from `books` and `query`.',
                'Store it in a third state variable and update it in an effect.',
                'Change `books` itself every time `query` changes.',
              ],
              answer: 0,
              explain:
                'Anything you can compute from existing state should be computed during render, so it never gets out of sync.',
            },
          ],
        },
        {
          title: 'Effects and data fetching',
          minutes: 30,
          summary:
            'Synchronize components with things outside React using `useEffect`, load data with loading and error states, and avoid common effect mistakes.',
          body: [
            {
              kind: 'p',
              text: 'Rendering should be pure: given the same props and state, a component returns the same JSX and changes nothing else. But sometimes you must talk to the outside world: fetch data, set a timer, save to `localStorage`, subscribe to an event. **Effects** run that code **after** React has updated the screen.',
            },
            { kind: 'h', text: 'useEffect basics' },
            {
              kind: 'code',
              lang: 'jsx',
              code: `import { useEffect, useState } from 'react';

function useStoredBooks(initial) {
  const [books, setBooks] = useState(() => {
    const saved = localStorage.getItem('books-v1');
    return saved ? JSON.parse(saved) : initial;
  });

  useEffect(() => {
    localStorage.setItem('books-v1', JSON.stringify(books));
  }, [books]);

  return [books, setBooks];
}`,
              caption:
                'A custom Hook: saves books whenever they change. `useState(() => ...)` reads storage only once.',
            },
            {
              kind: 'p',
              text: 'The second argument is the **dependency array**. React runs the effect after the first render and again whenever any dependency changed.',
            },
            {
              kind: 'table',
              head: ['Dependencies', 'Effect runs'],
              rows: [
                ['`[books]`', 'After the first render and whenever `books` changes.'],
                ['`[]`', 'Only after the first render (mount).'],
                ['Left out', 'After every render. Rarely what you want.'],
              ],
            },
            {
              kind: 'p',
              text: 'An effect can return a **cleanup** function. React calls it before running the effect again and when the component is removed. Use it to clear timers, remove listeners or ignore stale results.',
            },
            { kind: 'h', text: 'Fetching data' },
            {
              kind: 'p',
              text: 'Put `books.json` in the `public/` folder of your Vite project so it is served at `/books.json`. Then fetch it in an effect, tracking three states: loading, error and data.',
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `import { useEffect, useState } from 'react';

export function useBooks() {
  const [books, setBooks] = useState([]);
  const [status, setStatus] = useState('loading'); // 'loading' | 'error' | 'ready'

  useEffect(() => {
    let ignore = false;

    async function load() {
      try {
        const response = await fetch('/books.json');
        if (!response.ok) throw new Error(\`HTTP \${response.status}\`);
        const data = await response.json();
        if (!ignore) {
          setBooks(data);
          setStatus('ready');
        }
      } catch {
        if (!ignore) setStatus('error');
      }
    }

    load();
    return () => {
      ignore = true;
    };
  }, []);

  return { books, setBooks, status };
}`,
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `export default function App() {
  const { books, status } = useBooks();

  if (status === 'loading') return <p>Loading books…</p>;
  if (status === 'error') return <p role="alert">Could not load books. Please try again.</p>;

  return <BookList books={books} />;
}`,
            },
            {
              kind: 'note',
              tone: 'tip',
              text: "In development, React's Strict Mode mounts components twice to help you find effects without proper cleanup. Seeing your fetch run twice in development is expected; the `ignore` flag keeps the result correct.",
            },
            { kind: 'h', text: 'You might not need an effect' },
            {
              kind: 'list',
              items: [
                'Do not use an effect to compute values from state or props; calculate them during render.',
                'Do not use an effect to respond to a click; put that code in the event handler.',
                'Do use effects to synchronize with external systems: network, storage, timers, browser APIs.',
                "In larger apps, a data library such as TanStack Query or a framework's data loading handles caching and race conditions for you.",
              ],
            },
            {
              kind: 'p',
              text: 'The [Learn React](https://react.dev/learn) section "Escape Hatches" has a page called "You Might Not Need an Effect" that is worth reading twice.',
            },
            { kind: 'h', text: 'Timers and subscriptions need cleanup' },
            {
              kind: 'p',
              text: 'Whenever an effect starts something that keeps running, its cleanup must stop it. Otherwise each re-render or remount adds another timer or listener, and they pile up.',
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `function useOnlineStatus() {
  const [online, setOnline] = useState(navigator.onLine);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);

  return online;
}

function Clock() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  return <p>{now.toLocaleTimeString('en-US')}</p>;
}`,
            },
            {
              kind: 'p',
              text: 'Notice the pattern: set up in the effect body, tear down in the returned function, using the same references. Extracting effects into custom Hooks like `useOnlineStatus` keeps components short and makes the logic reusable.',
            },
          ],
          takeaways: [
            'Effects run after render to sync with systems outside React.',
            'The dependency array controls when an effect runs again.',
            'Return a cleanup function to undo or ignore work from a previous run.',
            'Model fetches with explicit loading, error and ready states.',
            'If no external system is involved, you probably do not need an effect.',
          ],
          exercise: {
            title: 'Load books from JSON',
            steps: [
              'Move your book data into `public/books.json`.',
              'Write the `useBooks` Hook and use it in `App` with loading and error messages.',
              'Rename the JSON file temporarily and check the error state appears.',
              'Save the read/unread flags to `localStorage` with an effect, and restore them on load.',
              'Look for any effect in your code that only computes data and replace it with a calculation during render.',
            ],
          },
          quiz: [
            {
              question: 'An effect has an empty dependency array `[]`. When does it run?',
              options: [
                'After every render',
                'Only after the component first mounts',
                'Never',
                'Only when props change',
              ],
              answer: 1,
              explain: 'With no dependencies, nothing can change, so it runs after mount (and its cleanup on unmount).',
            },
            {
              question: 'Why does the fetch effect use an `ignore` variable set in the cleanup?',
              options: [
                'To make the request faster.',
                'To cancel the HTTP request on the server.',
                'To avoid setting state from an outdated or abandoned request.',
              ],
              answer: 2,
              explain:
                'If the component unmounts or the effect re-runs, the old response arrives late; `ignore` stops it from overwriting newer state.',
            },
          ],
        },
        {
          title: 'Routing',
          minutes: 30,
          summary:
            'Give your React app multiple pages with React Router: routes, links, URL parameters and a not-found page.',
          body: [
            {
              kind: 'p',
              text: 'A single-page app (SPA) loads one HTML file and then swaps content with JavaScript. Visitors still expect real URLs: a link to share, a working Back button, a page per book. A **router** maps URLs to components. React itself has no router; the most widely used library is **React Router**.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `npm install react-router`,
            },
            { kind: 'h', text: 'Defining routes' },
            {
              kind: 'p',
              text: 'Wrap your app in `BrowserRouter`, then list `Route`s inside `Routes`. Each route has a `path` and an `element`. A path segment starting with a colon, like `:id`, is a **URL parameter**. The `*` path matches anything not matched before, which is perfect for a "not found" page.',
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `// src/main.jsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router';
import { Layout } from './Layout.jsx';
import { BookListPage } from './BookListPage.jsx';
import { BookPage } from './BookPage.jsx';
import { AboutPage } from './AboutPage.jsx';
import { NotFound } from './NotFound.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<BookListPage />} />
          <Route path="books/:id" element={<BookPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </StrictMode>,
);`,
            },
            { kind: 'h', text: 'Layouts and links' },
            {
              kind: 'p',
              text: 'A parent route without a path can act as a **layout**: it renders shared parts like the header and an `<Outlet />` where the child route appears. Use `Link` (or `NavLink`, which knows when it is active) instead of `<a>` for internal links, so the router changes the page without a full reload.',
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `// src/Layout.jsx
import { NavLink, Outlet } from 'react-router';

export function Layout() {
  return (
    <>
      <header className="site-header">
        <NavLink to="/" end>
          Books
        </NavLink>
        <NavLink to="/about">About</NavLink>
      </header>
      <main>
        <Outlet />
      </main>
    </>
  );
}`,
            },
            {
              kind: 'p',
              text: '`NavLink` adds an `active` class to the link of the current page, so you can style it in CSS. The `end` prop stops `/` from counting as active on every page.',
            },
            { kind: 'h', text: 'Reading URL parameters' },
            {
              kind: 'code',
              lang: 'jsx',
              code: `// src/BookPage.jsx
import { Link, useParams } from 'react-router';
import { useBooks } from './useBooks.js';

export function BookPage() {
  const { id } = useParams();
  const { books, status } = useBooks();

  if (status === 'loading') return <p>Loading…</p>;
  const book = books.find((b) => b.id === id);
  if (!book) return <p>No book with that id. <Link to="/">Back to the list</Link></p>;

  return (
    <article>
      <h1>{book.title}</h1>
      <p>
        {book.author}, {book.year}
      </p>
      <Link to="/">← All books</Link>
    </article>
  );
}`,
            },
            {
              kind: 'p',
              text: "On the list page, wrap each card title in a `Link` whose `to` is the book's path, such as `/books/b2` (build it from `book.id` with a template literal). The `useNavigate` Hook lets you change pages from code, for example after submitting a form: `const navigate = useNavigate(); navigate('/');`.",
            },
            {
              kind: 'table',
              head: ['Tool', 'Use it for'],
              rows: [
                ['`Link` / `NavLink`', 'Internal navigation links.'],
                ['`useParams()`', 'Reading `:id` style values from the URL.'],
                ['`useSearchParams()`', 'Reading and setting `?q=...` query strings, such as a search term.'],
                ['`useNavigate()`', 'Navigating from code.'],
              ],
            },
            {
              kind: 'note',
              tone: 'warning',
              text: 'When you deploy an SPA, the server must return `index.html` for every path (a "fallback" or "rewrite" rule), otherwise refreshing `/books/b2` gives a 404. Static hosts document how to set this up.',
            },
            { kind: 'h', text: 'Keeping search in the URL' },
            {
              kind: 'p',
              text: 'If the search term lives only in state, it is lost on refresh and cannot be shared. Store it in the query string instead with `useSearchParams`. It works like `useState`, but the value is part of the URL: `/?q=dune`.',
            },
            {
              kind: 'code',
              lang: 'jsx',
              code: `import { useSearchParams } from 'react-router';

export function BookListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const query = searchParams.get('q') ?? '';
  const { books } = useBooks();

  const visible = books.filter((b) => b.title.toLowerCase().includes(query.toLowerCase()));

  return (
    <>
      <label htmlFor="search">Search</label>
      <input
        id="search"
        type="search"
        value={query}
        onChange={(e) => setSearchParams(e.target.value ? { q: e.target.value } : {}, { replace: true })}
      />
      <BookList books={visible} />
    </>
  );
}`,
            },
            {
              kind: 'p',
              text: 'The `replace: true` option updates the current history entry instead of adding one per keystroke, so the Back button still takes the visitor to the previous page, not the previous letter.',
            },
          ],
          takeaways: [
            'A router maps URLs to components so an SPA gets real, shareable URLs.',
            'Use a pathless layout route with `<Outlet />` for shared headers.',
            'Use `Link`/`NavLink` for internal links, not plain `<a>`.',
            '`useParams` reads URL parameters; `*` catches unknown paths.',
          ],
          exercise: {
            title: 'A searchable book list with pages (module project)',
            steps: [
              'Install React Router and set up routes for the list, a book page, an about page and a not-found page.',
              'Create the `Layout` with `NavLink`s and style the `active` class.',
              'Link each book card to `/books/:id` and build the detail page with `useParams`.',
              'Store the search term in the URL with `useSearchParams` so a search can be shared as a link.',
              'Check that the Back button works and that an unknown URL shows your not-found page. This is your module project.',
            ],
          },
          quiz: [
            {
              question: 'For the route `books/:id`, how do you read `id` inside the page component?',
              options: ['`props.id`', '`useParams().id`', '`window.id`', "`useState('id')`"],
              answer: 1,
              explain: "`useParams` returns an object with the current route's URL parameters.",
            },
            {
              question: 'Why use `<Link>` instead of `<a href>` for internal pages?',
              options: [
                'Links are required for SEO.',
                '`<a>` does not work in React.',
                'It changes the URL without reloading the whole app.',
              ],
              answer: 2,
              explain: '`Link` updates the URL through the router, keeping app state and avoiding a full page load.',
            },
          ],
        },
      ],
    },
    // Module 4: TypeScript
    {
      lessons: [
        {
          title: 'Types and interfaces',
          minutes: 30,
          summary:
            'Learn why TypeScript exists, how to annotate values and functions, and how to describe your data with types, interfaces and unions.',
          body: [
            {
              kind: 'p',
              text: '**TypeScript** is JavaScript with types. You describe what kind of values your code expects, and the TypeScript compiler checks your code **before** it runs: a misspelled property, a missing argument or a possible `undefined` becomes an error in your editor instead of a bug in production. TypeScript compiles to plain JavaScript, so it runs anywhere JavaScript does.',
            },
            { kind: 'h', text: 'Basic annotations' },
            {
              kind: 'code',
              lang: 'ts',
              code: `let title: string = 'Dune';
let year: number = 1965;
let read: boolean = false;
const tags: string[] = ['sci-fi', 'classic'];

function describe(title: string, year: number): string {
  return \`\${title} (\${year})\`;
}

describe('Dune', '1965'); // Error: '1965' is a string, not a number`,
            },
            {
              kind: 'p',
              text: 'You rarely need to annotate everything. TypeScript **infers** types from values: `const year = 1965` is already a number. Annotate function parameters and the shapes of your data; let inference do the rest.',
            },
            { kind: 'h', text: 'Describing objects' },
            {
              kind: 'p',
              text: 'Use an `interface` or a `type` alias to name an object shape. Both work for objects; many teams pick one style and stay consistent. `?` marks an optional property and `readonly` prevents reassignment.',
            },
            {
              kind: 'code',
              lang: 'ts',
              code: `interface Book {
  readonly id: string;
  title: string;
  author: string;
  year: number;
  read: boolean;
  rating?: number; // optional: may be undefined
}

const dune: Book = { id: 'b2', title: 'Dune', author: 'Frank Herbert', year: 1965, read: false };

function average(books: Book[]): number {
  const rated = books.filter((b) => b.rating !== undefined);
  if (rated.length === 0) return 0;
  return rated.reduce((sum, b) => sum + (b.rating ?? 0), 0) / rated.length;
}`,
            },
            { kind: 'h', text: 'Unions and narrowing' },
            {
              kind: 'p',
              text: 'A **union** type says a value is one of several types. A union of string literals is a neat way to model a fixed set of options. TypeScript then **narrows** the type when you check it with `if`, `typeof` or `switch`.',
            },
            {
              kind: 'code',
              lang: 'ts',
              code: `type Filter = 'all' | 'read' | 'unread';

function matches(book: Book, filter: Filter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'read':
      return book.read;
    case 'unread':
      return !book.read;
  }
}

matches(dune, 'done'); // Error: '"done"' is not assignable to type 'Filter'

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; books: Book[] };

function label(state: LoadState): string {
  if (state.status === 'ready') {
    return \`\${state.books.length} books\`; // TypeScript knows books exists here
  }
  return state.status === 'error' ? state.message : 'Loading…';
}`,
              caption: '`LoadState` is a discriminated union: the `status` field tells TypeScript which shape it is.',
            },
            {
              kind: 'table',
              head: ['Type', 'Meaning'],
              rows: [
                ['`unknown`', 'Could be anything; you must check before using it. Safe.'],
                ['`any`', 'Turns type checking off. Avoid it.'],
                ['`T | undefined`', 'A value that might be missing.'],
                ['`Record<string, number>`', 'An object with string keys and number values.'],
                ['`Array<T>` or `T[]`', 'An array of `T`.'],
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'Turn on `"strict": true` in `tsconfig.json`. It enables the checks that catch the most bugs, especially around `null` and `undefined`. The [TypeScript Handbook](https://www.typescriptlang.org/docs/handbook/intro.html) explains each option.',
            },
            { kind: 'h', text: 'Generics and utility types' },
            {
              kind: 'p',
              text: 'Some functions work with any type but should keep track of **which** one. **Generics** are type parameters, written in angle brackets. You have already used one: `Array<Book>`.',
            },
            {
              kind: 'code',
              lang: 'ts',
              code: `function first<T>(items: T[]): T | undefined {
  return items[0];
}

const b = first([dune]);      // type: Book | undefined
const n = first([1, 2, 3]);   // type: number | undefined

// Built-in utility types build new types from existing ones
type BookDraft = Omit<Book, 'id'>;                 // everything except id
type BookUpdate = Partial<Book>;                   // every property optional
type BookSummary = Pick<Book, 'title' | 'author'>; // only these two

function updateBook(book: Book, changes: Partial<Omit<Book, 'id'>>): Book {
  return { ...book, ...changes };
}`,
            },
            {
              kind: 'p',
              text: 'Utility types keep related types in sync: if you add a field to `Book`, `BookDraft` gets it automatically. The Handbook\'s "Generics" and "Utility Types" pages list the rest.',
            },
          ],
          takeaways: [
            'TypeScript checks your code before it runs and compiles to JavaScript.',
            'Annotate parameters and data shapes; let inference handle the rest.',
            'Describe objects with `interface` or `type`; `?` marks optional properties.',
            'Union types and narrowing model "one of these" values safely.',
            'Prefer `unknown` over `any`, and enable `strict` mode.',
          ],
          exercise: {
            title: 'Type your book data',
            steps: [
              'Create a scratch file `types.ts` and write the `Book` interface for your book list data.',
              'Write a `Filter` union and a typed `matches` function.',
              'Write the `LoadState` union and a function that turns it into a label.',
              'Deliberately pass a wrong value to each function and read the error messages in your editor.',
              'Try the examples in the TypeScript Playground linked from the Handbook if you have no editor set up.',
            ],
          },
          quiz: [
            {
              question: 'What does `rating?: number` mean in an interface?',
              options: [
                'The property may be missing, so its type is `number | undefined`.',
                'The property is a number or a string.',
                'The property cannot be changed.',
              ],
              answer: 0,
              explain: '`?` makes the property optional; reading it gives `number | undefined`.',
            },
            {
              question: 'Why prefer `unknown` over `any` for values you have not checked yet?',
              options: [
                '`unknown` is faster at runtime.',
                '`any` is not valid TypeScript.',
                '`unknown` makes you narrow the type before using it; `any` turns checks off.',
                'They are identical.',
              ],
              answer: 2,
              explain: 'Both accept any value, but `unknown` forces a check before use, keeping type safety.',
            },
          ],
        },
        {
          title: 'Typing React components',
          minutes: 30,
          summary:
            'Use TypeScript with React: typed props, state, events and children, and set up a React + TypeScript project with Vite.',
          body: [
            {
              kind: 'p',
              text: 'React and TypeScript work very well together. Typed props mean your editor autocompletes them and warns you when you forget one or pass the wrong kind. In this module you port your book list app to TypeScript; this lesson covers components.',
            },
            { kind: 'h', text: 'Project setup' },
            {
              kind: 'p',
              text: 'Start a new Vite project with the TypeScript template and copy your components across, renaming `.jsx` files to `.tsx` and `.js` files to `.ts`. Or add TypeScript to your existing project; starting fresh is usually simpler.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `npm create vite@latest book-list-ts -- --template react-ts
cd book-list-ts
npm install
npm install react-router
npm run dev`,
            },
            {
              kind: 'p',
              text: 'The template already enables `strict` mode. Vite only strips types while developing; to actually type-check, rely on your editor and on `npm run build`, which runs the TypeScript compiler first in this template.',
            },
            { kind: 'h', text: 'Typing props' },
            {
              kind: 'p',
              text: 'Describe props with a type and annotate the destructured parameter. Function props are typed with arrow syntax. Reusing the `Book` type from your data keeps everything in sync.',
            },
            {
              kind: 'code',
              lang: 'tsx',
              code: `// src/types.ts
export interface Book {
  id: string;
  title: string;
  author: string;
  year: number;
  read: boolean;
}`,
            },
            {
              kind: 'code',
              lang: 'tsx',
              code: `// src/BookCard.tsx
import { Link } from 'react-router';
import type { Book } from './types.ts';

type BookCardProps = {
  book: Book;
  onToggle: (id: string) => void;
  compact?: boolean;
};

export function BookCard({ book, onToggle, compact = false }: BookCardProps) {
  return (
    <article className={compact ? 'book-card compact' : 'book-card'}>
      <h2>
        <Link to={\`/books/\${book.id}\`}>{book.title}</Link>
      </h2>
      {!compact && (
        <p>
          {book.author} · {book.year}
        </p>
      )}
      <button type="button" onClick={() => onToggle(book.id)}>
        {book.read ? 'Read ✓' : 'Mark as read'}
      </button>
    </article>
  );
}`,
              caption: '`import type` imports only the type, which disappears from the compiled JavaScript.',
            },
            { kind: 'h', text: 'State, events and children' },
            {
              kind: 'p',
              text: '`useState` infers its type from the initial value. When the initial value does not tell the whole story, such as an empty array or `null`, pass the type explicitly.',
            },
            {
              kind: 'code',
              lang: 'tsx',
              code: `import { type ChangeEvent, type FormEvent, type ReactNode, useState } from 'react';
import type { Book } from './types.ts';

const [query, setQuery] = useState('');                  // inferred: string
const [books, setBooks] = useState<Book[]>([]);          // without <Book[]> it would be never[]
const [selected, setSelected] = useState<Book | null>(null);

function handleChange(event: ChangeEvent<HTMLInputElement>) {
  setQuery(event.target.value);
}

function handleSubmit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const data = new FormData(event.currentTarget);
  const title = String(data.get('title') ?? '');
  // ...
}

type SectionProps = { title: string; children: ReactNode };

function Section({ title, children }: SectionProps) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  );
}`,
              caption: 'Hooks are called inside a component in real code; they are shown together here for brevity.',
            },
            {
              kind: 'list',
              items: [
                'Inline handlers like `onChange={(e) => setQuery(e.target.value)}` need no annotation; the type is inferred from the JSX attribute.',
                '`ReactNode` is the type for anything React can render: elements, strings, numbers, arrays, `null`.',
                'Hover over any prop or Hook in your editor to see its type; that is often the fastest documentation.',
              ],
            },
            {
              kind: 'note',
              tone: 'tip',
              text: '[Learn React](https://react.dev/learn) has a page called "Using TypeScript" with more examples of typing Hooks such as `useReducer` and `useContext`.',
            },
            { kind: 'h', text: 'Typing custom Hooks and context' },
            {
              kind: 'p',
              text: 'Custom Hooks are plain functions, so you type their parameters and, when it helps readability, their return value. For **context**, a common safe pattern is to create it with `null` and provide a Hook that throws a clear error if it is used outside its provider.',
            },
            {
              kind: 'code',
              lang: 'tsx',
              code: `import { createContext, type ReactNode, useContext, useState } from 'react';
import type { Book } from './types.ts';

type BooksContextValue = {
  books: Book[];
  toggleRead: (id: string) => void;
};

const BooksContext = createContext<BooksContextValue | null>(null);

export function BooksProvider({ initial, children }: { initial: Book[]; children: ReactNode }) {
  const [books, setBooks] = useState<Book[]>(initial);
  const toggleRead = (id: string) =>
    setBooks((prev) => prev.map((b) => (b.id === id ? { ...b, read: !b.read } : b)));

  return <BooksContext value={{ books, toggleRead }}>{children}</BooksContext>;
}

export function useBooksContext(): BooksContextValue {
  const value = useContext(BooksContext);
  if (value === null) throw new Error('useBooksContext must be used inside <BooksProvider>');
  return value;
}`,
              caption:
                'Since React 19 you can render the context itself as the provider; older versions use `<BooksContext.Provider>`.',
            },
            {
              kind: 'p',
              text: 'Context is useful for data many components need, like the book list or the current theme. For data only one or two components use, plain props are simpler.',
            },
          ],
          takeaways: [
            'Use the Vite `react-ts` template; `.tsx` files hold JSX with types.',
            'Type props with a `type` or `interface` and annotate the destructured parameter.',
            'Give `useState` an explicit type for empty arrays and `null` initial values.',
            "Use `ReactNode` for `children` and React's event types for named handlers.",
          ],
          exercise: {
            title: 'Port your components',
            steps: [
              'Create the `react-ts` project and copy your CSS and components into it.',
              'Rename files to `.tsx`/`.ts` and create `types.ts` with the `Book` interface.',
              'Add a props type to every component and fix every red underline.',
              'Type all `useState` calls that start with `[]` or `null`.',
              'Run `npm run build` and fix any remaining type errors.',
            ],
          },
          quiz: [
            {
              question: 'What type does `useState([])` infer without a type argument?',
              options: ['`any[]`', '`Book[]`', '`never[]`', '`unknown`'],
              answer: 2,
              explain:
                'An empty array literal gives TypeScript nothing to infer from, so you get `never[]`; write `useState<Book[]>([])`.',
            },
            {
              question: "Which type is best for a component's `children` prop?",
              options: ['`ReactNode`', '`string`', '`HTMLElement`'],
              answer: 0,
              explain: '`ReactNode` covers everything React can render, including elements, text and `null`.',
            },
          ],
        },
        {
          title: 'Working with an API',
          minutes: 30,
          summary:
            'Fetch data from a real public API with TypeScript: type the response, validate what you receive, handle errors, and finish porting your app.',
          body: [
            {
              kind: 'p',
              text: 'Up to now your books came from a local JSON file. Real apps talk to APIs that you do not control. TypeScript cannot see what a server will send, so your job is to describe the data you **expect**, check it at the boundary, and handle failures gracefully. In this final lesson you search a public book catalog.',
            },
            { kind: 'h', text: 'Typing a response' },
            {
              kind: 'p',
              text: 'The Open Library project offers a free search endpoint that returns JSON without an API key. Look at a real response first (paste the URL into your browser), then write types for only the fields you use. Fields the API might leave out should be optional.',
            },
            {
              kind: 'code',
              lang: 'ts',
              code: `// src/api.ts
export interface SearchDoc {
  key: string; // e.g. "/works/OL45804W"
  title: string;
  author_name?: string[];
  first_publish_year?: number;
}

export interface SearchResponse {
  numFound: number;
  docs: SearchDoc[];
}`,
            },
            { kind: 'h', text: 'A typed fetch function' },
            {
              kind: 'p',
              text: '`response.json()` returns `Promise<any>`, which silently switches off type checking. Treat it as `unknown` and check its shape before you trust it. A small **type guard**, a function returning `value is T`, does that and tells TypeScript the result.',
            },
            {
              kind: 'code',
              lang: 'ts',
              code: `function isSearchResponse(value: unknown): value is SearchResponse {
  return (
    typeof value === 'object' &&
    value !== null &&
    'docs' in value &&
    Array.isArray(value.docs)
  );
}

export async function searchBooks(query: string, signal?: AbortSignal): Promise<SearchDoc[]> {
  const url = new URL('https://openlibrary.org/search.json');
  url.searchParams.set('q', query);
  url.searchParams.set('limit', '20');

  const response = await fetch(url, { signal });
  if (!response.ok) {
    throw new Error(\`Search failed with HTTP \${response.status}\`);
  }
  const data: unknown = await response.json();
  if (!isSearchResponse(data)) {
    throw new Error('Unexpected response from the search API');
  }
  return data.docs;
}`,
              caption: '`URLSearchParams` encodes the query safely, including spaces and symbols.',
            },
            {
              kind: 'note',
              tone: 'tip',
              text: 'For bigger APIs, schema libraries such as Zod or Valibot validate data and produce the TypeScript type from one definition. Some APIs also publish an OpenAPI description from which tools can generate types.',
            },
            { kind: 'h', text: 'Using it from a component' },
            {
              kind: 'p',
              text: 'Searching on every keystroke can send many requests and results may arrive out of order. An `AbortController` cancels the previous request when the query changes, and a short delay (debounce) waits until the user pauses typing.',
            },
            {
              kind: 'code',
              lang: 'tsx',
              code: `import { useEffect, useState } from 'react';
import { type SearchDoc, searchBooks } from './api.ts';

type State =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; results: SearchDoc[] };

export function useBookSearch(query: string): State {
  const [state, setState] = useState<State>({ status: 'idle' });

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setState({ status: 'idle' });
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState({ status: 'loading' });
      try {
        const results = await searchBooks(q, controller.signal);
        setState({ status: 'ready', results });
      } catch (error) {
        if (controller.signal.aborted) return;
        setState({ status: 'error', message: error instanceof Error ? error.message : 'Unknown error' });
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return state;
}`,
            },
            {
              kind: 'code',
              lang: 'tsx',
              code: `function SearchResults({ query }: { query: string }) {
  const state = useBookSearch(query);

  switch (state.status) {
    case 'idle':
      return <p>Type at least 3 characters.</p>;
    case 'loading':
      return <p>Searching…</p>;
    case 'error':
      return <p role="alert">{state.message}</p>;
    case 'ready':
      return (
        <ul>
          {state.results.map((doc) => (
            <li key={doc.key}>
              {doc.title} — {doc.author_name?.join(', ') ?? 'Unknown author'}
              {doc.first_publish_year ? \` (\${doc.first_publish_year})\` : ''}
            </li>
          ))}
        </ul>
      );
  }
}`,
            },
            {
              kind: 'list',
              items: [
                'Never put secret API keys in front-end code; anyone can read them in the browser. Keys belong on a server.',
                'Respect public APIs: debounce, set a small `limit`, and avoid requests in loops.',
                'Keep all API calls in one module (`api.ts`) so components do not depend on URLs and response details.',
              ],
            },
            { kind: 'h', text: 'Configuration with environment variables' },
            {
              kind: 'p',
              text: 'Hard-coding an API address makes it awkward to switch between a test and a live server. Vite reads `.env` files and exposes variables whose names start with `VITE_` on `import.meta.env`.',
            },
            {
              kind: 'code',
              lang: 'bash',
              code: `# .env
VITE_SEARCH_URL=https://openlibrary.org/search.json`,
            },
            {
              kind: 'code',
              lang: 'ts',
              code: `const SEARCH_URL = import.meta.env.VITE_SEARCH_URL ?? 'https://openlibrary.org/search.json';`,
            },
            {
              kind: 'note',
              tone: 'warning',
              text: '`VITE_` variables are copied into the JavaScript bundle that every visitor downloads. They are configuration, not secrets.',
            },
          ],
          takeaways: [
            'Type only the response fields you use, and mark uncertain ones optional.',
            'Treat `response.json()` as `unknown` and validate it with a type guard or schema.',
            'Use `AbortController` and a debounce for search-as-you-type.',
            'Model request states with a discriminated union and render each case.',
            'Never ship secret keys in front-end code.',
          ],
          exercise: {
            title: 'Port your React app to TypeScript (module project)',
            steps: [
              'Create `api.ts` with the types, the type guard and `searchBooks`.',
              'Add the `useBookSearch` Hook and a "Find books" page that shows results.',
              'Add an "Add to my list" button on each result that converts a `SearchDoc` into your `Book` type.',
              'Make sure the whole app, including routes and the detail page, is typed with no `any`.',
              'Run `npm run build` until it passes with zero errors. Your typed, API-powered book list is the final project.',
            ],
          },
          quiz: [
            {
              question: 'Why assign `await response.json()` to a variable of type `unknown`?',
              options: [
                'It makes the request faster.',
                'It forces you to check the data before using it, instead of trusting `any`.',
                'TypeScript requires all JSON to be `unknown`.',
              ],
              answer: 1,
              explain: '`json()` returns `any`, which hides mistakes; `unknown` makes you validate the shape first.',
            },
            {
              question: 'What does `controller.abort()` in the effect cleanup achieve?',
              options: [
                'It deletes the data on the server.',
                'It clears React state.',
                'It retries the request.',
                'It cancels the previous request when the query changes or the component unmounts.',
              ],
              answer: 3,
              explain: 'Aborting stale requests saves bandwidth and prevents old results from replacing newer ones.',
            },
          ],
        },
      ],
    },
  ],
};

export default content;
