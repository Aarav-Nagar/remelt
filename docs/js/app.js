import { PARTS, loadOnSupport } from './parts.js';
import { MATERIALS, SOURCES } from './materials.js';
import { PP_RECYCLED_SHEETS, PP_VIRGIN_SHEETS } from './pp-sheets.js';
import { PRECOMPUTED } from './precomputed.js';
import { unpack } from './pack.js';
import { allowedC, size, compare, breakEven, pairings } from './sizing.js';

const PART_IDS = Object.keys(PARTS);
const MAT_IDS = Object.keys(MATERIALS);

const state = {
  partId: 'bracket',
  materialId: 'hdpe',
  rule: 'cut',
  view: 'overlay',
  force: PARTS.bracket.force,
  limit: PARTS.bracket.limit,
  load: { ...PARTS.bracket.load },
  supports: PARTS.bracket.supports.map(s => ({ ...s })),
  curves: {},
  customActive: false,
  jobId: 0,
  resultsData: null,
  validationData: null,
};

for (const id of PART_IDS) {
  const { nx, ny } = PARTS[id];
  state.curves[id] = PRECOMPUTED[id].map(entry => ({
    share: entry.share,
    c: entry.c,
    design: unpack(entry.design, nx * ny),
  }));
}

let customCurve = null;
let lastCurve = null;
let solvingCustom = false;
let solveProgress = 0;
let worker = null;
let dragTimer = null;

const el = id => document.getElementById(id);

function currentPart() {
  return PARTS[state.partId];
}

function currentCurve() {
  return state.customActive ? (customCurve || (solvingCustom ? lastCurve : null)) : state.curves[state.partId];
}

function pickShape(curve, share) {
  if (!curve || !curve.length) return null;
  if (share == null) return null;
  let best = curve[0];
  let bestDist = Math.abs(curve[0].share - share);
  for (const row of curve) {
    const d = Math.abs(row.share - share);
    if (d < bestDist) { best = row; bestDist = d; }
  }
  return best;
}

function carbonPair(mat, rule) {
  const cv = mat.carbon[rule].virgin[0];
  const cr = (mat.carbon[rule].recycledFrom ? mat.carbon[rule].recycledFrom(cv) : mat.carbon[rule].recycled)[0];
  return { cv, cr };
}

function evalMaterial(curve, part, matKey) {
  const mat = MATERIALS[matKey];
  const loadSpec = { force: state.force, limit: state.limit, thickness: part.thickness[matKey] };
  const { cv, cr } = carbonPair(mat, state.rule);
  const v = size(curve, part, loadSpec, mat.virgin.modulus.typ, mat.virgin.density.typ, cv);
  const r = size(curve, part, loadSpec, mat.recycled.modulus.typ, mat.recycled.density.typ, cr);
  const full = compare(curve, part, loadSpec, mat, { distinct: true });
  const be = breakEven(curve, part, loadSpec, mat, state.rule);
  const pp = mat.virgin.sheets ? pairings(curve, part, loadSpec, mat, state.rule) : null;
  return { matKey, mat, loadSpec, v, r, full, be, pp };
}

const fmtMass = kg => kg == null ? 'Exceeds solid plate' : kg < 1 ? `${(kg * 1000).toFixed(1)} g` : `${kg.toFixed(2)} kg`;
const fmtCo2 = kg => kg == null ? 'N/A' : kg < 1 ? `${kg.toFixed(3)} kg CO2e` : `${kg.toFixed(2)} kg CO2e`;
const fmtPct = s => s == null ? '—' : `${(s * 100).toFixed(1)}%`;

function setStatus(msg, warn = false) {
  const node = el('solve-status');
  node.textContent = msg;
  node.classList.toggle('warn', warn);
}

function cancelSolve() {
  clearTimeout(dragTimer);
  state.jobId++;
  if (worker) worker.terminate();
  worker = null;
  solvingCustom = false;
  solveProgress = 0;
}

function initWorker() {
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onerror = () => {
    solvingCustom = false;
    setStatus('Could not start the solver. Reset the pins or reload the page.', true);
    renderAll();
  };
  worker.onmessage = ({ data }) => {
    if (data.jobId !== state.jobId) return;
    if (data.type === 'invalid') {
      solvingCustom = false;
      customCurve = null;
      lastCurve = null;
      setStatus('Load touches a support: move pins apart to load the beam.', true);
      renderAll();
      return;
    }
    if (data.type === 'progress') {
      solveProgress = data.stepIndex / data.totalSteps;
      setStatus(`Carving custom layout (${data.stepIndex}/${data.totalSteps}, ${Math.round(data.share * 100)}% fill, iter ${data.iterations})…`);
      drawCanvas(currentEvalActive());
      return;
    }
    if (data.type === 'done') {
      solvingCustom = false;
      solveProgress = 1;
      lastCurve = null;
      customCurve = data.curve.map(d => ({
        share: d.share,
        c: d.c,
        design: d.design instanceof Uint8Array ? d.design : new Uint8Array(d.design),
      }));
      renderAll();
      setStatus(`Solved custom pins at 6 fills. ${data.curve.length} points on the stiffness curve.`);
    }
    if (data.type === 'error') {
      solvingCustom = false;
      setStatus(`Could not solve this layout (${data.message}). Try placing supports on opposite ends or edges.`, true);
      renderAll();
    }
  };
}

function scheduleCustomSolve() {
  const prevCurve = customCurve || lastCurve || state.curves[state.partId];
  cancelSolve();
  customCurve = null;
  state.customActive = true;
  const part = currentPart();
  if (loadOnSupport(part, state.load, state.supports)) {
    lastCurve = null;
    renderAll();
    setStatus('Load sits right on a support — move the load or support pin apart.', true);
    return;
  }
  lastCurve = prevCurve;
  solvingCustom = true;
  solveProgress = 0;
  renderAll();
  const jobId = state.jobId;
  setStatus('Working out the new shape in your browser (about 5–10 s)…');
  dragTimer = setTimeout(() => {
    if (!worker) initWorker();
    worker.postMessage({
      jobId,
      partId: state.partId,
      load: { ...state.load },
      supports: state.supports.map(s => ({ ...s })),
    });
  }, 90);
}

function renderTabs() {
  const host = el('part-tabs');
  host.replaceChildren(...PART_IDS.map(id => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'part-tab';
    btn.dataset.part = id;
    btn.textContent = PARTS[id].name;
    btn.setAttribute('aria-pressed', String(id === state.partId));
    btn.addEventListener('click', () => selectPart(id));
    return btn;
  }));
}

function selectPart(id) {
  state.partId = id;
  const part = currentPart();
  state.force = part.force;
  state.limit = part.limit;
  state.load = { ...part.load };
  state.supports = part.supports.map(s => ({ ...s }));
  state.customActive = false;
  customCurve = null;
  lastCurve = null;
  cancelSolve();
  const fs = el('force-slider');
  fs.min = part.forceRange[0]; fs.max = part.forceRange[1]; fs.step = part.forceRange[2]; fs.value = state.force;
  const ls = el('limit-slider');
  ls.min = part.limitRange[0]; ls.max = part.limitRange[1]; ls.step = part.limitRange[2]; ls.value = state.limit;
  setStatus('Loaded precomputed shapes. Drag load or support pins to work out a new shape in your browser.');
  renderAll();
}

function canvasGeometry(canvas, part) {
  const w = canvas.width;
  const padX = 58, padY = 58;
  const availW = w - 2 * padX;
  const boxH = Math.max(150, Math.round(availW * (part.h / part.w)));
  const h = boxH + 2 * padY;
  if (canvas.height !== h) canvas.height = h;
  return { padX, padY, boxW: availW, boxH, w, h };
}

function currentEvalActive() {
  const curve = currentCurve();
  if (!curve) return null;
  return evalMaterial(curve, currentPart(), state.materialId);
}

function drawCells(ctx, shape, part, ox, oy, cw, ch, fill) {
  if (!shape) return;
  ctx.fillStyle = fill;
  for (let ex = 0; ex < part.nx; ex++) {
    for (let ey = 0; ey < part.ny; ey++) {
      if (shape[ex * part.ny + ey]) {
        ctx.fillRect(ox + ex * cw, oy + ey * ch, Math.ceil(cw), Math.ceil(ch));
      }
    }
  }
}

function drawPerimeter(ctx, shape, part, ox, oy, cw, ch, color, width = 2) {
  if (!shape) return;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  for (let ex = 0; ex < part.nx; ex++) {
    for (let ey = 0; ey < part.ny; ey++) {
      const idx = ex * part.ny + ey;
      if (!shape[idx]) continue;
      const x0 = ox + ex * cw, y0 = oy + ey * ch;
      if (ex === 0 || !shape[(ex - 1) * part.ny + ey]) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + ch); }
      if (ex === part.nx - 1 || !shape[(ex + 1) * part.ny + ey]) { ctx.moveTo(x0 + cw, y0); ctx.lineTo(x0 + cw, y0 + ch); }
      if (ey === 0 || !shape[ex * part.ny + ey - 1]) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cw, y0); }
      if (ey === part.ny - 1 || !shape[ex * part.ny + ey + 1]) { ctx.moveTo(x0, y0 + ch); ctx.lineTo(x0 + cw, y0 + ch); }
    }
  }
  ctx.stroke();
}

function drawCanvas(evalActive) {
  const part = currentPart();
  const curve = currentCurve();
  const canvas = el('part-canvas');
  const { padX, padY, boxW, boxH, w, h } = canvasGeometry(canvas, part);
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Blueprint drafting paper background + subtle grid
  ctx.fillStyle = '#f5f3ee';
  ctx.fillRect(0, 0, w, h);

  // Pick nearest shapes from current curve
  const rShape = pickShape(curve, evalActive?.r.share)?.design;
  const vShape = pickShape(curve, evalActive?.v.share)?.design;

  ctx.save();
  if (solvingCustom) ctx.globalAlpha = 0.4;

  if (state.view === 'split') {
    const gap = 36;
    const halfW = (boxW - gap) / 2;
    const halfH = Math.round(halfW * (part.h / part.w));
    const topY = padY + Math.round((boxH - halfH) / 2);
    const cw = halfW / part.nx;
    const ch = halfH / part.ny;
    const panels = [
      { ox: padX, title: `Virgin (${fmtPct(evalActive?.v.share)} · ${fmtMass(evalActive?.v.mass)})`, shape: vShape, color: '#9e520f' },
      { ox: padX + halfW + gap, title: `Recycled (${fmtPct(evalActive?.r.share)} · ${fmtMass(evalActive?.r.mass)})`, shape: rShape, color: '#14634c' },
    ];
    for (const p of panels) {
      drawCells(ctx, p.shape, part, p.ox, topY, cw, ch, p.color);
      ctx.save();
      ctx.setLineDash([5, 3]);
      ctx.strokeStyle = '#606872';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(p.ox, topY, halfW, halfH);
      ctx.restore();
      ctx.fillStyle = p.color;
      ctx.font = '600 15px Barlow, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.title, p.ox + halfW / 2, topY - 12);
    }
    ctx.restore();
    el('pin-layer').hidden = true;
    return;
  }

  el('pin-layer').hidden = false;
  const cellW = boxW / part.nx;
  const cellH = boxH / part.ny;

  ctx.strokeStyle = '#dfd9cd';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= part.nx; i += Math.max(1, Math.round(part.nx / 12))) {
    const x = padX + i * cellW;
    ctx.moveTo(x, padY); ctx.lineTo(x, padY + boxH);
  }
  for (let j = 0; j <= part.ny; j += Math.max(1, Math.round(part.ny / 8))) {
    const y = padY + j * cellH;
    ctx.moveTo(padX, y); ctx.lineTo(padX + boxW, y);
  }
  ctx.stroke();

  if (state.view === 'overlay') {
    if (vShape) {
      drawCells(ctx, vShape, part, padX, padY, cellW, cellH, 'rgba(158, 82, 15, 0.24)');
    }
    if (rShape && vShape) {
      ctx.fillStyle = 'rgba(20, 99, 76, 0.80)';
      for (let ex = 0; ex < part.nx; ex++) {
        for (let ey = 0; ey < part.ny; ey++) {
          const idx = ex * part.ny + ey;
          if (!rShape[idx]) continue;
          ctx.fillStyle = vShape[idx] ? 'rgba(20, 99, 76, 0.80)' : 'rgba(30, 142, 104, 0.94)';
          ctx.fillRect(padX + ex * cellW, padY + ey * cellH, Math.ceil(cellW), Math.ceil(cellH));
        }
      }
      drawPerimeter(ctx, vShape, part, padX, padY, cellW, cellH, '#9e520f', 2);
    } else if (rShape) {
      drawCells(ctx, rShape, part, padX, padY, cellW, cellH, 'rgba(20, 99, 76, 0.84)');
    }
  } else if (state.view === 'virgin') {
    drawCells(ctx, vShape, part, padX, padY, cellW, cellH, '#9e520f');
  } else if (state.view === 'recycled') {
    drawCells(ctx, rShape, part, padX, padY, cellW, cellH, '#14634c');
  }
  ctx.restore();

  if (solvingCustom) {
    ctx.fillStyle = 'rgba(245, 243, 238, 0.88)';
    ctx.fillRect(padX + 16, padY + 14, 320, 40);
    ctx.strokeStyle = '#171b20';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(padX + 16, padY + 14, 320, 40);
    ctx.fillStyle = '#171b20';
    ctx.font = '600 14px Barlow, sans-serif';
    ctx.textAlign = 'left';
    const pct = Math.round(solveProgress * 100);
    ctx.fillText(`Solving moved pins (${pct}%) — previous layout dimmed`, padX + 26, padY + 34);
    ctx.fillStyle = '#14634c';
    ctx.fillRect(padX + 16, padY + 50, Math.round(320 * solveProgress), 4);
  } else if (evalActive && evalActive.v.mass != null && evalActive.r.mass != null) {
    const diffPct = ((evalActive.r.mass - evalActive.v.mass) / evalActive.v.mass) * 100;
    const sign = diffPct >= 0 ? '+' : '';
    const msg = `Virgin ${fmtMass(evalActive.v.mass)} vs Recycled ${fmtMass(evalActive.r.mass)} (${sign}${diffPct.toFixed(1)}% mass)`;
    ctx.font = '600 13px Barlow, sans-serif';
    const tw = Math.min(boxW - 12, ctx.measureText(msg).width + 20);
    const bx = padX + boxW - tw;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.90)';
    ctx.fillRect(bx, padY + boxH - 26, tw, 24);
    ctx.fillStyle = '#171b20';
    ctx.textAlign = 'right';
    ctx.fillText(msg, padX + boxW - 10, padY + boxH - 10);
  }

  // Dashed bounding box + dimension callouts
  ctx.save();
  ctx.setLineDash([6, 4]);
  ctx.strokeStyle = '#606872';
  ctx.lineWidth = 1.25;
  ctx.strokeRect(padX, padY, boxW, boxH);
  ctx.restore();

  ctx.fillStyle = '#171b20';
  ctx.font = '600 15px Barlow, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${part.w} mm`, padX + boxW / 2, padY + boxH + 28);

  ctx.save();
  ctx.translate(padX - 24, padY + boxH / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText(`${part.h} mm`, 0, 0);
  ctx.restore();

  // Draw load arrow & support markers
  const lx = padX + state.load.x * cellW;
  const ly = padY + state.load.y * cellH;
  ctx.strokeStyle = '#b6311d';
  ctx.fillStyle = '#b6311d';
  ctx.lineWidth = 3;
  const arrowTop = Math.max(8, ly - 34);
  ctx.beginPath();
  ctx.moveTo(lx, arrowTop);
  ctx.lineTo(lx, ly - 4);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(lx, ly);
  ctx.lineTo(lx - 7, ly - 12);
  ctx.lineTo(lx + 7, ly - 12);
  ctx.closePath();
  ctx.fill();
  ctx.font = '600 15px Barlow, sans-serif';
  const putLeft = lx > w - 220;
  ctx.textAlign = putLeft ? 'right' : 'left';
  ctx.fillText(`${state.force} N (max ${state.limit.toFixed(2)} mm)`, lx + (putLeft ? -14 : 14), Math.max(24, arrowTop + 14));

  for (const s of state.supports) {
    const sx = padX + s.x * cellW;
    const sy = padY + s.y * cellH;
    ctx.fillStyle = '#171b20';
    ctx.strokeStyle = '#171b20';
    ctx.lineWidth = 2;
    if (s.kind === 'roller') {
      ctx.beginPath();
      ctx.arc(sx, sy + 8, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 9, sy + 13);
      ctx.lineTo(sx + 9, sy + 13);
      ctx.closePath();
      ctx.fill();
    }
  }

  syncPins(canvas, part, { padX, padY, boxW, boxH, w, h });
}

function snapSupportToBoundary(part, nxCoord, nyCoord) {
  const x = Math.max(0, Math.min(part.nx, Math.round(nxCoord)));
  const y = Math.max(0, Math.min(part.ny, Math.round(nyCoord)));
  const dLeft = x, dRight = part.nx - x, dTop = y, dBot = part.ny - y;
  const m = Math.min(dLeft, dRight, dTop, dBot);
  if (m === dLeft) return { x: 0, y };
  if (m === dRight) return { x: part.nx, y };
  if (m === dTop) return { x, y: 0 };
  return { x, y: part.ny };
}

function syncPins(canvas, part, geom) {
  const layer = el('pin-layer');
  const pctX = gx => ((geom.padX + (gx / part.nx) * geom.boxW) / geom.w) * 100;
  const pctY = gy => ((geom.padY + (gy / part.ny) * geom.boxH) / geom.h) * 100;

  if (layer.children.length !== 3) {
    layer.replaceChildren();
    const mkPin = (cls, label, title, onMove) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pin-btn ${cls}`;
      btn.textContent = label;
      btn.title = title;
      btn.setAttribute('aria-label', title);

      btn.addEventListener('pointerdown', e => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        const rect = canvas.getBoundingClientRect();
        const move = ev => {
          const p = currentPart();
          const geom = canvasGeometry(canvas, p);
          const cx = ((ev.clientX - rect.left) / rect.width) * geom.w;
          const cy = ((ev.clientY - rect.top) / rect.height) * geom.h;
          const gx = ((cx - geom.padX) / geom.boxW) * p.nx;
          const gy = ((cy - geom.padY) / geom.boxH) * p.ny;
          onMove(p, gx, gy);
        };
        const up = () => {
          btn.removeEventListener('pointermove', move);
          btn.removeEventListener('pointerup', up);
          btn.removeEventListener('pointercancel', up);
        };
        btn.addEventListener('pointermove', move);
        btn.addEventListener('pointerup', up);
        btn.addEventListener('pointercancel', up);
      });

      btn.addEventListener('keydown', e => {
        const step = e.shiftKey ? 5 : 2;
        const dx = e.key === 'ArrowRight' ? step : e.key === 'ArrowLeft' ? -step : 0;
        const dy = e.key === 'ArrowDown' ? step : e.key === 'ArrowUp' ? -step : 0;
        if (!dx && !dy) return;
        e.preventDefault();
        onMove(currentPart(), null, null, dx, dy);
      });
      return btn;
    };

    layer.appendChild(mkPin('pin-load', 'F', 'Drag or use arrow keys to move downward load', (p, gx, gy, dx = 0, dy = 0) => {
      const nx = gx == null ? state.load.x + dx : Math.round(gx);
      const ny = gy == null ? state.load.y + dy : Math.round(gy);
      state.load = {
        x: Math.max(0, Math.min(p.nx, nx)),
        y: Math.max(0, Math.min(p.ny, ny)),
      };
      scheduleCustomSolve();
    }));

    state.supports.forEach((_, idx) => {
      layer.appendChild(mkPin('pin-support', `S${idx + 1}`, `Drag or use arrow keys to move support ${idx + 1}`, (p, gx, gy, dx = 0, dy = 0) => {
        const cur = state.supports[idx];
        const next = gx == null
          ? snapSupportToBoundary(p, cur.x + dx, cur.y + dy)
          : snapSupportToBoundary(p, gx, gy);
        state.supports[idx] = { ...cur, ...next };
        scheduleCustomSolve();
      }));
    });
  }

  const [loadPin, s1Pin, s2Pin] = layer.children;
  loadPin.style.left = `${pctX(state.load.x)}%`;
  loadPin.style.top = `${pctY(state.load.y)}%`;
  s1Pin.style.left = `${pctX(state.supports[0].x)}%`;
  s1Pin.style.top = `${pctY(state.supports[0].y)}%`;
  s2Pin.style.left = `${pctX(state.supports[1].x)}%`;
  s2Pin.style.top = `${pctY(state.supports[1].y)}%`;
}

/** The page's question answered in words, for the part and material on show. */
function answerFor({ mat, v, r }) {
  if (v.co2 == null && r.co2 == null) return ['', `Neither ${mat.short} grade can meet this limit in this box.`];
  if (r.co2 == null) return ['Virgin only.', `Recycled ${mat.short} is too soft to meet this limit in this box.`];
  if (v.co2 == null) return ['Recycled only.', `Virgin ${mat.short} cannot meet this limit in this box.`];
  const heavier = (r.mass / v.mass - 1) * 100;
  const less = (1 - r.co2 / v.co2) * 100;
  const weight = Math.abs(heavier) < 0.05 ? 'weighs the same' : `weighs ${Math.abs(heavier).toFixed(1)}% ${heavier > 0 ? 'more' : 'less'}`;
  if (Math.abs(less) < 0.05) return ['A tie.', `The recycled part ${weight} and causes the same carbon.`];
  const joiner = (heavier >= 0.05) === (less > 0) ? 'but' : 'and';
  return [less > 0 ? 'Recycled wins.' : 'Virgin wins.',
    `The recycled part ${weight} ${joiner} causes ${Math.abs(less).toFixed(1)}% ${less > 0 ? 'less' : 'more'} carbon.`];
}

function renderMaterialCards(evals) {
  const stack = el('material-cards');
  const maxCo2 = Math.max(1e-6, ...evals.flatMap(e => [e.v.co2 || 0, e.r.co2 || 0]));

  stack.replaceChildren(...evals.map(item => {
    const { matKey, mat, loadSpec, v, r, full } = item;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mat-card';
    btn.dataset.material = matKey;
    btn.setAttribute('aria-pressed', String(matKey === state.materialId));
    btn.addEventListener('click', () => {
      state.materialId = matKey;
      renderAll();
    });

    let stampText = 'Both exceed plate';
    let stampWarn = true;
    if (v.co2 != null && r.co2 != null) {
      const pct = ((v.co2 - r.co2) / v.co2) * 100;
      if (pct >= 0) {
        stampText = `${pct.toFixed(1)}% less carbon`;
        stampWarn = false;
      } else {
        stampText = `${(-pct).toFixed(1)}% more carbon`;
      }
    } else if (v.co2 != null) {
      stampText = 'Only virgin fits';
    } else if (r.co2 != null) {
      stampText = 'Only recycled fits';
      stampWarn = false;
    }

    const vPct = v.co2 != null ? (v.co2 / maxCo2) * 100 : 0;
    const rPct = r.co2 != null ? (r.co2 / maxCo2) * 100 : 0;

    const metalWarn = mat.kind === 'metal' ? ' · Stiffness screen only (strength/buckling not checked)' : '';

    btn.innerHTML = `
      <div class="mat-top">
        <span class="mat-name">${mat.name} (${loadSpec.thickness} mm plate)</span>
        <span class="mat-stamp ${stampWarn ? 'warn' : ''}">${stampText}</span>
      </div>
      <div class="mat-what">${mat.what}${metalWarn}</div>
      <div class="bar-row">
        <span>Virgin</span>
        <div class="bar-track"><div class="bar-fill-v" style="width:${vPct.toFixed(1)}%"></div></div>
        <span class="bar-num">${fmtCo2(v.co2)}</span>
      </div>
      <div class="bar-row">
        <span>Recycled</span>
        <div class="bar-track"><div class="bar-fill-r" style="width:${rPct.toFixed(1)}%"></div></div>
        <span class="bar-num">${fmtCo2(r.co2)}</span>
      </div>
      <div class="mat-meta">
        <span>Weight: virgin ${fmtMass(v.mass)}, recycled ${fmtMass(r.mass)}</span>
        <span>Recycled wins in ${full.byRule[state.rule].recycled} of ${full.byRule[state.rule].total} cases tried</span>
      </div>
    `;
    return btn;
  }));
}

function renderActiveDetail(active) {
  const { mat, loadSpec, v, r, full, be, pp } = active;
  const sub = full.byRule[state.rule];
  const beText = be == null ? 'No threshold for this load' : `${Math.round(be).toLocaleString()} MPa`;
  const ppText = pp ? `${pp.recycled} / ${pp.total} pairings (${((pp.recycled / pp.total) * 100).toFixed(1)}%)` : `${sub.recycled} / ${sub.total} range combos`;

  el('active-detail').innerHTML = `
    <div class="metric-box">
      <div class="metric-k">Stiffness, virgin vs recycled</div>
      <div class="metric-v">${mat.virgin.modulus.typ.toLocaleString()} vs ${mat.recycled.modulus.typ.toLocaleString()} MPa</div>
      <div class="metric-sub">${mat.rangeNote}</div>
    </div>
    <div class="metric-box">
      <div class="metric-k">Weight, virgin vs recycled</div>
      <div class="metric-v">${fmtMass(v.mass)} vs ${fmtMass(r.mass)}</div>
      <div class="metric-sub">Box fill: ${fmtPct(v.share)} vs ${fmtPct(r.share)}</div>
    </div>
    <div class="metric-box">
      <div class="metric-k">Break-even recycled stiffness</div>
      <div class="metric-v">${beText}</div>
      <div class="metric-sub">Softest recycled grade that still ties virgin</div>
    </div>
    <div class="metric-box">
      <div class="metric-k">${pp ? 'All 53 x 37 PP sheets' : 'Range check (' + state.rule + ')'}</div>
      <div class="metric-v">${ppText}</div>
      <div class="metric-sub">Recycled wins under the selected rule</div>
    </div>
  `;
}

function renderAll() {
  const part = currentPart();
  const curve = currentCurve();
  const evals = curve ? MAT_IDS.map(k => evalMaterial(curve, part, k)) : [];
  const active = evals.find(e => e.matKey === state.materialId);
  const mat = MATERIALS[state.materialId];

  renderTabs();
  el('part-title').textContent = part.name;
  el('part-spec').textContent = `${part.w} \u00d7 ${part.h} mm box \u00b7 ${part.thickness[state.materialId]} mm ${mat.short} plate \u00b7 ${state.force} N load \u00b7 ${state.limit.toFixed(2)} mm limit`;
  el('part-story').textContent = part.story;
  el('force-out').textContent = `${state.force} N`;
  el('limit-out').textContent = `${state.limit.toFixed(2)} mm`;
  el('leg-recycled-label').textContent = `${mat.short} ${fmtPct(active?.r.share)}`;
  el('leg-virgin-label').textContent = `${mat.short} ${fmtPct(active?.v.share)}`;

  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === state.view)));
  document.querySelectorAll('[data-rule]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.rule === state.rule)));

  drawCanvas(active);
  const stack = el('material-cards');
  stack.classList.toggle('updating', solvingCustom);
  stack.setAttribute('aria-busy', String(solvingCustom));
  // While pins are being solved the old result is out of date, so it is not stated as the answer.
  const [lead, rest] = solvingCustom ? ['', 'Working out the new shape\u2026'] : active ? answerFor(active) : ['', ''];
  el('answer').classList.toggle('virgin', lead.startsWith('Virgin'));
  el('answer').replaceChildren(Object.assign(document.createElement('strong'), { textContent: lead }), ` ${rest}`);
  if (!active) {
    stack.textContent = 'Material comparisons require a complete layout. See the solver status by the diagram.';
    el('active-detail').replaceChildren();
    return;
  }
  renderMaterialCards(evals);
  renderActiveDetail(active);
}

function drawPpStrip(resultsData) {
  const canvas = el('pp-strip');
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.fillStyle = '#f5f3ee';
  ctx.fillRect(0, 0, w, h);

  const minE = 0, maxE = 2600;
  const xOf = e => 52 + ((e - minE) / (maxE - minE)) * (w - 80);

  ctx.strokeStyle = '#c7c1b5';
  ctx.lineWidth = 1;
  ctx.font = '400 12px Barlow, sans-serif';
  ctx.fillStyle = '#48505a';
  ctx.textAlign = 'center';
  for (let tick = 0; tick <= 2500; tick += 500) {
    const x = xOf(tick);
    ctx.beginPath(); ctx.moveTo(x, 18); ctx.lineTo(x, h - 30); ctx.stroke();
    ctx.fillText(`${tick} MPa`, x, h - 10);
  }

  const beCut = resultsData.bracket.materials.pp.breakEven;
  const beShared = resultsData.bracket.materials.pp.breakEvenShared;
  for (const [val, label, col] of [[beCut, `Break-even cut (${Math.round(beCut)} MPa)`, '#14634c'], [beShared, `Shared (${Math.round(beShared)} MPa)`, '#48505a']]) {
    const x = xOf(val);
    ctx.save();
    ctx.setLineDash([4, 3]);
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, 14); ctx.lineTo(x, h - 30); ctx.stroke();
    ctx.restore();
    ctx.fillStyle = col;
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 4, val === beCut ? 24 : 39);
  }

  ctx.textAlign = 'left';
  ctx.fillStyle = '#14634c';
  ctx.font = '600 13px Barlow, sans-serif';
  ctx.fillText(`Recycled PP (${PP_RECYCLED_SHEETS.length})`, 8, 66);
  PP_RECYCLED_SHEETS.forEach((e, idx) => {
    const x = xOf(e), y = 62 + ((idx % 3) - 1) * 7;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20, 99, 76, 0.72)'; ctx.fill();
  });

  ctx.fillStyle = '#9e520f';
  ctx.fillText(`Virgin PP (${PP_VIRGIN_SHEETS.length})`, 8, 114);
  PP_VIRGIN_SHEETS.forEach((e, idx) => {
    const x = xOf(e), y = 110 + ((idx % 3) - 1) * 7;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(158, 82, 15, 0.72)'; ctx.fill();
  });
}

function renderReports(resultsData, validationData) {
  let recWins = 0, totalRuns = 0;
  const tallies = {};
  for (const id of PART_IDS) {
    const part = PARTS[id];
    tallies[id] = {};
    for (const m of MAT_IDS) {
      const load = { force: part.force, limit: part.limit, thickness: part.thickness[m] };
      const t = compare(resultsData[id].curve, part, load, MATERIALS[m], { distinct: true }).tally;
      tallies[id][m] = t;
      recWins += t.recycled;
      totalRuns += t.total;
    }
  }

  el('findings-summary').innerHTML = `
    <div class="summary-card">
      <h3>Distinct input combinations</h3>
      <div class="summary-big">${recWins} / ${totalRuns} recycled wins</div>
      <p>The original 594 rows repeat identical metal stiffness values. Counting each combination once gives these results for the three default parts.</p>
    </div>
    <div class="summary-card">
      <h3>Why softer HDPE still wins</h3>
      <div class="summary-big">-67.6% carbon</div>
      <p>The estimated recycled HDPE bracket weighs 206.7 g, up 9.3% from 189.1 g. Under cut-off accounting, the estimated footprint falls from 0.357 to 0.116 kg CO₂e.</p>
    </div>
    <div class="summary-card">
      <h3>What breaks the simple rule</h3>
      <div class="summary-big">Discrete 0/1 truss jumps</div>
      <p>Near the point where thin sections can disconnect (footbridge recycled PP at 29.4% fill, or thin metals at 12&ndash;24% fill), direct checks showed deflections +140% to +964% above the requested limit. Treat thin sizes as estimates.</p>
    </div>
  `;

  const ppBracket = resultsData.bracket.materials.pp.sheets;
  el('pp-matrix-stat').textContent = `Bracket cut-off: ${ppBracket.cut.recycled}/${ppBracket.cut.total} recycled · shared: ${ppBracket.shared.recycled}/${ppBracket.shared.total}`;

  el('pp-bars').innerHTML = PART_IDS.map(id => {
    const s = resultsData[id].materials.pp.sheets;
    const rows = [['Cut-off', s.cut], ['Shared', s.shared]].map(([lbl, d]) => {
      const rW = (d.recycled / d.total) * 100;
      const vW = (d.virgin / d.total) * 100;
      const nW = (d.neither / d.total) * 100;
      return `
        <div class="pp-bar-head"><span>${lbl}: ${d.recycled}R / ${d.virgin}V${d.neither ? ' / ' + d.neither + ' neither' : ''}</span><span>${((d.recycled / d.total) * 100).toFixed(1)}%</span></div>
        <div class="pp-stacked">
          <div class="pp-seg-r" style="width:${rW}%"></div>
          <div class="pp-seg-v" style="width:${vW}%"></div>
          <div class="pp-seg-n" style="width:${nW}%"></div>
        </div>
      `;
    }).join('');
    return `<div class="pp-bar-item"><strong>${PARTS[id].name}</strong>${rows}</div>`;
  }).join('');

  drawPpStrip(resultsData);

  const rowsHtml = [];
  for (const id of PART_IDS) {
    for (const m of MAT_IDS) {
      const d = resultsData[id].materials[m];
      const t = d.typical;
      rowsHtml.push(`<tr>
        <td>${PARTS[id].name}</td>
        <td>${MATERIALS[m].short}</td>
        <td>${fmtPct(t.virgin.share)} / ${fmtCo2(t.virgin.co2)}</td>
        <td>${fmtPct(t.recycled.share)} / ${fmtCo2(t.recycled.co2)}</td>
        <td>${d.shapeRatio.toFixed(3)}</td>
        <td>${d.thicknessRule.toFixed(3)}</td>
        <td>${Math.round(d.breakEven).toLocaleString()} / ${Math.round(d.breakEvenShared).toLocaleString()} MPa</td>
        <td>${tallies[id][m].recycled}/${tallies[id][m].total}</td>
      </tr>`);
    }
  }
  el('study-table-wrap').innerHTML = `
    <table>
      <thead><tr><th>Part</th><th>Material</th><th>Virgin (fill / CO2e)</th><th>Recycled (fill / CO2e)</th><th>Shape ratio</th><th>Thickness rule</th><th>Break-even (cut / shared)</th><th>Distinct recycled wins / cases</th></tr></thead>
      <tbody>${rowsHtml.join('')}</tbody>
    </table>
  `;

  if (validationData) {
    const b150 = validationData.benchmarks[0], b180 = validationData.benchmarks[1];
    const cFirst = validationData.cantilever[0], cLast = validationData.cantilever[validationData.cantilever.length - 1];
    const mRows = validationData.mesh;
    el('validation-grid').innerHTML = `
      <div class="val-card">
        <h3>MBB beam benchmark</h3>
        <p><strong>150 &times; 50:</strong> ours ${b150.ours.toFixed(3)} (${b150.iterations} iters) vs published ${b150.published} (${b150.publishedIterations} iters) &rarr; ${b150.errorPercent.toFixed(3)}% diff.</p>
        <p><strong>180 &times; 60:</strong> ours ${b180.ours.toFixed(3)} (${b180.iterations} iters) vs published ${b180.published} (${b180.publishedIterations} iters) &rarr; ${b180.errorPercent.toFixed(4)}% diff.</p>
      </div>
      <div class="val-card">
        <h3>Cantilever vs Timoshenko hand calc</h3>
        <p>Unit-load L/h = 4 beam converges smoothly toward hand deflection ${cLast.hand.toFixed(2)}:</p>
        <p><strong>${cFirst.nx}&times;${cFirst.ny}:</strong> ${cFirst.errorPercent.toFixed(2)}% &rarr; <strong>${cLast.nx}&times;${cLast.ny}:</strong> ${cLast.errorPercent.toFixed(2)}%.</p>
      </div>
      <div class="val-card">
        <h3>Constant physical filter check</h3>
        <p>Holding physical filter radius constant from ${mRows[0].nx}&times;${mRows[0].ny} to ${mRows[mRows.length - 1].nx}&times;${mRows[mRows.length - 1].ny}:</p>
        <p>Hardened compliance stays tightly clustered (${mRows[0].hard.toFixed(1)} to ${mRows[mRows.length - 1].hard.toFixed(1)}).</p>
      </div>
    `;
  }
}

function renderSources() {
  el('source-list').replaceChildren(...Object.values(SOURCES).map(src => {
    const li = document.createElement('li');
    li.innerHTML = `<a href="${src.url}" target="_blank" rel="noopener">${src.title}</a> &mdash; ${src.covers}`;
    return li;
  }));
}

async function boot() {
  renderSources();
  el('force-slider').addEventListener('input', e => {
    state.force = Number(e.target.value);
    renderAll();
  });
  el('limit-slider').addEventListener('input', e => {
    state.limit = Number(e.target.value);
    renderAll();
  });
  document.querySelectorAll('[data-view]').forEach(btn => {
    btn.addEventListener('click', () => { state.view = btn.dataset.view; renderAll(); });
  });
  document.querySelectorAll('[data-rule]').forEach(btn => {
    btn.addEventListener('click', () => { state.rule = btn.dataset.rule; renderAll(); });
  });
  el('reset-pins').addEventListener('click', () => selectPart(state.partId));

  renderAll();

  try {
    const [resR, valR] = await Promise.all([
      fetch('data/results.json').then(r => r.json()),
      fetch('data/validation.json').then(r => r.json()),
    ]);
    state.resultsData = resR;
    state.validationData = valR;
    renderReports(resR, valR);
  } catch (err) {
    console.error('Could not load study JSON:', err);
  }
}

boot();
