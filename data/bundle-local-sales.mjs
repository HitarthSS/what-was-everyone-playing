import {readFileSync,writeFileSync} from 'node:fs';

const csv = readFileSync(new URL('vgsales.csv',import.meta.url),'utf8');
const rows = csv.split('\n').map(row=>JSON.stringify(row));
writeFileSync(new URL('vgsales-local.js',import.meta.url),
  'window.gameSalesCsv = [\n'+rows.join(',\n')+'\n].join("\\n");\n');
