import { chromium } from 'playwright';
import fs from 'fs';
const [,, svgPath, out, w, h] = process.argv;
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: +w, height: +h } });
const svg = fs.readFileSync(svgPath, 'utf8');
await p.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg style="width:${w}px;height:${h}px;display:block" `)}</body></html>`);
await p.screenshot({ path: out, omitBackground: true });
await b.close();
