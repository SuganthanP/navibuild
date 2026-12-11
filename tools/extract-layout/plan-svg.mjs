/**
 * Numbered plan of every floor, for labelling rooms against.
 * Drawing-office conventions on purpose: this is a document to mark up,
 * not a piece of product UI.
 */

const FILL = {
  department: '#DCEAF6',
  corridor: '#FAFCFE',
  vertical: '#E2DCF6',
  facility: '#E9EEF2',
  waiting: '#FFF4DB',
  emergency: '#FBE2E6',
  entrance: '#D9F2E4',
};

const PAD = 34;
const GAP = 64;
const HEADER = 74;

export function renderPlan(plans) {
  const { minX, minY, maxX, maxY } = plans[0].bounds;
  const w = maxX - minX;
  const h = maxY - minY;
  const totalW = PAD * 2 + w * plans.length + GAP * (plans.length - 1);
  const totalH = PAD * 2 + HEADER + h + 42;

  const parts = [];
  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${totalW * 2}" height="${totalH * 2}" viewBox="0 0 ${totalW} ${totalH}" font-family="Inter, system-ui, sans-serif">`,
    `<rect width="${totalW}" height="${totalH}" fill="#ffffff"/>`,
  );

  plans.forEach((plan, i) => {
    const ox = PAD + i * (w + GAP);
    const oy = PAD + HEADER;
    // Model y runs north-up; SVG y runs down, so the group is flipped.
    parts.push(
      `<text x="${ox}" y="${PAD + 20}" font-size="19" font-weight="700" fill="#0B2545">${plan.meta.name}</text>`,
      `<text x="${ox}" y="${PAD + 42}" font-size="11" fill="#3C5E8F">section z = ${plan.meta.sectionZ} mm · ${plan.rooms.length} spaces · ${w} × ${h} mm</text>`,
      `<g transform="translate(${ox},${oy + h}) scale(1,-1) translate(${-minX},${-minY})">`,
    );

    for (const room of plan.rooms) {
      const points = room.polygon.map((p) => p.join(',')).join(' ');
      parts.push(
        `<polygon points="${points}" fill="${FILL[room.kind] ?? '#eee'}" stroke="#8CA6C7" stroke-width="0.8"/>`,
      );
    }

    for (const wall of plan.walls) {
      parts.push(
        `<line x1="${wall.from[0]}" y1="${wall.from[1]}" x2="${wall.to[0]}" y2="${wall.to[1]}" stroke="#0B2545" stroke-width="2.4" stroke-linecap="square"/>`,
      );
    }

    for (const stair of plan.stairs) {
      const { minX: a, minY: b, maxX: c, maxY: d } = stair.footprint;
      parts.push(
        `<rect x="${a}" y="${b}" width="${c - a}" height="${d - b}" fill="none" stroke="#5B4BB7" stroke-width="1.6" stroke-dasharray="6 4"/>`,
      );
      const steps = stair.treads;
      const alongX = c - a > d - b;
      for (let s = 1; s < steps; s++) {
        const t = s / steps;
        if (alongX) {
          const x = a + (c - a) * t;
          parts.push(`<line x1="${x}" y1="${b}" x2="${x}" y2="${d}" stroke="#5B4BB7" stroke-width="0.6"/>`);
        } else {
          const y = b + (d - b) * t;
          parts.push(`<line x1="${a}" y1="${y}" x2="${c}" y2="${y}" stroke="#5B4BB7" stroke-width="0.6"/>`);
        }
      }
      parts.push(
        `<circle cx="${stair.bottom[0]}" cy="${stair.bottom[1]}" r="4" fill="#5B4BB7"/>`,
        `<circle cx="${stair.top[0]}" cy="${stair.top[1]}" r="4" fill="none" stroke="#5B4BB7" stroke-width="2"/>`,
      );
    }

    for (const sign of plan.signs) {
      parts.push(
        `<rect x="${sign.at[0] - sign.width / 2}" y="${sign.at[1] - 1.5}" width="${sign.width}" height="3" fill="#D7263D"/>`,
      );
    }

    for (const room of plan.rooms) {
      if (!room.door) continue;
      parts.push(
        `<circle cx="${room.door[0]}" cy="${room.door[1]}" r="5" fill="#ffffff" stroke="#D7263D" stroke-width="2"/>`,
      );
    }
    parts.push('</g>');

    // Numbers are drawn unflipped so the text is the right way up.
    for (const room of plan.rooms) {
      const x = ox + (room.centroid[0] - minX);
      const y = oy + h - (room.centroid[1] - minY);
      const n = room.id.split('_').at(-1);
      parts.push(
        `<circle cx="${x}" cy="${y}" r="13" fill="#0B2545"/>`,
        `<text x="${x}" y="${y + 5}" font-size="14" font-weight="700" fill="#ffffff" text-anchor="middle">${Number(n)}</text>`,
        `<text x="${x}" y="${y + 29}" font-size="9.5" fill="#3C5E8F" text-anchor="middle">${room.id} · ${room.kind}</text>`,
        `<text x="${x}" y="${y + 41}" font-size="9" fill="#8CA6C7" text-anchor="middle">${Math.round(room.box?.maxX - room.box?.minX) || Math.round(Math.max(...room.polygon.map((p) => p[0])) - Math.min(...room.polygon.map((p) => p[0])))} × ${Math.round(Math.max(...room.polygon.map((p) => p[1])) - Math.min(...room.polygon.map((p) => p[1])))} mm</text>`,
      );
    }
  });

  const legend = [
    ['#DCEAF6', 'room'],
    ['#FAFCFE', 'circulation'],
    ['#E2DCF6', 'stair void'],
    ['#D7263D', 'signage plate / inferred door'],
  ];
  legend.forEach(([colour, text], i) => {
    const x = PAD + i * 180;
    const y = totalH - 18;
    parts.push(
      `<rect x="${x}" y="${y - 9}" width="13" height="13" fill="${colour}" stroke="#8CA6C7" stroke-width="0.8"/>`,
      `<text x="${x + 20}" y="${y + 1}" font-size="11" fill="#3C5E8F">${text}</text>`,
    );
  });

  parts.push('</svg>');
  return parts.join('\n');
}
