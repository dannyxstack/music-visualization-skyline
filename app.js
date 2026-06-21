/* ============================================================
 * City Skyline Music Visualizer
 * 图层顺序：夜空渐变 → 云层 → 暗化的城市照片 → 前景楼层灯光 → 闪电闪光
 * ============================================================ */

const canvas = document.getElementById('scene');
const ctx = canvas.getContext('2d');

// ---------- 控制项 ----------
const fileInput = document.getElementById('file');
const playBtn = document.getElementById('playBtn');
const trackName = document.getElementById('trackName');
const bandSel = document.getElementById('band');
const boltSlider = document.getElementById('boltBrightness');
const skySlider = document.getElementById('skyBrightness');
const sensSlider = document.getElementById('sensitivity');
const boltVal = document.getElementById('boltVal');
const skyVal = document.getElementById('skyVal');
const sensVal = document.getElementById('sensVal');
const audio = document.getElementById('audio');

const settings = {
  band: 'mid',
  boltBrightness: 0.85,
  skyBrightness: 0.18,
  sensitivity: 1.35,
};

boltSlider.oninput = () => { settings.boltBrightness = +boltSlider.value; boltVal.textContent = boltSlider.value; };
skySlider.oninput = () => { settings.skyBrightness = +skySlider.value; skyVal.textContent = skySlider.value; };
sensSlider.oninput = () => { settings.sensitivity = +sensSlider.value; sensVal.textContent = sensSlider.value; };
bandSel.onchange = () => { settings.band = bandSel.value; };

// ---------- 背景照片 ----------
const cityImg = new Image();
let cityReady = false;
cityImg.onload = () => { cityReady = true; };
cityImg.src = 'city-skyline.png';

// ============================================================
// 画布尺寸 & 自适应
// ============================================================
let W = 0, H = 0, DPR = 1;
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = W * DPR;
  canvas.height = H * DPR;
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  buildSkyline();
  buildClouds();
}
window.addEventListener('resize', resize);

// ============================================================
// 前景楼群（频谱柱 → 楼层灯光）
// 高度固定不变，变化的只是从底部向上点亮的楼层数。
// ============================================================
const BUILDING_COUNT = 28;
let buildings = [];

function buildSkyline() {
  buildings = [];
  const baseY = H * 0.96;          // 楼群底部基线
  const totalW = W;
  const slot = totalW / BUILDING_COUNT;
  // 用固定种子风格的伪随机，保证每栋楼形态稳定
  let seed = 1234;
  const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;

  for (let i = 0; i < BUILDING_COUNT; i++) {
    const w = slot * (0.62 + rnd() * 0.22);
    const x = i * slot + (slot - w) / 2;
    // 楼高：固定，靠中间略高，边缘略矮，模拟天际线轮廓
    const center = 1 - Math.abs(i / (BUILDING_COUNT - 1) - 0.5) * 2; // 0~1
    const h = H * (0.18 + center * 0.22 + rnd() * 0.12);
    const floorH = Math.max(7, h / (10 + Math.floor(rnd() * 10)));
    const floors = Math.max(4, Math.floor(h / floorH));
    const cols = Math.max(2, Math.floor(w / 12));
    buildings.push({ x, w, h, baseY, floors, floorH, cols, lit: 0 });
  }
}

// ============================================================
// 云层
// ============================================================
let clouds = [];
function buildClouds() {
  clouds = [];
  const n = 7;
  for (let i = 0; i < n; i++) {
    clouds.push({
      x: Math.random() * W,
      y: Math.random() * H * 0.45,
      scale: 0.6 + Math.random() * 1.4,
      speed: 4 + Math.random() * 10,   // px/秒
      alpha: 0.05 + Math.random() * 0.10,
    });
  }
}

// ============================================================
// 闪电
// ============================================================
let flash = 0;          // 当前全屏闪光强度 0~1
let bolts = [];         // 存活的闪电折线

function spawnBolt() {
  flash = Math.max(flash, settings.boltBrightness);
  const startX = W * (0.15 + Math.random() * 0.7);
  const segs = [];
  let x = startX, y = -10;
  const endY = H * (0.45 + Math.random() * 0.25);
  const steps = 14 + Math.floor(Math.random() * 8);
  const stepY = (endY - y) / steps;
  segs.push({ x, y });
  for (let i = 0; i < steps; i++) {
    x += (Math.random() - 0.5) * 60;
    y += stepY * (0.7 + Math.random() * 0.6);
    segs.push({ x, y });
    // 偶尔生成分支
    if (Math.random() < 0.25) {
      const bx = x, by = y;
      const branch = [{ x: bx, y: by }];
      let bxx = bx, byy = by;
      const bsteps = 4 + Math.floor(Math.random() * 4);
      for (let j = 0; j < bsteps; j++) {
        bxx += (Math.random() - 0.5) * 50;
        byy += stepY * (0.6 + Math.random() * 0.5);
        branch.push({ x: bxx, y: byy });
      }
      bolts.push({ segs: branch, life: 1, main: false });
    }
  }
  bolts.push({ segs, life: 1, main: true });
}

function drawBolts(dt) {
  for (const b of bolts) {
    ctx.save();
    ctx.globalAlpha = b.life;
    ctx.strokeStyle = '#eaf2ff';
    ctx.lineWidth = b.main ? 2.4 : 1.2;
    ctx.shadowColor = '#9ec5ff';
    ctx.shadowBlur = b.main ? 24 : 12;
    ctx.beginPath();
    ctx.moveTo(b.segs[0].x, b.segs[0].y);
    for (let i = 1; i < b.segs.length; i++) ctx.lineTo(b.segs[i].x, b.segs[i].y);
    ctx.stroke();
    ctx.restore();
    b.life -= dt * 4.5;   // 约 0.22s 内消失
  }
  bolts = bolts.filter(b => b.life > 0);
}

// ============================================================
// Web Audio：分析音频频谱
// ============================================================
let audioCtx, analyser, freqData, sourceNode;
let audioReady = false;

function setupAudio() {
  if (audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 2048;
  analyser.smoothingTimeConstant = 0.8;
  freqData = new Uint8Array(analyser.frequencyBinCount);
  sourceNode = audioCtx.createMediaElementSource(audio);
  sourceNode.connect(analyser);
  analyser.connect(audioCtx.destination);
  audioReady = true;
}

// 把频率（Hz）换算成频谱 bin 索引
function hzToBin(hz) {
  const nyquist = audioCtx.sampleRate / 2;
  return Math.round((hz / nyquist) * analyser.frequencyBinCount);
}

// 取某频段 [lo,hi]Hz 的平均能量（0~1）
function bandEnergy(loHz, hiHz) {
  const lo = hzToBin(loHz), hi = Math.min(hzToBin(hiHz), freqData.length - 1);
  let sum = 0, cnt = 0;
  for (let i = lo; i <= hi; i++) { sum += freqData[i]; cnt++; }
  return cnt ? sum / cnt / 255 : 0;
}

const BANDS = {
  bass: [20, 250],
  mid: [250, 4000],
  treble: [4000, 16000],
};

// 闪电节奏检测：对所选频段做能量突变检测
let energyAvg = 0;
let boltCooldown = 0;

function detectBeat(dt) {
  if (!audioReady) return;
  const [lo, hi] = BANDS[settings.band];
  const e = bandEnergy(lo, hi);
  energyAvg = energyAvg * 0.92 + e * 0.08;     // 缓慢跟踪的基准
  boltCooldown -= dt;
  if (boltCooldown <= 0 && e > energyAvg * settings.sensitivity && e > 0.12) {
    spawnBolt();
    boltCooldown = 0.18;                         // 冷却，避免连发
  }
}

// 将频谱映射到每栋楼的"点亮楼层数"（对数频率分布）
function updateBuildings() {
  if (!audioReady) return;
  const minHz = 30, maxHz = 12000;
  for (let i = 0; i < buildings.length; i++) {
    const t0 = i / buildings.length;
    const t1 = (i + 1) / buildings.length;
    const f0 = minHz * Math.pow(maxHz / minHz, t0);
    const f1 = minHz * Math.pow(maxHz / minHz, t1);
    let mag = bandEnergy(f0, f1);
    mag = Math.pow(mag, 0.8);                    // 轻微提升低能量可见度
    const b = buildings[i];
    const target = mag * b.floors;
    // 平滑：上升快、回落慢，更有节奏感
    b.lit += (target - b.lit) * (target > b.lit ? 0.5 : 0.12);
  }
}

// ============================================================
// 绘制各图层
// ============================================================
function drawSky() {
  const base = settings.skyBrightness;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  // 夜空：顶部深蓝紫，底部稍亮（地平线辉光）
  g.addColorStop(0, `rgb(${10 + base * 30},${12 + base * 35},${28 + base * 60})`);
  g.addColorStop(0.6, `rgb(${18 + base * 50},${20 + base * 55},${40 + base * 90})`);
  g.addColorStop(1, `rgb(${30 + base * 70},${28 + base * 70},${50 + base * 110})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}

function drawClouds(dt) {
  ctx.save();
  for (const c of clouds) {
    c.x += c.speed * dt;
    if (c.x - 200 * c.scale > W) c.x = -200 * c.scale;
    const r = 90 * c.scale;
    const grad = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, r);
    const a = c.alpha * (0.6 + flash * 0.8);      // 闪电时云被照亮
    grad.addColorStop(0, `rgba(200,210,235,${a})`);
    grad.addColorStop(1, 'rgba(200,210,235,0)');
    ctx.fillStyle = grad;
    // 由几个圆叠出蓬松云朵
    for (let k = -2; k <= 2; k++) {
      ctx.beginPath();
      ctx.arc(c.x + k * r * 0.5, c.y + Math.abs(k) * r * 0.12, r * (1 - Math.abs(k) * 0.18), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawCityPhoto() {
  if (!cityReady) return;
  // 照片按宽度铺满底部，保持比例
  const ratio = cityImg.width / cityImg.height;
  const dw = W;
  const dh = dw / ratio;
  const dy = H - dh;
  ctx.drawImage(cityImg, 0, dy, dw, dh);
  // 暗化蒙版：背景越暗，蒙版越浓；闪电时被 flash 抵消而提亮
  const dark = Math.max(0, 0.82 - settings.skyBrightness * 0.7 - flash * 0.9);
  ctx.fillStyle = `rgba(6,8,18,${dark})`;
  ctx.fillRect(0, dy, dw, dh);
}

function drawBuildings() {
  for (const b of buildings) {
    // 楼体暗色剪影
    ctx.fillStyle = '#070a14';
    ctx.fillRect(b.x, b.baseY - b.h, b.w, b.h);

    const litFloors = Math.round(b.lit);
    const winGap = 3;
    const cellW = (b.w - winGap) / b.cols;
    const padX = winGap;
    for (let f = 0; f < b.floors; f++) {
      const fy = b.baseY - (f + 1) * b.floorH + 1;
      const isLit = f < litFloors;
      for (let c = 0; c < b.cols; c++) {
        const wx = b.x + padX + c * cellW;
        const ww = cellW - winGap;
        const wh = b.floorH - 3;
        if (wh <= 0 || ww <= 0) continue;
        if (isLit) {
          ctx.fillStyle = '#ffd479';
          ctx.shadowColor = 'rgba(255,200,100,0.9)';
          ctx.shadowBlur = 8;
        } else {
          ctx.fillStyle = 'rgba(40,52,80,0.5)';
          ctx.shadowBlur = 0;
        }
        ctx.fillRect(wx, fy, ww, wh);
      }
    }
    ctx.shadowBlur = 0;
  }
}

function drawFlash() {
  if (flash <= 0.001) return;
  ctx.save();
  ctx.fillStyle = `rgba(210,225,255,${flash * 0.55})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

// ============================================================
// 主循环
// ============================================================
let lastT = performance.now();
function loop(now) {
  const dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now;

  if (audioReady) analyser.getByteFrequencyData(freqData);
  detectBeat(dt);
  updateBuildings();

  flash *= Math.pow(0.04, dt);   // 闪光快速衰减
  if (flash < 0.001) flash = 0;

  drawSky();
  drawClouds(dt);
  drawCityPhoto();
  drawBuildings();
  drawBolts(dt);
  drawFlash();

  requestAnimationFrame(loop);
}

// ============================================================
// 交互：文件选择 / 播放
// ============================================================
fileInput.onchange = () => {
  const f = fileInput.files[0];
  if (!f) return;
  audio.src = URL.createObjectURL(f);
  trackName.textContent = f.name;
  playBtn.disabled = false;
  playBtn.textContent = '▶ 播放';
};

playBtn.onclick = async () => {
  setupAudio();
  if (audioCtx.state === 'suspended') await audioCtx.resume();
  if (audio.paused) {
    await audio.play();
    playBtn.textContent = '⏸ 暂停';
  } else {
    audio.pause();
    playBtn.textContent = '▶ 播放';
  }
};

audio.onended = () => { playBtn.textContent = '▶ 播放'; };

// 启动
resize();
requestAnimationFrame(loop);
