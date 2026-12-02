import test from 'node:test';
import assert from 'node:assert/strict';
import{readFile}from'node:fs/promises';
test('consulta unificada é responsiva e carregada somente pelo botão das O.S.',async()=>{const [index,loader,view,style]=await Promise.all(['index.html','src/area-loader.js','src/registrations.js','src/style.css'].map(path=>readFile(new URL('../'+path,import.meta.url),'utf8')));assert.doesNotMatch(index,/vehicle-table\.js|client-history\.js/);assert.match(loader,/registrations\.js/);assert.match(view,/registration-list/);assert.match(style,/grid-template-columns:1fr 1fr/)});
