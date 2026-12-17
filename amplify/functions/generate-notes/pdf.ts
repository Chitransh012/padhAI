/**
 * Makes Notes.pdf, Flashcards.pdf and Quiz.pdf with pdfkit.
 *
 * Fonts: bundled Noto fonts (see fonts/README.md), never pdfkit's built-in
 * Helvetica, which only knows Western characters and would print Hindi, arrows
 * and maths symbols as boxes. Text is split into runs and each run is written in
 * the first font that has its characters:
 *   Noto Sans (English, Greek, ₹, °) → Noto Sans Devanagari (Hindi) → Noto Sans
 *   Math subset (→ ≤ √ ∑ ✓ ■). Characters no font has (e.g. emoji) are dropped.
 */
// Import order matters: the shim must load before pdfkit/fontkit, the "end" file right after.
import './unicode-data-shim';
import PDFDocument from 'pdfkit';
import * as fontkit from 'fontkit';
import './unicode-data-shim-end';
import { FONT_BASE64 } from './fonts/embedded-fonts';
import type { Flashcard, Notes, QuizQuestion } from './ai';

export const PDF_TYPES = ['notes', 'flashcards', 'quiz'] as const;
export type PdfType = (typeof PDF_TYPES)[number];

// Colours from the website's design tokens (src/styles/DESIGN.md).
const BRAND = '#2B63EA';
const INK = '#141B27';
const MUTED = '#5B6577';
const LINE = '#D5DAE3';

const MARGIN = { top: 76, bottom: 64, left: 56, right: 56 };
const BODY = 10.5;

// ---------- fonts (loaded once per Lambda container) ----------

type Family = 'latin' | 'deva' | 'sym';
type Fonts = {
  buffers: Record<string, Buffer>;
  has: (family: Family, cp: number) => boolean;
  /** Noto Sans ascender per 1000 units of font size: every run is put on this baseline. */
  latinAscender: number;
};
let fontsCache: Fonts | undefined;

function fonts(): Fonts {
  if (fontsCache) return fontsCache;
  const buf = (b64: string) => Buffer.from(b64, 'base64');
  const buffers = {
    latin: buf(FONT_BASE64.latinRegular),
    'latin-bold': buf(FONT_BASE64.latinBold),
    deva: buf(FONT_BASE64.devanagariRegular),
    'deva-bold': buf(FONT_BASE64.devanagariBold),
    sym: buf(FONT_BASE64.symbols),
    'sym-bold': buf(FONT_BASE64.symbols), // no bold version; regular is fine for symbols
  };
  const coverage = {
    latin: fontkit.create(buffers.latin) as fontkit.Font,
    deva: fontkit.create(buffers.deva) as fontkit.Font,
    sym: fontkit.create(buffers.sym) as fontkit.Font,
  };
  const cache = new Map<string, boolean>();
  const has = (family: Family, cp: number) => {
    const k = family + cp;
    let v = cache.get(k);
    if (v === undefined) {
      v = coverage[family].hasGlyphForCodePoint(cp);
      cache.set(k, v);
    }
    return v;
  };
  const latinAscender = (coverage.latin.ascent / coverage.latin.unitsPerEm) * 1000;
  fontsCache = { buffers, has, latinAscender };
  return fontsCache;
}

// ---------- text runs ----------

/** A piece of text in one style. */
type Seg = { text: string; bold?: boolean; color?: string };
type Run = { text: string; font: string; color?: string };

/** Characters no bundled font has, mapped to ones that exist. */
const REPLACE: Record<string, string> = {
  '✔': '✓',
  '✗': '×',
  '✘': '×',
  '\t': ' ',
  '\r': '',
  '­': '', // soft hyphen
  '​': '', // zero-width space
  '﻿': '',
};

const isDevanagari = (cp: number) =>
  (cp >= 0x0900 && cp <= 0x097f) || (cp >= 0xa8e0 && cp <= 0xa8ff) || (cp >= 0x1cd0 && cp <= 0x1cff);

/** Splits styled text into runs, each in a font that can draw it. */
function toRuns(segs: Seg[]): Run[] {
  const f = fonts();
  const runs: (Run & { family: Family; bold: boolean })[] = [];
  for (const seg of segs) {
    const bold = !!seg.bold;
    for (const raw of (seg.text ?? '').normalize('NFC')) {
      const ch = REPLACE[raw] ?? raw;
      if (!ch) continue;
      const cp = ch.codePointAt(0)!;
      if (cp < 0x20 && ch !== '\n') continue;
      const last = runs[runs.length - 1];

      // Spaces/newlines stay in the current run (all fonts have them): fewer runs.
      if ((ch === ' ' || ch === '\n') && last && last.bold === bold && last.color === seg.color) {
        last.text += ch;
        continue;
      }
      let family: Family | undefined;
      if (isDevanagari(cp)) family = 'deva';
      else if ((cp === 0x200c || cp === 0x200d || cp === 0x25cc) && last?.family === 'deva') family = 'deva';
      else if (ch === ' ' || ch === '\n' || f.has('latin', cp)) family = 'latin';
      else if (f.has('sym', cp)) family = 'sym';
      else if (f.has('deva', cp)) family = 'deva';
      if (!family) continue; // no font can draw it (e.g. emoji): leave it out

      if (last && last.family === family && last.bold === bold && last.color === seg.color) {
        last.text += ch;
      } else {
        runs.push({ text: ch, family, bold, color: seg.color, font: family + (bold ? '-bold' : '') });
      }
    }
  }
  return runs;
}

type WriteOpts = {
  size?: number;
  x?: number;
  width?: number;
  color?: string;
  lineGap?: number;
  paragraphGap?: number;
};

function contentWidth(doc: PDFKit.PDFDocument) {
  return doc.page.width - MARGIN.left - MARGIN.right;
}

/** Writes styled text at the current y, switching fonts per run. */
function write(doc: PDFKit.PDFDocument, segs: Seg[] | string, opts: WriteOpts = {}) {
  const runs = toRuns(typeof segs === 'string' ? [{ text: segs }] : segs);
  if (runs.length === 0) return;
  const x = opts.x ?? MARGIN.left;
  const width = opts.width ?? contentWidth(doc) - (x - MARGIN.left);
  const size = opts.size ?? BODY;
  doc.fontSize(size);
  // pdfkit places text at "top + this font's ascender". Hindi and symbol fonts have
  // a different ascender, so they would sit higher/lower than English. Using the
  // Noto Sans ascender for every run puts them all on the same baseline.
  const baseline = -(fonts().latinAscender * size) / 1000;
  runs.forEach((run, i) => {
    doc.font(run.font).fillColor(run.color ?? opts.color ?? INK);
    const textOpts = {
      width,
      lineGap: opts.lineGap ?? 2.5,
      paragraphGap: opts.paragraphGap ?? 0,
      continued: i < runs.length - 1,
      baseline,
    };
    if (i === 0) doc.text(run.text, x, doc.y, textOpts);
    else doc.text(run.text, textOpts);
  });
}

/** Rough height of some text, used to avoid splitting a block across pages. */
function estimate(doc: PDFKit.PDFDocument, segs: Seg[] | string, size: number, width: number) {
  const list = typeof segs === 'string' ? [{ text: segs }] : segs;
  const plain = list.map((s) => s.text).join('');
  doc.font(list.some((s) => s.bold) ? 'latin-bold' : 'latin').fontSize(size);
  const h = doc.heightOfString(plain || ' ', { width, lineGap: 2.5 });
  // Devanagari lines are taller than Latin ones.
  return /[ऀ-ॿ]/.test(plain) ? h * 1.4 : h;
}

function ensureSpace(doc: PDFKit.PDFDocument, height: number) {
  const bottom = doc.page.height - MARGIN.bottom;
  const pageHeight = bottom - MARGIN.top;
  if (doc.y + height > bottom && height < pageHeight) doc.addPage();
}

const pageIndex = (doc: PDFKit.PDFDocument) => {
  const r = doc.bufferedPageRange();
  return r.start + r.count - 1;
};

// ---------- page frame ----------

function shorten(text: string, max: number) {
  const chars = [...text.trim()];
  return chars.length > max ? chars.slice(0, max - 1).join('').trimEnd() + '…' : text.trim();
}

/** Header ("padhAI · lecture title") and footer (label, page x of y) on every page. */
function drawFrame(doc: PDFKit.PDFDocument, title: string, label: string) {
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    // Writing in the margins: turn them off so pdfkit doesn't add a new page.
    doc.page.margins = { top: 0, bottom: 0, left: 0, right: 0 };
    const right = doc.page.width - MARGIN.right;

    doc.font('latin-bold').fontSize(13).fillColor(BRAND);
    doc.text('padhAI', MARGIN.left, 32, { lineBreak: false });
    const brandWidth = doc.widthOfString('padhAI');
    doc.y = 34.5;
    write(doc, [{ text: shorten(title, 70) }], {
      x: MARGIN.left + brandWidth + 12,
      width: right - (MARGIN.left + brandWidth + 12),
      size: 9,
      color: MUTED,
    });
    doc
      .moveTo(MARGIN.left, 56)
      .lineTo(right, 56)
      .lineWidth(0.7)
      .strokeColor(LINE)
      .stroke();

    const footerY = doc.page.height - 40;
    doc.font('latin').fontSize(8).fillColor(MUTED);
    doc.text(`${label} · made with padhAI`, MARGIN.left, footerY, { lineBreak: false });
    doc.text(`Page ${i - range.start + 1} of ${range.count}`, MARGIN.left, footerY, {
      width: right - MARGIN.left,
      align: 'right',
      lineBreak: false,
    });
  }
}

// ---------- building blocks ----------

function newDoc(title: string, label: string) {
  const f = fonts();
  const doc = new PDFDocument({
    size: 'A4',
    margins: MARGIN,
    bufferPages: true, // so the header/footer (with page count) can be drawn at the end
    // Start with a bundled font: loading pdfkit's default Helvetica reads files
    // that aren't in the Lambda bundle.
    font: f.buffers.latin as unknown as string,
    info: { Title: `${title} - ${label}`, Author: 'padhAI', Creator: 'padhAI' },
  });
  for (const [name, buffer] of Object.entries(f.buffers)) doc.registerFont(name, buffer);
  return doc;
}

function toBuffer(doc: PDFKit.PDFDocument): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);
  });
}

/** Big title block at the top of page 1. */
function titleBlock(doc: PDFKit.PDFDocument, kind: string, title: string, subtitle: string) {
  doc.y = MARGIN.top;
  write(doc, [{ text: kind.toUpperCase(), bold: true, color: BRAND }], { size: 9 });
  doc.moveDown(0.3);
  write(doc, [{ text: title, bold: true }], { size: 20, lineGap: 3 });
  doc.moveDown(0.3);
  write(doc, subtitle, { size: 9.5, color: MUTED });
  doc.moveDown(1.2);
}

function heading(doc: PDFKit.PDFDocument, text: string, nextBlockHeight = 40) {
  const h = estimate(doc, [{ text, bold: true }], 13.5, contentWidth(doc));
  ensureSpace(doc, h + nextBlockHeight);
  write(doc, [{ text, bold: true, color: BRAND }], { size: 13.5 });
  doc.moveDown(0.45);
}

function bullet(doc: PDFKit.PDFDocument, segs: Seg[], indent = 0) {
  const x = MARGIN.left + indent;
  const textX = x + 14;
  const width = contentWidth(doc) - indent - 14;
  // Keep at least the first two lines with the bullet.
  ensureSpace(doc, Math.min(estimate(doc, segs, BODY, width), 2 * (BODY + 4)) + 4);
  const y = doc.y;
  doc.font('latin').fontSize(BODY).fillColor(BRAND).text('•', x + 2, y, { lineBreak: false });
  doc.y = y;
  write(doc, segs, { x: textX, width, paragraphGap: 4 });
}

/** A thin accent bar to the left of a block, if the block stayed on one page. */
function accentBar(doc: PDFKit.PDFDocument, startY: number, startPage: number, color = BRAND) {
  if (pageIndex(doc) !== startPage) return;
  doc.save().rect(MARGIN.left, startY, 3, doc.y - startY).fill(color).restore();
}

// ---------- the three PDFs ----------

async function notesPdf(title: string, notes: Notes): Promise<Buffer> {
  const doc = newDoc(title, 'Notes');
  const out = toBuffer(doc);
  titleBlock(doc, 'Lecture notes', title, 'Summary, topic-wise notes and key terms for revision.');

  heading(doc, 'Summary');
  const summaryTop = doc.y;
  const summaryPage = pageIndex(doc);
  write(doc, notes.summary, { x: MARGIN.left + 14, size: BODY + 0.5, lineGap: 3 });
  doc.moveDown(0.2);
  accentBar(doc, summaryTop, summaryPage);
  doc.moveDown(1);

  notes.sections.forEach((section) => {
    heading(doc, section.heading);
    section.points.forEach((point) => bullet(doc, [{ text: point }]));
    doc.moveDown(0.8);
  });

  if (notes.keyTerms.length > 0) {
    heading(doc, 'Key terms');
    notes.keyTerms.forEach((k) =>
      bullet(doc, [{ text: k.term, bold: true }, { text: ': ' + k.meaning }]),
    );
  }

  drawFrame(doc, title, 'Notes');
  doc.end();
  return out;
}

async function flashcardsPdf(title: string, cards: Flashcard[]): Promise<Buffer> {
  const doc = newDoc(title, 'Flashcards');
  const out = toBuffer(doc);
  titleBlock(
    doc,
    'Flashcards',
    title,
    `${cards.length} cards. Cover the answer, say it out loud, then check.`,
  );

  const pad = 14;
  const innerX = MARGIN.left + pad + 4;
  const innerWidth = contentWidth(doc) - 2 * pad - 4;
  cards.forEach((card, i) => {
    const height =
      estimate(doc, [{ text: card.front, bold: true }], 11.5, innerWidth) +
      estimate(doc, card.back, BODY, innerWidth) +
      2 * pad +
      34;
    ensureSpace(doc, height + 10);
    const top = doc.y;
    const page = pageIndex(doc);

    doc.y = top + pad;
    write(doc, [{ text: `CARD ${i + 1} · QUESTION`, bold: true, color: BRAND }], { x: innerX, width: innerWidth, size: 7.5 });
    doc.moveDown(0.25);
    write(doc, [{ text: card.front, bold: true }], { x: innerX, width: innerWidth, size: 11.5, lineGap: 2.5 });
    doc.moveDown(0.6);
    write(doc, [{ text: 'ANSWER', bold: true, color: MUTED }], { x: innerX, width: innerWidth, size: 7.5 });
    doc.moveDown(0.25);
    write(doc, card.back, { x: innerX, width: innerWidth });
    const bottom = doc.y + pad;

    // Card border, drawn after the text (stroke only, so the text stays visible).
    if (pageIndex(doc) === page) {
      doc
        .roundedRect(MARGIN.left, top, contentWidth(doc), bottom - top, 6)
        .lineWidth(0.8)
        .strokeColor(LINE)
        .stroke();
      doc.save().rect(MARGIN.left, top + 6, 3, bottom - top - 12).fill(BRAND).restore();
    }
    doc.y = bottom + 10;
  });

  drawFrame(doc, title, 'Flashcards');
  doc.end();
  return out;
}

const LETTERS = ['A', 'B', 'C', 'D'];

async function quizPdf(title: string, quiz: QuizQuestion[]): Promise<Buffer> {
  const doc = newDoc(title, 'Quiz');
  const out = toBuffer(doc);
  titleBlock(doc, 'Quiz', title, `${quiz.length} questions. The answer key is at the end.`);

  const width = contentWidth(doc);
  quiz.forEach((q, i) => {
    const numberSeg: Seg = { text: `${i + 1}. `, bold: true, color: BRAND };
    const qSegs: Seg[] = [numberSeg, { text: q.question, bold: true }];
    const optionsHeight = q.options.reduce((sum, o) => sum + estimate(doc, o, BODY, width - 40) + 4, 0);
    ensureSpace(doc, estimate(doc, qSegs, 11, width) + optionsHeight + 12);
    write(doc, qSegs, { size: 11, lineGap: 2.5 });
    doc.moveDown(0.4);
    q.options.forEach((option, j) => {
      write(doc, [{ text: `${LETTERS[j]})  `, bold: true, color: MUTED }, { text: option }], {
        x: MARGIN.left + 18,
        width: width - 18,
        paragraphGap: 4,
      });
    });
    doc.moveDown(0.9);
  });

  // Answer key on its own page.
  doc.addPage();
  titleBlock(doc, 'Answer key', title, 'Correct option and why.');
  quiz.forEach((q, i) => {
    const answer = q.options[q.answerIndex] ?? '';
    const headSegs: Seg[] = [
      { text: `${i + 1}. `, bold: true, color: BRAND },
      { text: `${LETTERS[q.answerIndex]})  `, bold: true, color: BRAND },
      { text: answer, bold: true },
    ];
    ensureSpace(doc, estimate(doc, headSegs, BODY, width) + estimate(doc, q.explanation, 9.5, width - 18) + 10);
    write(doc, headSegs);
    doc.moveDown(0.2);
    write(doc, q.explanation, { x: MARGIN.left + 18, width: width - 18, size: 9.5, color: MUTED });
    doc.moveDown(0.8);
  });

  drawFrame(doc, title, 'Quiz');
  doc.end();
  return out;
}

/** Builds one PDF. */
export function buildPdf(
  type: PdfType,
  title: string,
  material: { notes: Notes; flashcards: Flashcard[]; quiz: QuizQuestion[] },
): Promise<Buffer> {
  switch (type) {
    case 'notes':
      return notesPdf(title, material.notes);
    case 'flashcards':
      return flashcardsPdf(title, material.flashcards);
    case 'quiz':
      return quizPdf(title, material.quiz);
  }
}
