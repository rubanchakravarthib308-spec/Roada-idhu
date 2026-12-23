import fs from 'node:fs';
const js=fs.readFileSync(new URL('../node_modules/leaflet/dist/leaflet.js',import.meta.url),'utf8').replace(/\/\/# sourceMappingURL=.*$/m,'');
const css=fs.readFileSync(new URL('../node_modules/leaflet/dist/leaflet.css',import.meta.url),'utf8');
fs.writeFileSync(new URL('../src/leafletInline.ts',import.meta.url),'// Generated from Leaflet 1.9.4 (BSD-2-Clause); see LICENSE.leaflet.\nexport const leafletJS='+JSON.stringify(js)+';\nexport const leafletCSS='+JSON.stringify(css)+';\n');
