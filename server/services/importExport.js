import { parse } from 'csv-parse/sync';
import ExcelJS from 'exceljs';

const HEADER_ALIASES = {
  ru: ['русский термин', 'термин', 'слово', 'ru', 'russian', 'русский'],
  en: ['английский', 'английский термин', 'english', 'en'],
  zh: ['китайский иероглиф', 'иероглиф', 'китайский', 'zh', 'hanzi', 'китайский термин'],
  pinyin: ['пиньинь', 'пиньин', 'pinyin'],
  gender: ['род', 'gender'],
  stress: ['ударение', 'stress'],
  pos: ['часть речи', 'pos', 'частьречи'],
  aspect: ['вид', 'aspect'],
  example_ru: ['пример', 'пример на русском', 'example', 'example ru'],
  example_zh: ['пример на китайском', 'example zh'],
  tags: ['теги', 'tags', 'пометки'],
  status: ['статус', 'status'],
};

const GENDER_LABELS = { m: 'мужской', f: 'женский', n: 'средний' };
const ASPECT_LABELS = {
  perfective: 'совершенный',
  imperfective: 'несовершенный',
};

function normalizeHeader(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]+/gi, ' ')
    .trim();
}

const ALIAS_TO_FIELD = {};
for (const [field, aliases] of Object.entries(HEADER_ALIASES)) {
  for (const alias of aliases) ALIAS_TO_FIELD[normalizeHeader(alias)] = field;
}

function mapHeaders(headers) {
  return headers.map((header) => ALIAS_TO_FIELD[normalizeHeader(header)] || null);
}

function rowToInput(headers, row) {
  const input = {};
  headers.forEach((field, index) => {
    if (!field) return;
    const value = row[index];
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      input[field] = value instanceof Date ? value.toISOString() : value;
    }
  });
  if (input.tags && typeof input.tags === 'string') {
    input.tags = input.tags
      .split(/[,;]/)
      .map((tag) => tag.trim())
      .filter(Boolean);
  }
  return input;
}

export async function parseFile(buffer, filename = '') {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.xls')) {
    throw new Error('Формат .xls устарел — сохраните файл как .xlsx');
  }
  const isExcel = lower.endsWith('.xlsx');

  let matrix = [];
  if (isExcel) {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);
    const sheet = workbook.worksheets[0];
    if (!sheet) return [];
    sheet.eachRow({ includeEmpty: false }, (row) => {
      matrix.push(row.values.slice(1));
    });
  } else {
    matrix = parse(buffer, {
      bom: true,
      skip_empty_lines: true,
      relax_column_count: true,
      delimiter: [',', ';', '\t'],
      trim: true,
    });
  }

  if (matrix.length === 0) return [];
  const headers = mapHeaders(matrix[0]);
  const rows = [];
  for (let i = 1; i < matrix.length; i += 1) {
    const input = rowToInput(headers, matrix[i]);
    if (Object.keys(input).length === 0) continue;
    rows.push({ rowNumber: i + 1, input });
  }
  return rows;
}

const EXPORT_HEADERS = [
  'Русский термин',
  'English',
  'Статус',
  'Часть речи',
  'Род',
  'Китайский иероглиф',
  'Пиньинь',
  'Ударение',
  'Вид',
  'Пример',
  'Теги',
];

function termToRow(term) {
  return [
    term.ru,
    term.en || '',
    term.status || 'published',
    term.pos,
    term.gender ? GENDER_LABELS[term.gender] || term.gender : '',
    term.zh || '',
    term.pinyin || '',
    term.stress || '',
    term.aspect ? ASPECT_LABELS[term.aspect] || term.aspect : '',
    term.example_ru || '',
    (term.tags || []).join(', '),
  ];
}

function csvEscape(value) {
  const text = String(value ?? '');
  if (/[";\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function buildCsv(terms) {
  const lines = [EXPORT_HEADERS.join(';')];
  for (const term of terms) {
    lines.push(termToRow(term).map(csvEscape).join(';'));
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

export async function buildXlsx(terms) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Словарь');
  sheet.addRow(EXPORT_HEADERS);
  sheet.getRow(1).font = { bold: true };
  sheet.columns = [
    { width: 26 },
    { width: 20 },
    { width: 16 },
    { width: 14 },
    { width: 12 },
    { width: 24 },
    { width: 18 },
    { width: 20 },
    { width: 16 },
    { width: 34 },
    { width: 18 },
  ];
  for (const term of terms) sheet.addRow(termToRow(term));
  return workbook.xlsx.writeBuffer();
}

export function buildTemplateCsv() {
  const example = [
    ['баг', 'bug', 'published', 'noun', 'мужской', '漏洞', '', 'баг', '', 'Разработчик исправил баг.', ''],
    ['деплой', 'deploy', 'published', 'noun', 'мужской', '部署', '', 'депло́й', '', '', ''],
    ['коммитить', 'to commit', 'published', 'verb', '', '提交', '', 'комми́тить', 'несовершенный', '', ''],
  ];
  const lines = [EXPORT_HEADERS.join(';')];
  for (const row of example) lines.push(row.map(csvEscape).join(';'));
  return `\uFEFF${lines.join('\r\n')}`;
}

export async function buildTemplateXlsx() {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Шаблон');
  sheet.addRow(EXPORT_HEADERS);
  sheet.getRow(1).font = { bold: true };
  sheet.addRow(['баг', 'bug', 'published', 'noun', 'мужской', '漏洞', '', 'баг', '', 'Разработчик исправил баг.', '']);
  sheet.addRow(['деплой', 'deploy', 'published', 'noun', 'мужской', '部署', '', 'депло́й', '', '', '']);
  sheet.addRow(['коммитить', 'to commit', 'published', 'verb', '', '提交', '', 'комми́тить', 'несовершенный', '', '']);
  return workbook.xlsx.writeBuffer();
}
