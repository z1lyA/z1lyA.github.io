import sharp from 'sharp';
import fs from 'fs';
import path from 'path';

// 给图片叠加横向百分比刻度线，方便肉眼指认裁剪位置
const targets = [
  'gis-taishan-landuse.webp',
  'sa-autocorrelation.webp',
  'sa-isochrone.webp',
];

const srcDir = path.resolve('src/assets/maps');
const outDir = path.resolve('H:/Users/zJJ/WorkBuddy/blog开发/裁剪定位');
fs.mkdirSync(outDir, { recursive: true });

for (const f of targets) {
  const src = path.join(srcDir, f);
  const meta = await sharp(src).metadata();
  const W = meta.width, H = meta.height;

  // 每 5% 画一条线，每 10% 加粗+标数字
  let lines = '';
  for (let p = 5; p < 100; p += 5) {
    const y = Math.round(H * p / 100);
    const major = p % 10 === 0;
    lines += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="${major ? '#ff0000' : '#ff8800'}" stroke-width="${major ? 4 : 2}" stroke-dasharray="${major ? '' : '12,8'}" opacity="0.85"/>`;
    if (major) {
      const fs2 = Math.max(28, Math.round(W / 40));
      lines += `<rect x="8" y="${y - fs2 - 6}" width="${fs2 * 3.2}" height="${fs2 + 10}" fill="#000" opacity="0.75"/>`;
      lines += `<text x="16" y="${y - 8}" font-size="${fs2}" fill="#fff" font-family="monospace" font-weight="bold">${p}%</text>`;
    }
  }

  const svg = Buffer.from(
    `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${lines}</svg>`
  );

  const outPath = path.join(outDir, f.replace('.webp', '_标尺.jpg'));
  await sharp(src)
    .composite([{ input: svg, top: 0, left: 0 }])
    .jpeg({ quality: 88 })
    .toFile(outPath);

  console.log(`${f}  ${W}x${H}  →  ${path.basename(outPath)}`);
}
console.log(`\n输出目录: ${outDir}`);