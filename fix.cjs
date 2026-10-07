const fs = require('fs');
let html = fs.readFileSync('index.html', 'utf-8');
html = html.replace(/\\`/g, '`');
html = html.replace(/\\\$\{/g, '${');
fs.writeFileSync('index.html', html);
