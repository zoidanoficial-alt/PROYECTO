import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { ARCHIVO, JSON_MODELO, MODELO } from '../src/modelo.js';

const { languageModel, dialog, prompts } = MODELO.interactionModel;

test('el JSON está al día (npm run modelo)', () => {
  assert.equal(readFileSync(ARCHIVO, 'utf8'), JSON_MODELO);
});

test('frases válidas, sin repetir y con slots declarados', () => {
  const vistas = new Map();
  const tipos = new Set(languageModel.types.map((t) => t.name));
  for (const { name, samples, slots = [] } of languageModel.intents) {
    const declarados = slots.map((s) => s.name);
    for (const s of slots) assert.ok(s.type.startsWith('AMAZON.') || tipos.has(s.type), s.type);
    for (const frase of [...samples, ...slots.flatMap((s) => s.samples ?? [])]) {
      assert.match(frase, /^[\p{L} {}]+$/u, `${name}: ${frase}`);
      const usados = [...frase.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      assert.ok(usados.every((u) => declarados.includes(u)), `${name}: ${frase}`);
      assert.equal(new Set(usados).size, usados.length, `${name}: ${frase}`);
    }
    for (const frase of samples) {
      assert.ok(!vistas.has(frase), `"${frase}" repetida en ${vistas.get(frase)} y ${name}`);
      vistas.set(frase, name);
    }
  }
  for (const t of languageModel.types) {
    const v = t.values.flatMap(({ name }) => [name.value, ...(name.synonyms ?? [])]);
    assert.equal(new Set(v).size, v.length, t.name);
  }
});

// Reglas que Amazon revisa al construir.
test('un nombre de slot usa el mismo tipo en todos los intents', () => {
  const tipoDe = new Map();
  for (const { name, slots = [] } of languageModel.intents) {
    for (const s of slots) {
      assert.equal(s.type, tipoDe.get(s.name) ?? s.type, `${s.name} en ${name}`);
      tipoDe.set(s.name, s.type);
    }
  }
});

test('cada dato que se pregunta tiene pregunta y respuestas de ejemplo', () => {
  const ids = new Set(prompts.map((p) => p.id));
  for (const i of dialog.intents) {
    const del = languageModel.intents.find((x) => x.name === i.name);
    assert.deepEqual(i.slots.map((s) => [s.name, s.type]), del.slots.map((s) => [s.name, s.type]));
    for (const s of i.slots.filter((x) => x.elicitationRequired)) {
      assert.ok(ids.has(s.prompts.elicitation));
      assert.ok(del.slots.find((x) => x.name === s.name).samples.length);
    }
  }
});
