'use strict';
// `node --test tests/` treats the folder as a module and loads this file.
// Load every *.test.cjs in this folder (sorted) so both commands run the same tests.
const fs = require('node:fs');
const path = require('node:path');
const files = fs.readdirSync(__dirname).filter(f => f.endsWith('.test.cjs')).sort();
if (!files.length) throw new Error('tests/index.js: no *.test.cjs files found');
for (const f of files) require(path.join(__dirname, f));
