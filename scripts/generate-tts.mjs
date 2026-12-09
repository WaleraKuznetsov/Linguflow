import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const ROOT = process.cwd();
const GLOSSARY_PATH = join(ROOT, 'server/data/it-glossary.json');
const OUT_DIR = join(ROOT, 'public/audio/terms');
const MANIFEST_PATH = join(OUT_DIR, 'manifest.json');
const TTS_URL = 'https://tts.api.cloud.yandex.net/speech/v1/tts:synthesize';
const DEFAULT_VOICE = 'ru-RU-SvetlanaNeural';

function loadApiKey() {
  if (process.env.YANDEX_TTS_API_KEY) return process.env.YANDEX_TTS_API_KEY;
  const envPath = join(ROOT, '.env');
  if (!existsSync(envPath)) return null;
  const text = readFileSync(envPath, 'utf8');
  for (const line of text.split(/\r?\n/)) {
    const match = line.match(/^\s*YANDEX_TTS_API_KEY\s*=\s*(.+?)\s*$/);
    if (match) return match[1].replace(/^["']|["']$/g, '');
  }
  return null;
}

export function normalizeWord(word) {
  return String(word || '').trim().toLowerCase().replace(/ё/g, 'е');
}

function cleanForSpeech(text) {
  return String(text).replace(/[\u0300-\u036f]/g, '');
}

function fileNameFor(word) {
  return `${createHash('sha1').update(normalizeWord(word)).digest('hex').slice(0, 12)}.mp3`;
}

const args = process.argv.slice(2);
function getFlag(name) {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : null;
}

async function createEdgeClient(voice) {
  const client = new MsEdgeTTS();
  await client.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
  return client;
}

async function edgeSynth(client, text) {
  const { audioStream } = client.toStream(text);
  const chunks = [];
  audioStream.on('data', (chunk) => chunks.push(chunk));
  await new Promise((resolve, reject) => {
    audioStream.on('close', resolve);
    audioStream.on('error', reject);
  });
  const buffer = Buffer.concat(chunks);
  if (buffer.length === 0) throw new Error('empty audio stream');
  return buffer;
}

async function yandexSynth(apiKey, voice, text) {
  const response = await fetch(TTS_URL, {
    method: 'POST',
    headers: {
      Authorization: `Api-key ${apiKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({
      audioEncoding: 'mp3',
      lang: 'ru-RU',
      text,
      voice,
      emotion: 'neutral',
      speed: '1',
    }).toString(),
  });
  if (!response.ok) {
    const message = (await response.text()).slice(0, 200);
    throw new Error(`HTTP ${response.status}: ${message}`);
  }
  return Buffer.from(await response.arrayBuffer());
}

async function main() {
  const provider = getFlag('--provider') || 'edge';
  const voice = getFlag('--voice') || DEFAULT_VOICE;
  const force = args.includes('--force');

  let words;
  const wordsArg = getFlag('--words');
  if (wordsArg) {
    words = wordsArg.split(',').map((word) => word.trim()).filter(Boolean);
  } else {
    words = Object.keys(JSON.parse(readFileSync(GLOSSARY_PATH, 'utf8')));
  }

  mkdirSync(OUT_DIR, { recursive: true });
  const manifest = existsSync(MANIFEST_PATH)
    ? JSON.parse(readFileSync(MANIFEST_PATH, 'utf8'))
    : {};

  let apiKey = null;
  if (provider === 'yandex') {
    apiKey = loadApiKey();
    if (!apiKey) {
      console.error('Нет YANDEX_TTS_API_KEY: добавьте его в .env или в окружение');
      process.exitCode = 1;
      return;
    }
  }
  let edgeClient = provider === 'edge' ? await createEdgeClient(voice) : null;

  let generated = 0;
  let skipped = 0;
  const failed = [];

  for (const word of words) {
    const key = normalizeWord(word);
    const file = fileNameFor(word);
    if (!force && manifest[key] && existsSync(join(OUT_DIR, manifest[key]))) {
      skipped += 1;
      continue;
    }
    const text = cleanForSpeech(word);
    let buffer = null;
    let lastError = null;
    for (let attempt = 1; attempt <= 3 && buffer === null; attempt += 1) {
      try {
        if (provider === 'edge') {
          try {
            buffer = await edgeSynth(edgeClient, text);
          } catch {
            edgeClient = await createEdgeClient(voice);
            buffer = await edgeSynth(edgeClient, text);
          }
        } else {
          buffer = await yandexSynth(apiKey, voice, text);
        }
      } catch (error) {
        lastError = error;
        await new Promise((resolve) => setTimeout(resolve, 4000 * attempt));
      }
    }
    if (buffer === null) {
      failed.push({ word, message: lastError?.message || 'unknown' });
    } else {
      writeFileSync(join(OUT_DIR, file), buffer);
      manifest[key] = file;
      generated += 1;
    }
    await new Promise((resolve) => setTimeout(resolve, 400));
  }

  writeFileSync(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`Провайдер: ${provider}, голос: ${voice}`);
  console.log(`Сгенерировано: ${generated}, пропущено: ${skipped}, ошибок: ${failed.length}`);
  for (const item of failed.slice(0, 10)) console.log(` - ${item.word}: ${item.message}`);
  if (failed.length > 0) process.exitCode = 1;
}

main();