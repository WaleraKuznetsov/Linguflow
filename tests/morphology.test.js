import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMorphology, detectGender } from '../server/services/morphology.js';

test('detectGender handles typical endings', () => {
  assert.equal(detectGender('баг'), 'm');
  assert.equal(detectGender('ветка'), 'f');
  assert.equal(detectGender('приложение'), 'n');
  assert.equal(detectGender('репозиторий'), 'm');
});

test('buildMorphology declines баг', () => {
  const result = buildMorphology({
    ru: 'баг',
    pos: 'noun',
    gender: 'm',
  });
  assert.equal(result.case_forms.sg.gen, 'бага');
  assert.equal(result.case_forms.sg.ins, 'багом');
  assert.equal(result.case_forms.sg.prep, 'баге');
  assert.equal(result.plural.gen, 'багов');
});

test('buildMorphology declines phrase head word', () => {
  const result = buildMorphology({
    ru: 'база данных',
    pos: 'phrase',
    gender: 'f',
  });
  assert.equal(result.case_forms.sg.gen, 'базы данных');
  assert.equal(result.case_forms.sg.prep, 'базе данных');
});
