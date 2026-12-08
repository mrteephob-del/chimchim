import {
  getEffectiveFlavorPrice,
  type FlavorSummaryRow,
  type ProjectConfig,
  type TasteRecord,
} from '../types';
import { formatDateThaiDisplay, sanitizeFilenameSegment } from './dateFormat';

export interface TopReasonItem {
  tag: string;
  count: number;
}

export function findWinningFlavor(summaryRows: FlavorSummaryRow[]): FlavorSummaryRow | null {
  if (summaryRows.length === 0) return null;
  let winner = summaryRows[0];
  for (const row of summaryRows) {
    if (
      row.buyPercent > winner.buyPercent ||
      (row.buyPercent === winner.buyPercent && row.buyCount > winner.buyCount)
    ) {
      winner = row;
    }
  }
  return winner.buyCount > 0 ? winner : null;
}

export function getTopReasons(records: TasteRecord[], limit = 4): TopReasonItem[] {
  const map = new Map<string, number>();
  for (const rec of records) {
    const parts = rec.reason
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const part of parts) {
      map.set(part, (map.get(part) ?? 0) + 1);
    }
  }
  return Array.from(map.entries())
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

export function buildLineSummaryText(
  records: TasteRecord[],
  summaryRows: FlavorSummaryRow[],
  config: ProjectConfig
): string {
  const total = records.length;
  const buy = records.filter((r) => r.decision === 'ซื้อ').length;
  const noBuy = total - buy;
  const buyPct = total === 0 ? 0 : (buy / total) * 100;
  const winner = findWinningFlavor(summaryRows);
  const topReasons = getTopReasons(records, 3);

  const lines: string[] = [];
  lines.push(`📊 ผลการทดลองชิม${config.brand ? ` — ${config.brand}` : ''}`);
  const metaParts: string[] = [`📅 ${formatDateThaiDisplay(config.testDate)}`];
  if (config.originCountry) metaParts.push(`🌏 นำเข้า: ${config.originCountry}`);
  lines.push(metaParts.join(' | '));
  lines.push('');
  lines.push(`👥 ชิมทั้งหมด: ${total} รายการ`);
  lines.push(`✅ ซื้อ: ${buy} | ❌ ไม่ซื้อ: ${noBuy} (${buyPct.toFixed(1)}%)`);

  if (winner) {
    lines.push(
      `🏆 อันดับ 1: ${winner.flavor} (${(winner.buyPercent * 100).toFixed(1)}% ซื้อ · ${winner.buyCount}/${winner.totalCount})`
    );
  }

  if (summaryRows.length > 0) {
    lines.push('');
    lines.push('🍜 สรุปแยกตามรสชาติ:');
    summaryRows.forEach((row, idx) => {
      const p = getEffectiveFlavorPrice(config, row.flavor);
      const priceLabel = p ? ` (${p}฿)` : '';
      const medal = winner && winner.flavor === row.flavor ? '🏆' : `${idx + 1}.`;
      lines.push(
        `${medal} ${row.flavor}${priceLabel}: ซื้อ ${row.buyCount}/${row.totalCount} (${(
          row.buyPercent * 100
        ).toFixed(1)}%)`
      );
    });
  }

  if (topReasons.length > 0) {
    lines.push('');
    lines.push(
      `💬 เหตุผลยอดฮิต: ${topReasons.map((r) => `${r.tag} (${r.count})`).join(', ')}`
    );
  }

  return lines.join('\n');
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function renderSummaryCardDataUrl(
  records: TasteRecord[],
  summaryRows: FlavorSummaryRow[],
  config: ProjectConfig
): string {
  const W = 1080;
  const visibleRows = summaryRows.slice(0, 8);
  const topReasons = getTopReasons(records, 4);
  const winner = findWinningFlavor(summaryRows);

  const total = records.length;
  const buy = records.filter((r) => r.decision === 'ซื้อ').length;
  const noBuy = total - buy;
  const buyPct = total === 0 ? 0 : (buy / total) * 100;

  // Calculate dynamic canvas height so nothing gets cramped or cut off
  const headerH = 260;
  const kpiH = 156;
  const winnerH = winner ? 148 : 0;
  const barsHeaderH = 74;
  const barRowH = 92;
  const barsBlockH = barsHeaderH + Math.max(1, visibleRows.length) * barRowH + 28;
  const reasonsBlockH = topReasons.length > 0 ? 150 : 0;
  const footerH = 88;
  const H = Math.max(
    1060,
    headerH + kpiH + winnerH + barsBlockH + reasonsBlockH + footerH + 90
  );

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;
  const fontStack =
    '"Sukhumvit Set", "Thonburi", "Sarabun", -apple-system, BlinkMacSystemFont, "Noto Sans Thai", sans-serif';

  // Canvas background
  const bgGrad = ctx.createLinearGradient(0, 0, 0, H);
  bgGrad.addColorStop(0, '#f8fafc');
  bgGrad.addColorStop(1, '#eef2f7');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, W, H);

  // Header emerald gradient banner
  const headGrad = ctx.createLinearGradient(0, 0, W, headerH);
  headGrad.addColorStop(0, '#0f172a');
  headGrad.addColorStop(0.55, '#14532d');
  headGrad.addColorStop(1, '#15803d');
  ctx.fillStyle = headGrad;
  ctx.fillRect(0, 0, W, headerH);

  // Subtle decorative circles
  ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.arc(W - 90, 60, 170, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(W - 220, headerH - 20, 110, 0, Math.PI * 2);
  ctx.fill();

  // Header text
  ctx.fillStyle = '#bbf7d0';
  ctx.font = `700 28px ${fontStack}`;
  ctx.fillText('TASTE TEST SUMMARY', 64, 78);

  ctx.fillStyle = '#ffffff';
  ctx.font = `800 54px ${fontStack}`;
  const mainHeading = config.brand ? `ผลการทดลองชิม · ${config.brand}` : 'ผลการทดลองชิม';
  ctx.fillText(mainHeading, 64, 152, W - 128);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.86)';
  ctx.font = `600 30px ${fontStack}`;
  const subParts = [formatDateThaiDisplay(config.testDate)];
  if (config.originCountry) subParts.push(`นำเข้าจาก${config.originCountry}`);
  ctx.fillText(subParts.join('  •  '), 64, 210, W - 128);

  let y = headerH + 34;

  // 4 KPI Cards
  const cardGap = 20;
  const kpiW = (W - 128 - cardGap * 3) / 4;
  const kpis = [
    { label: 'ชิมทั้งหมด', value: `${total}`, color: '#0f172a', accent: '#64748b' },
    { label: 'ซื้อ', value: `${buy}`, color: '#16a34a', accent: '#16a34a' },
    { label: 'ไม่ซื้อ', value: `${noBuy}`, color: '#dc2626', accent: '#dc2626' },
    { label: '% ซื้อรวม', value: `${buyPct.toFixed(1)}%`, color: '#0f766e', accent: '#0d9488' },
  ];

  kpis.forEach((k, idx) => {
    const x = 64 + idx * (kpiW + cardGap);
    drawRoundedRect(ctx, x, y, kpiW, 134, 24);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Accent bar
    drawRoundedRect(ctx, x + 28, y + 16, kpiW - 56, 7, 4);
    ctx.fillStyle = k.accent;
    ctx.fill();

    ctx.fillStyle = k.color;
    ctx.font = `800 46px ${fontStack}`;
    ctx.textAlign = 'center';
    ctx.fillText(k.value, x + kpiW / 2, y + 84);

    ctx.fillStyle = '#64748b';
    ctx.font = `600 24px ${fontStack}`;
    ctx.fillText(k.label, x + kpiW / 2, y + 118);
  });
  ctx.textAlign = 'left';
  y += kpiH + 14;

  // Winner Spotlight Banner
  if (winner) {
    drawRoundedRect(ctx, 64, y, W - 128, 126, 26);
    const winGrad = ctx.createLinearGradient(64, y, W - 64, y + 126);
    winGrad.addColorStop(0, '#fffbeb');
    winGrad.addColorStop(1, '#fef3c7');
    ctx.fillStyle = winGrad;
    ctx.fill();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.fillStyle = '#b45309';
    ctx.font = `800 26px ${fontStack}`;
    ctx.fillText('🏆  รสชาติยอดนิยมอันดับ 1', 100, y + 48);

    const winPrice = getEffectiveFlavorPrice(config, winner.flavor);
    ctx.fillStyle = '#0f172a';
    ctx.font = `800 40px ${fontStack}`;
    ctx.fillText(
      `${winner.flavor}${winPrice ? ` (${winPrice} บาท)` : ''}`,
      100,
      y + 100,
      W - 420
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#15803d';
    ctx.font = `800 48px ${fontStack}`;
    ctx.fillText(`${(winner.buyPercent * 100).toFixed(1)}%`, W - 100, y + 72);
    ctx.fillStyle = '#475569';
    ctx.font = `600 24px ${fontStack}`;
    ctx.fillText(`ซื้อ ${winner.buyCount} / ${winner.totalCount} คน`, W - 100, y + 106);
    ctx.textAlign = 'left';

    y += winnerH;
  }

  // Flavor Comparison Card
  drawRoundedRect(ctx, 64, y, W - 128, barsBlockH, 28);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = `800 32px ${fontStack}`;
  ctx.fillText('สรุปยอดซื้อแยกตามรสชาติ', 102, y + 54);

  let rowY = y + barsHeaderH + 10;
  visibleRows.forEach((row) => {
    const pct = row.buyPercent * 100;
    const isWin = winner && winner.flavor === row.flavor;
    const p = getEffectiveFlavorPrice(config, row.flavor);

    ctx.fillStyle = '#0f172a';
    ctx.font = `700 28px ${fontStack}`;
    ctx.fillText(
      `${isWin ? '🏆 ' : ''}${row.flavor}${p ? `  ·  ${p}฿` : ''}`,
      102,
      rowY + 26,
      560
    );

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0f766e';
    ctx.font = `800 28px ${fontStack}`;
    ctx.fillText(`${pct.toFixed(1)}%`, W - 102, rowY + 26);

    ctx.fillStyle = '#64748b';
    ctx.font = `600 22px ${fontStack}`;
    ctx.fillText(`ซื้อ ${row.buyCount}  ·  ไม่ซื้อ ${row.noBuyCount}`, W - 245, rowY + 26);
    ctx.textAlign = 'left';

    // Track
    const barX = 102;
    const barW = W - 204;
    const barY = rowY + 42;
    drawRoundedRect(ctx, barX, barY, barW, 22, 11);
    ctx.fillStyle = '#e2e8f0';
    ctx.fill();

    // Fill
    const fillW = Math.max(pct > 0 ? 24 : 0, (barW * Math.min(100, pct)) / 100);
    if (fillW > 0) {
      drawRoundedRect(ctx, barX, barY, fillW, 22, 11);
      const bGrad = ctx.createLinearGradient(barX, barY, barX + fillW, barY);
      if (isWin) {
        bGrad.addColorStop(0, '#16a34a');
        bGrad.addColorStop(1, '#10b981');
      } else {
        bGrad.addColorStop(0, '#0f172a');
        bGrad.addColorStop(1, '#334155');
      }
      ctx.fillStyle = bGrad;
      ctx.fill();
    }

    rowY += barRowH;
  });

  y += barsBlockH + 22;

  // Top Reasons Card
  if (topReasons.length > 0) {
    drawRoundedRect(ctx, 64, y, W - 128, 128, 24);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = '#475569';
    ctx.font = `700 24px ${fontStack}`;
    ctx.fillText('เหตุผลที่ผู้ชิมพูดถึงบ่อยที่สุด', 100, y + 44);

    let px = 100;
    const py = y + 66;
    ctx.font = `700 24px ${fontStack}`;
    for (const item of topReasons) {
      const label = `${item.tag} (${item.count})`;
      const textW = ctx.measureText(label).width;
      const pillW = textW + 34;
      if (px + pillW > W - 96) break;

      drawRoundedRect(ctx, px, py, pillW, 44, 22);
      ctx.fillStyle = '#f1f5f9';
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillText(label, px + 17, py + 31);
      px += pillW + 12;
    }
    y += reasonsBlockH;
  }

  // Footer
  ctx.textAlign = 'center';
  ctx.fillStyle = '#94a3b8';
  ctx.font = `600 22px ${fontStack}`;
  ctx.fillText('บันทึกโดย ชิมชิม · Offline Taste Test Logger', W / 2, H - 36);
  ctx.textAlign = 'left';

  return canvas.toDataURL('image/png');
}

export function downloadSummaryPng(dataUrl: string, config: ProjectConfig): string {
  const slug = sanitizeFilenameSegment(config.brand || config.projectName || 'ผลชิม');
  const filename = `สรุปผลชิม_${slug}_${config.testDate}.png`;
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return filename;
}
