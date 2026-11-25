import test from 'node:test';
import assert from 'node:assert/strict';
import { generateQuestions } from '../src/lib/games/generators.js';

function noun(overrides) {
  return {
    id: 1,
    ru: 'баг',
    en: 'bug',
    pos: 'noun',
    gender: 'm',
    zh: '漏洞',
    pinyin: 'lòu dòng',
    stress: 'баг',
    case_forms: {
      sg: {
        nom: 'баг',
        gen: 'бага',
        dat: 'багу',
        acc: 'баг',
        ins: 'багом',
        prep: 'баге',
      },
      pl: {
        nom: 'баги',
        gen: 'багов',
        dat: 'багам',
        acc: 'баги',
        ins: 'багами',
        prep: 'багах',
      },
    },
    plural: { nom: 'баги', gen: 'багов' },
    ...overrides,
  };
}

const TERMS = [
  noun({ id: 1 }),
  noun({
    id: 2,
    ru: 'ветка',
    en: 'branch',
    gender: 'f',
    zh: '分支',
    pinyin: 'fēn zhī',
    stress: 'ве́тка',
    case_forms: {
      sg: {
        nom: 'ветка',
        gen: 'ветки',
        dat: 'ветке',
        acc: 'ветку',
        ins: 'веткой',
        prep: 'ветке',
      },
      pl: {
        nom: 'ветки',
        gen: 'веток',
        dat: 'веткам',
        acc: 'ветки',
        ins: 'ветками',
        prep: 'ветках',
      },
    },
    plural: { nom: 'ветки', gen: 'веток' },
  }),
  noun({
    id: 3,
    ru: 'приложение',
    en: 'application',
    gender: 'n',
    zh: '应用程序',
    pinyin: 'yìng yòng chéng xù',
    stress: 'приложе́ние',
    case_forms: {
      sg: {
        nom: 'приложение',
        gen: 'приложения',
        dat: 'приложению',
        acc: 'приложение',
        ins: 'приложением',
        prep: 'приложении',
      },
      pl: {
        nom: 'приложения',
        gen: 'приложений',
        dat: 'приложениям',
        acc: 'приложения',
        ins: 'приложениями',
        prep: 'приложениях',
      },
    },
    plural: { nom: 'приложения', gen: 'приложений' },
  }),
  noun({
    id: 4,
    ru: 'репозиторий',
    en: 'repository',
    zh: '仓库',
    pinyin: 'cāng kù',
    stress: 'репозито́рий',
    case_forms: {
      sg: {
        nom: 'репозиторий',
        gen: 'репозитория',
        dat: 'репозиторию',
        acc: 'репозиторий',
        ins: 'репозиторием',
        prep: 'репозитории',
      },
      pl: {
        nom: 'репозитории',
        gen: 'репозиториев',
        dat: 'репозиториям',
        acc: 'репозитории',
        ins: 'репозиториями',
        prep: 'репозиториях',
      },
    },
    plural: { nom: 'репозитории', gen: 'репозиториев' },
  }),
  noun({
    id: 5,
    ru: 'коммитить',
    en: 'to commit',
    pos: 'verb',
    gender: null,
    zh: '提交',
    pinyin: 'tí jiāo',
    stress: 'комми́тить',
    case_forms: null,
    plural: null,
    aspect: 'imperfective',
    aspect_pair: {
      imperfective: 'коммитить',
      perfective: 'закоммитить',
      past_imperfective: 'коммитил',
      past_perfective: 'закоммитил',
    },
  }),
  noun({
    id: 6,
    ru: 'деплой',
    en: 'deploy',
    zh: '部署',
    pinyin: 'bù shǔ',
    stress: 'депло́й',
    case_forms: {
      sg: {
        nom: 'деплой',
        gen: 'деплоя',
        dat: 'деплою',
        acc: 'деплой',
        ins: 'деплоем',
        prep: 'деплое',
      },
      pl: {
        nom: 'деплои',
        gen: 'деплоев',
        dat: 'деплоям',
        acc: 'деплои',
        ins: 'деплоями',
        prep: 'деплоях',
      },
    },
    plural: { nom: 'деплои', gen: 'деплоев' },
  }),
];

const GAME_IDS = [
  'case',
  'stress',
  'hanzi',
  'aspect',
  'ortho',
  'sentence',
  'numeral',
  'listening',
  'pairs',
  'errorfind',
];

for (const gameId of GAME_IDS) {
  test(`generator ${gameId} returns valid questions`, () => {
    const questions = generateQuestions(gameId, TERMS, 5);
    assert.ok(questions.length > 0, `${gameId} produced no questions`);
    for (const question of questions) {
      assert.ok(question.prompt, 'question has no prompt');
      if (question.tokens) {
        assert.ok(Array.isArray(question.correctTokens), 'sentence has no correctTokens');
        assert.equal(question.correctTokens.join(' '), question.correct);
      } else {
        assert.ok(Array.isArray(question.options), 'question has no options');
        assert.ok(question.correctIndex >= 0, 'invalid correctIndex');
        assert.equal(
          question.options[question.correctIndex],
          question.correct,
          'correctIndex does not point to correct answer',
        );
      }
    }
  });
}

test('diagnostic returns mixed categories', () => {
  const questions = generateQuestions('diagnostic', TERMS, 10);
  assert.ok(questions.length > 0);
  const categories = new Set(questions.map((question) => question.category));
  assert.ok(categories.size > 2, 'diagnostic should include several categories');
});
