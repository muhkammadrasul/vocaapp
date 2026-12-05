/**
 * Hujjat rasmidan matn o'qish (tesseract.js, bepul). Rasm qurilmaning o'zida o'qiladi;
 * til fayllari birinchi marta jsDelivr serveridan yuklanadi.
 */
const CODES: Record<string, string> = { en: 'eng', uz: 'uzb', ru: 'rus', de: 'deu', fr: 'fra', es: 'spa', tr: 'tur', ar: 'ara', ko: 'kor', ja: 'jpn', zh: 'chi_sim' };

export async function scanImage(file: Blob, langs: string[]): Promise<string> {
  const codes = [...new Set(langs.map((l) => CODES[l.slice(0, 2)] ?? 'eng'))];
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker(codes.join('+'));
  try {
    const { data } = await worker.recognize(file);
    return data.text
      .split('\n')
      .map((line) => line.replace(/\s+/g, ' ').replace(/\s[—–]\s/g, ' - ').trim())
      .filter(Boolean)
      .join('\n');
  } finally {
    await worker.terminate();
  }
}
