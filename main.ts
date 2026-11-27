// The World in One Day — Friday 27 November 2026.
//
// A one-page newspaper front page drawn entirely in code: a masthead with
// the day, one lead story and five more panels, each with a small drawn
// picture, a headline and a short summary. No image is loaded from disk
// and nothing is fetched: every pixel is painted here, then the picture
// is written out as a PNG with a hand-rolled encoder (zlib for the image
// data, a small CRC table for the chunks). The program takes no input, so
// two runs always write the same bytes.
//
// Run it with: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

// ---------------------------------------------------------------------------
// A 5x7 pixel font, drawn from scratch. One row per string, "#" is a lit
// pixel. Only capitals, digits and the punctuation the headlines need.
// ---------------------------------------------------------------------------

const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11111", "00010", "00100", "00010", "00001", "10001", "01110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "01100", "01100"],
  ",": ["00000", "00000", "00000", "00000", "01100", "00100", "01000"],
  "'": ["00100", "00100", "01000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "01110", "00000", "00000", "00000"],
  ":": ["00000", "01100", "01100", "00000", "01100", "01100", "00000"],
  ";": ["00000", "01100", "01100", "00000", "01100", "00100", "01000"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  "?": ["01110", "10001", "00001", "00110", "00100", "00000", "00100"],
  "%": ["11001", "11010", "00010", "00100", "01000", "01011", "10011"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "(": ["00010", "00100", "01000", "01000", "01000", "00100", "00010"],
  ")": ["01000", "00100", "00010", "00010", "00010", "00100", "01000"],
  "&": ["01100", "10010", "10100", "01000", "10101", "10010", "01101"],
  $: ["00100", "01111", "10100", "01110", "00101", "11110", "00100"],
  "+": ["00000", "00100", "00100", "01110", "00100", "00100", "00000"],
  "=": ["00000", "00000", "11111", "00000", "11111", "00000", "00000"],
};

// ---------------------------------------------------------------------------
// A small canvas: an RGB buffer with filled rectangles, discs, straight
// lines and text on top. Everything is clipped to the canvas.
// ---------------------------------------------------------------------------

type RGB = [number, number, number];

class Canvas {
  readonly w: number;
  readonly h: number;
  private px: Buffer;

  constructor(w: number, h: number, bg: RGB) {
    this.w = w;
    this.h = h;
    this.px = Buffer.alloc(w * h * 3);
    this.fill(0, 0, w, h, bg);
  }

  set(x: number, y: number, c: RGB): void {
    // Round: a fractional coordinate would silently write nowhere, since
    // a typed array only stores whole indices.
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 3;
    this.px[i] = c[0];
    this.px[i + 1] = c[1];
    this.px[i + 2] = c[2];
  }

  fill(x: number, y: number, w: number, h: number, c: RGB): void {
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const x1 = Math.min(this.w, x + w);
    const y1 = Math.min(this.h, y + h);
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) this.set(xx, yy, c);
    }
  }

  disc(cx: number, cy: number, r: number, c: RGB): void {
    for (let yy = -r; yy <= r; yy++) {
      for (let xx = -r; xx <= r; xx++) {
        if (xx * xx + yy * yy <= r * r) this.set(cx + xx, cy + yy, c);
      }
    }
  }

  line(x0: number, y0: number, x1: number, y1: number, c: RGB, thick = 1): void {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let s = 0; s <= steps; s++) {
      const x = Math.round(x0 + ((x1 - x0) * s) / steps);
      const y = Math.round(y0 + ((y1 - y0) * s) / steps);
      for (let dy = 0; dy < thick; dy++) {
        for (let dx = 0; dx < thick; dx++) this.set(x + dx, y + dy, c);
      }
    }
  }

  // Width of a string at a scale, counting one blank column between letters.
  textWidth(text: string, scale: number): number {
    let w = 0;
    for (const ch of text) {
      w += FONT[ch] ? 6 * scale : 6 * scale;
    }
    return w > 0 ? w - scale : 0;
  }

  text(x: number, y: number, text: string, scale: number, c: RGB): void {
    let cx = x;
    for (const ch of text) {
      const glyph = FONT[ch] ?? FONT[" "];
      for (let row = 0; row < 7; row++) {
        for (let col = 0; col < 5; col++) {
          if (glyph[row][col] === "1") {
            this.fill(cx + col * scale, y + row * scale, scale, scale, c);
          }
        }
      }
      cx += 6 * scale;
    }
  }

  // Greedy word wrap: returns lines that fit inside maxWidth.
  wrap(text: string, maxWidth: number, scale: number): string[] {
    const words = text.split(" ");
    const lines: string[] = [];
    let cur = "";
    for (const word of words) {
      const trial = cur ? cur + " " + word : word;
      if (this.textWidth(trial, scale) <= maxWidth || !cur) {
        cur = trial;
      } else {
        lines.push(cur);
        cur = word;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  bytes(): Buffer {
    return this.px;
  }
}

// ---------------------------------------------------------------------------
// PNG writing, by hand: signature, IHDR, one IDAT with the deflated
// scanlines (filter byte 0 on every row), IEND. CRC32 over type+data.
// ---------------------------------------------------------------------------

const CRC_TABLE: number[] = (() => {
  const table: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table.push(c >>> 0);
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(8 + data.length + 4);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "ascii");
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, "ascii"), data])), 8 + data.length);
  return out;
}

function encodePng(c: Canvas): Buffer {
  const raw = Buffer.alloc((c.w * 3 + 1) * c.h);
  const px = c.bytes();
  for (let y = 0; y < c.h; y++) {
    raw[y * (c.w * 3 + 1)] = 0;
    px.copy(raw, y * (c.w * 3 + 1) + 1, y * c.w * 3, (y + 1) * c.w * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(c.w, 0);
  ihdr.writeUInt32BE(c.h, 4);
  ihdr[8] = 8; // 8 bits per channel
  ihdr[9] = 2; // truecolour RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// ---------------------------------------------------------------------------
// Palette and the day's stories.
// ---------------------------------------------------------------------------

const PAPER: RGB = [246, 241, 227];
const INK: RGB = [26, 26, 26];
const NAVY: RGB = [22, 40, 63];
const RED: RGB = [176, 42, 42];
const GREEN: RGB = [30, 92, 58];
const GOLD: RGB = [201, 162, 39];
const WHITE: RGB = [255, 255, 255];
const CARD: RGB = [255, 255, 255];
const MUTED: RGB = [90, 90, 84];
const SKY: RGB = [214, 228, 240];
const SAND: RGB = [232, 214, 178];

interface Story {
  kicker: string;
  headline: string;
  summary: string;
  accent: RGB;
}

// ---------------------------------------------------------------------------
// Small drawn pictures, one per story. Each paints inside a square box.
// ---------------------------------------------------------------------------

function drawDrone(cv: Canvas, x: number, y: number, s: number): void {
  // A quadcopter seen from above, over a radar sweep.
  cv.fill(x, y, s, s, SKY);
  cv.line(x + 8, y + s - 10, x + s - 8, y + s - 10, NAVY, 3);
  cv.line(x + 8, y + s - 10, x + s / 2, y + 14, NAVY, 2);
  cv.line(x + s - 8, y + s - 10, x + s / 2, y + 14, NAVY, 2);
  const cx = x + s / 2;
  const cy = y + s / 2;
  cv.fill(cx - 16, cy - 8, 32, 16, INK);
  cv.fill(cx - 6, cy - 14, 12, 28, INK);
  for (const [rx, ry] of [
    [cx - 22, cy - 16],
    [cx + 22, cy - 16],
    [cx - 22, cy + 16],
    [cx + 22, cy + 16],
  ] as const) {
    cv.disc(rx, ry, 9, INK);
    cv.disc(rx, ry, 4, PAPER);
  }
  cv.disc(cx, cy, 5, RED);
}

function drawMissile(cv: Canvas, x: number, y: number, s: number): void {
  // A missile climbing past a warning triangle.
  cv.fill(x, y, s, s, SKY);
  cv.line(x + 12, y + s - 12, x + s - 12, y + s - 12, NAVY, 3);
  const mx = x + s / 2;
  cv.line(mx, y + 16, mx - 10, y + 44, INK, 6);
  cv.line(mx, y + 16, mx + 10, y + 44, INK, 6);
  cv.fill(mx - 8, y + 44, 16, 34, INK);
  cv.fill(mx - 14, y + 66, 6, 16, RED);
  cv.fill(mx + 8, y + 66, 6, 16, RED);
  cv.disc(mx, y + 84, 4, GOLD);
  cv.disc(mx, y + 92, 3, GOLD);
}

function drawDesert(cv: Canvas, x: number, y: number, s: number): void {
  // Sun over dunes, a lone post marking the border post at Sanam.
  cv.fill(x, y, s, s, SKY);
  cv.disc(x + s - 30, y + 26, 16, GOLD);
  cv.fill(x, y + s - 34, s, 34, SAND);
  cv.fill(x, y + s - 20, s, 20, [214, 186, 138]);
  cv.fill(x + s / 2 - 3, y + s - 52, 6, 34, INK);
  cv.fill(x + s / 2 - 12, y + s - 58, 24, 8, RED);
}

function drawBallot(cv: Canvas, x: number, y: number, s: number): void {
  // A ballot box with one vote going in.
  cv.fill(x, y, s, s, SKY);
  cv.fill(x + s / 2 - 26, y + 34, 52, 48, NAVY);
  cv.fill(x + s / 2 - 26, y + 34, 52, 10, RED);
  cv.fill(x + s / 2 - 10, y + 30, 20, 6, INK);
  cv.line(x + s / 2 - 14, y + 58, x + s / 2 - 4, y + 70, WHITE, 4);
  cv.line(x + s / 2 - 4, y + 70, x + s / 2 + 14, y + 48, WHITE, 4);
  cv.fill(x + 14, y + s - 14, s - 28, 4, INK);
}

function drawEnvelope(cv: Canvas, x: number, y: number, s: number): void {
  // A letter: the call-up letters sent to reservists.
  cv.fill(x, y, s, s, SKY);
  const ex = x + 16;
  const ey = y + 26;
  const ew = s - 32;
  const eh = 52;
  cv.fill(ex, ey, ew, eh, WHITE);
  cv.line(ex, ey, ex + ew / 2, ey + eh / 2, RED, 3);
  cv.line(ex + ew, ey, ex + ew / 2, ey + eh / 2, RED, 3);
  cv.fill(ex, ey, ew, 4, NAVY);
  cv.fill(ex, ey + eh - 4, ew, 4, NAVY);
}

function drawTag(cv: Canvas, x: number, y: number, s: number): void {
  // A price tag with a big cut.
  cv.fill(x, y, s, s, GREEN);
  const tx = x + 18;
  const ty = y + 26;
  cv.fill(tx, ty, 56, 40, GOLD);
  cv.line(tx + 56, ty, tx + 78, ty + 20, GOLD, 8);
  cv.line(tx + 78, ty + 20, tx + 56, ty + 40, GOLD, 8);
  cv.disc(tx + 10, ty + 20, 5, GREEN);
  cv.text(tx + 24, ty + 10, "%", 3, NAVY);
}

// ---------------------------------------------------------------------------
// Layout: masthead, one lead panel, a 2x2 grid, a sale band and a footer.
// ---------------------------------------------------------------------------

function drawPanel(
  cv: Canvas,
  x: number,
  y: number,
  w: number,
  h: number,
  story: Story,
  drawIcon: (cv: Canvas, x: number, y: number, s: number) => void,
): void {
  cv.fill(x, y, w, h, CARD);
  cv.fill(x, y, w, 6, story.accent);
  cv.fill(x, y, 1, h, MUTED);
  cv.fill(x + w - 1, y, 1, h, MUTED);
  cv.fill(x, y + h - 1, w, 1, MUTED);
  const icon = 108;
  drawIcon(cv, x + 14, y + 20, icon);
  const tx = x + 14 + icon + 16;
  const tw = w - (14 + icon + 16) - 16;
  cv.text(tx, y + 18, story.kicker, 2, RED);
  const headLines = cv.wrap(story.headline, tw, 3);
  let hy = y + 42;
  for (const line of headLines) {
    cv.text(tx, hy, line, 3, INK);
    hy += 26;
  }
  const sumLines = cv.wrap(story.summary, tw, 2);
  let sy = hy + 6;
  for (const line of sumLines.slice(0, 2)) {
    cv.text(tx, sy, line, 2, MUTED);
    sy += 18;
  }
}

function build(): Canvas {
  const W = 1024;
  const H = 1024;
  const cv = new Canvas(W, H, PAPER);
  const MX = 24;

  // Masthead.
  cv.fill(0, 0, W, 148, NAVY);
  const sub = "T H E   W O R L D   I N   O N E   D A Y";
  cv.text((W - cv.textWidth(sub, 2)) / 2, 22, sub, 2, GOLD);
  const date = "FRIDAY 27 NOVEMBER 2026";
  cv.text((W - cv.textWidth(date, 5)) / 2, 56, date, 5, WHITE);
  cv.fill(MX, 126, W - 2 * MX, 3, RED);
  cv.text(MX, 134, "SIX STORIES, ONE DAY", 2, WHITE);

  // Lead story: Kuwait.
  const lead: Story = {
    kicker: "THE GULF  -  LEAD",
    headline: "TWO ITALIANS KILLED AS DRONES HIT KUWAIT BASE",
    summary:
      "KUWAIT AND ITALY BLAME IRAN FOR THE STRIKE ON AN AIR-DEFENCE SITE. TEHRAN DENIES ANY ROLE. TWO MORE PEOPLE WERE WOUNDED.",
    accent: RED,
  };
  const lx = MX;
  const ly = 164;
  const lw = W - 2 * MX;
  const lh = 268;
  cv.fill(lx, ly, lw, lh, CARD);
  cv.fill(lx, ly, lw, 6, RED);
  cv.fill(lx, ly, 1, lh, MUTED);
  cv.fill(lx + lw - 1, ly, 1, lh, MUTED);
  cv.fill(lx, ly + lh - 1, lw, 1, MUTED);
  drawDrone(cv, lx + 20, ly + 56, 160);
  const ltx = lx + 20 + 160 + 28;
  const ltw = lw - (20 + 160 + 28) - 24;
  cv.text(ltx, ly + 26, lead.kicker, 2, RED);
  const leadHead = cv.wrap(lead.headline, ltw, 4);
  let hy = ly + 54;
  for (const line of leadHead) {
    cv.text(ltx, hy, line, 4, INK);
    hy += 34;
  }
  const leadSum = cv.wrap(lead.summary, ltw, 2);
  let sy = hy + 10;
  for (const line of leadSum) {
    cv.text(ltx, sy, line, 2, MUTED);
    sy += 18;
  }

  // Four panels in a 2x2 grid.
  const grid: Array<{ story: Story; icon: (cv: Canvas, x: number, y: number, s: number) => void }> = [
    {
      story: {
        kicker: "UKRAINE",
        headline: "KYIV WARNS OF NEW MASS STRIKE",
        summary: "TRUMP SAYS HE PRESSED PUTIN TO PULL BACK.",
        accent: NAVY,
      },
      icon: drawMissile,
    },
    {
      story: {
        kicker: "NIGER",
        headline: "13 GUARDS KILLED IN SANAM ATTACK",
        summary: "GUNMEN HIT A GUARD POST NEAR THE MALI BORDER.",
        accent: GOLD,
      },
      icon: drawDesert,
    },
    {
      story: {
        kicker: "NEW ZEALAND",
        headline: "COALITION ONE SEAT SHORT OF MAJORITY",
        summary: "THE RULING BLOC NEEDS A PARTNER.",
        accent: GREEN,
      },
      icon: drawBallot,
    },
    {
      story: {
        kicker: "BRITAIN",
        headline: "UK WRITES TO 100,000 RESERVISTS",
        summary: "FIRST SUCH CHECK SINCE THE COLD WAR. NO CALL-UP.",
        accent: RED,
      },
      icon: drawEnvelope,
    },
  ];
  const gx = MX;
  const gy = 448;
  const gw = (W - 2 * MX - 16) / 2;
  const gh = 156;
  for (let i = 0; i < 4; i++) {
    const px = gx + (i % 2) * (gw + 16);
    const py = gy + Math.floor(i / 2) * (gh + 16);
    drawPanel(cv, px, py, gw, gh, grid[i].story, grid[i].icon);
  }

  // Sale band: Black Friday.
  const bx = MX;
  const by = 792;
  const bw = W - 2 * MX;
  const bh = 156;
  cv.fill(bx, by, bw, bh, GREEN);
  drawTag(cv, bx + 20, by + 18, 120);
  const btx = bx + 20 + 120 + 28;
  const btw = bw - (20 + 120 + 28) - 24;
  cv.text(btx, by + 22, "BLACK FRIDAY", 2, GOLD);
  const saleHead = cv.wrap("THE SALES ARE OPEN AS SHOPPERS HUNT RECORD DEALS", btw, 3);
  let shy = by + 48;
  for (const line of saleHead) {
    cv.text(btx, shy, line, 3, WHITE);
    shy += 26;
  }
  const saleSum = cv.wrap("AMAZON AND APPLE OPEN THEIR BIGGEST SALES. AIRPODS PRO 3 AT $149.", btw, 2);
  let ssy = shy + 8;
  for (const line of saleSum) {
    cv.text(btx, ssy, line, 2, [220, 235, 220]);
    ssy += 18;
  }

  // Footer.
  cv.fill(MX, 964, W - 2 * MX, 2, INK);
  const foot = "SIX STORIES FROM REPORTS OF FRIDAY 27 NOVEMBER 2026";
  cv.text((W - cv.textWidth(foot, 2)) / 2, 978, foot, 2, MUTED);

  return cv;
}

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "entry.png"), encodePng(build()));
