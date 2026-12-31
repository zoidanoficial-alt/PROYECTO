#!/usr/bin/env python3
"""70.0 · Genera assets/www/sodio.js: sodio (mg) y grasa saturada (g) por 100 g, de USDA FoodData Central, SR Legacy (dominio público).
Uso: python3 tools/usda_sodio.py <carpeta con food_nutrient.csv>   · Toma los FDC ID que ya traen panza.js (NF_FIB) y alimentos.js (NF_X)."""
import csv, json, re, subprocess, sys
from pathlib import Path
W = Path(__file__).resolve().parent.parent / 'assets/www'
js = 'const fs=require("fs"),vm=require("vm"),W=process.argv[1];const src=fs.readFileSync(W+"/panza.js","utf8");const a=src.indexOf("const NF_FIB"),b=src.indexOf("/** Gramos de fibra");const c=vm.createContext({});vm.runInContext(["foods.js","alimentos.js"].map(f=>fs.readFileSync(W+"/"+f,"utf8")).join("\\n")+"\\n"+src.slice(a,b)+";globalThis.o=Object.fromEntries(NF.map(f=>[f[0],(NF_X[f[0]]||[])[2]]))",c);console.log(JSON.stringify(c.o));'
ids = json.loads(subprocess.run(['node', '--input-type=commonjs', '-e', js, str(W)], capture_output=True, text=True, check=True).stdout)
# Los básicos no traían FDC ID; aquí van a mano. Los tres quesos y la proteína usan el producto más parecido de USDA (la etiqueta manda).
ids.update({'pollo_c': 171077, 'pollo': 171477, 'muslo': 172388, 'res_m_c': 174030, 'res_m': 174031, 'bistec': 174054, 'arrachera': 169435, 'cerdo': 168250, 'tilapia': 175177, 'salmon': 175168, 'atun': 173709,
  'camaron': 175180, 'huevo': 171287, 'clara': 172183, 'whey': 173177, 'panela': 172224, 'oaxaca': 173437, 'griego': 170894, 'yogur': 171284, 'leche': 171265, 'leche_d': 171269, 'aceite': 172336, 'aceite_v': 171413,
  'mantequilla': 173410, 'mayonesa': 171009, 'refresco': 174853, 'azucar': 169655})
want = {str(v): None for v in ids.values() if v}; na, sat = {}, {}
for r in csv.DictReader(open(Path(sys.argv[1]) / 'food_nutrient.csv')):
    if r['fdc_id'] in want and r['nutrient_id'] in ('1093', '1258'):
        (na if r['nutrient_id'] == '1093' else sat)[r['fdc_id']] = float(r['amount'])
out = {k: [round(na[str(v)]), round(sat[str(v)], 1) if str(v) in sat else None] for k, v in ids.items() if v and str(v) in na}
miss = [k for k in ids if k not in out]
(W / 'sodio.js').write_text("'use strict';\n/* 70.0 · Sodio (mg) y grasa saturada (g) por 100 g. GENERADO con tools/usda_sodio.py: no editar a mano.\n *  USDA FoodData Central, SR Legacy (dominio público). Sin sal agregada al cocinar, salvo que el alimento ya la traiga. */\nconst NF_NA = " + json.dumps(out, separators=(',', ':')) + ";\n", 'utf-8')
print(len(out), 'alimentos con sodio;', len(miss), 'sin dato:', ' '.join(miss)[:600])
