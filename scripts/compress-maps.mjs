import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

const dir = path.resolve('src/assets/maps');
const files = fs.readdirSync(dir).filter(f => !f.endsWith('.json'));

const maxW = 2000;        // 地图作品 2000px 宽足够清晰（视网膜屏已超清）
const quality = 82;       // webp 视觉无损阈值

const summary = [];
for (const f of files) {
  const src = path.join(dir, f);
  const base = f.replace(/\.[^.]+$/, '');
  const dst = path.join(dir, base + '.webp');

  const meta = await sharp(src).metadata();
  const before = fs.statSync(src).size;
  const w = Math.min(meta.width, maxW);
  const ratio = w / meta.width;
  const h = Math.round(meta.height * ratio);

  await sharp(src)
    .resize({ width: w, withoutEnlargement: true })
    .webp({ quality, effort: 4 })
    .toFile(dst);

  const after = fs.statSync(dst).size;
  summary.push({
    file: f,
    dim: `${meta.width}x${meta.height}`,
    outDim: `${w}x${h}`,
    kb: (before / 1024 / 1024).toFixed(1),
    webpKb: (after / 1024 / 1024).toFixed(2),
    pct: (100 * (1 - after / before)).toFixed(0)
  });
  // 删除原始 png/jpg，只保留 webp（构建体积也小）
  fs.unlinkSync(src);
}

const totalBefore = summary.reduce((a, s) => a + parseFloat(s.kb) * 1024 * 1024, 0);
const totalAfter = summary.reduce((a, s) => a + parseFloat(s.webpKb) * 1024 * 1024, 0);
console.log('FILE'.padEnd(34), 'DIM'.padEnd(12), '→ NEW'.padEnd(12), 'OLD'.padStart(8), '→ NEW'.padStart(8), 'SHRINK');
for (const s of summary) {
  console.log(
    s.file.padEnd(34),
    s.dim.padEnd(12),
    s.outDim.padEnd(12),
    (s.kb + 'MB').padStart(8),
    (s.webpKb + 'MB').padStart(8),
    s.pct + '%'
  );
}
console.log('─'.repeat(96));
console.log(`TOTAL: ${(totalBefore/1024/1024).toFixed(1)}MB → ${(totalAfter/1024/1024).toFixed(1)}MB  (节省 ${(100*(1-totalAfter/totalBefore)).toFixed(0)}%)`);