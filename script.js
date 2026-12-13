const canvas = document.getElementById("raceCanvas");
const ctx = canvas.getContext("2d");

const ui = {
  startPanel: document.getElementById("startPanel"),
  resultPanel: document.getElementById("resultPanel"),
  startButton: document.getElementById("startButton"),
  retryButton: document.getElementById("retryButton"),
  whipButton: document.getElementById("whipButton"),
  countdown: document.getElementById("countdown"),
  remaining: document.getElementById("remainingDistance"),
  speed: document.getElementById("speedValue"),
  speedMeter: document.getElementById("speedMeter"),
  stamina: document.getElementById("staminaText"),
  staminaMeter: document.getElementById("staminaMeter"),
  rank: document.getElementById("rankValue"),
  resultRank: document.getElementById("resultRank"),
  resultTime: document.getElementById("resultTime")
};

const RACE_DISTANCE = 1800;
const HORSE_COLORS = ["#e74b3c", "#f2d23b", "#4dbb67", "#ffffff", "#e5a05b", "#18b6ad"];
const HORSE_NAMES = ["ライズ", "サンダー", "シルバー", "ノーブル", "オリオン", "プレイヤー"];

let horses = [];
let player = null;
let phase = "ready";
let raceStart = 0;
let countdownTimer = null;
let keys = new Set();
let whipCooldown = 0;
let whipBoost = 0;
let lastTime = performance.now();
let cameraProgress = 0;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function resetRace() {
  const lanes = [0.14, 0.28, 0.42, 0.56, 0.70, 0.84];
  horses = HORSE_NAMES.map((name, i) => ({
    name,
    lane: lanes[i],
    progress: 0,
    speed: 0,
    stamina: 100,
    color: HORSE_COLORS[i],
    phaseOffset: i * 1.7,
    aiSpeed: 0.92 + i * 0.018,
    finished: false,
    finishTime: 0
  }));
  player = horses[5];
  player.lane = lanes[5];
  player.speed = 0;
  player.stamina = 100;
  cameraProgress = 0;
  keys.clear();
  whipCooldown = 0;
  whipBoost = 0;
  phase = "ready";
  ui.remaining.textContent = "1,800 m";
  ui.speed.textContent = "0";
  ui.speedMeter.style.width = "0%";
  ui.stamina.textContent = "100%";
  ui.staminaMeter.style.width = "100%";
  ui.rank.textContent = "6";
  ui.whipButton.disabled = true;
  ui.resultPanel.hidden = true;
  ui.startPanel.hidden = false;
}

function startCountdown() {
  resetRace();
  ui.startPanel.hidden = true;
  phase = "countdown";
  let count = 3;
  ui.countdown.textContent = count;

  countdownTimer = window.setInterval(() => {
    count -= 1;
    if (count > 0) {
      ui.countdown.textContent = count;
    } else if (count === 0) {
      ui.countdown.textContent = "GO!";
    } else {
      window.clearInterval(countdownTimer);
      ui.countdown.textContent = "";
      phase = "racing";
      raceStart = performance.now();
      ui.whipButton.disabled = false;
    }
  }, 700);
}

function useWhip() {
  if (phase !== "racing" || whipCooldown > 0 || player.stamina < 8) return;
  whipCooldown = 2.8;
  whipBoost = 1.25;
  player.stamina = Math.max(0, player.stamina - 7);
}

function update(dt) {
  if (phase !== "racing") return;

  whipCooldown = Math.max(0, whipCooldown - dt);
  whipBoost = Math.max(0, whipBoost - dt * 0.9);

  const accelerating = keys.has("ArrowUp") || keys.has("w");
  const braking = keys.has("ArrowDown") || keys.has("s");

  if (accelerating && player.stamina > 0) {
    player.speed += (82 - player.speed) * dt * 1.02;
    player.stamina = Math.max(0, player.stamina - dt * (8.5 - player.progress / RACE_DISTANCE * 2));
  } else if (braking) {
    player.speed -= dt * 42;
  } else {
    player.speed -= dt * 8;
  }

  if (whipBoost > 0) player.speed += dt * 24;
  player.speed = Math.max(0, Math.min(88, player.speed));

  const laneLeft = keys.has("ArrowLeft") || keys.has("a");
  const laneRight = keys.has("ArrowRight") || keys.has("d");
  if (laneLeft) player.lane -= dt * 0.48;
  if (laneRight) player.lane += dt * 0.48;
  player.lane = Math.max(0.10, Math.min(0.90, player.lane));

  player.progress += player.speed / 3.6 * dt;

  horses.forEach((horse, i) => {
    if (horse === player) return;
    if (horse.progress >= RACE_DISTANCE) {
      horse.finished = true;
      return;
    }

    const fatigue = horse.progress > RACE_DISTANCE * 0.72 ? 0.88 : 1;
    const lateKick = horse.progress > RACE_DISTANCE * 0.83 ? 1.08 : 1;
    const targetSpeed = (78 * horse.aiSpeed * fatigue * lateKick);
    horse.speed += (targetSpeed - horse.speed) * dt * 0.38;

    const wobble = Math.sin(performance.now() * 0.001 + horse.phaseOffset) * 0.00008;
    horse.lane = Math.max(0.10, Math.min(0.90, horse.lane + wobble));
    horse.progress += horse.speed / 3.6 * dt;
  });

  if (!player.finished && player.progress >= RACE_DISTANCE) {
    player.finished = true;
    player.finishTime = (performance.now() - raceStart) / 1000;
  }

  horses.forEach((horse) => {
    if (horse.finished && horse.finishTime === 0 && horse !== player) {
      horse.finishTime = (horse.progress - RACE_DISTANCE) / (Math.max(horse.speed, 1) / 3.6);
    }
  });

  const sorted = [...horses].sort((a, b) => b.progress - a.progress);
  const rank = sorted.indexOf(player) + 1;
  const remaining = Math.max(0, RACE_DISTANCE - player.progress);

  ui.remaining.textContent = `${Math.ceil(remaining).toLocaleString("ja-JP")} m`;
  ui.speed.textContent = Math.round(player.speed);
  ui.speedMeter.style.width = `${Math.min(100, player.speed / 88 * 100)}%`;
  ui.stamina.textContent = `${Math.round(player.stamina)}%`;
  ui.staminaMeter.style.width = `${player.stamina}%`;
  ui.rank.textContent = rank;

  cameraProgress = Math.max(cameraProgress, player.progress);

  if (player.finished) finishRace(rank);
}

function finishRace(rank) {
  phase = "finished";
  ui.whipButton.disabled = true;
  const rankText = ["1着！", "2着", "3着", `${rank}着`];
  ui.resultRank.textContent = rankText[rank - 1] || `${rank}着`;
  ui.resultTime.textContent = `タイム  ${player.finishTime.toFixed(2)} 秒`;
  ui.resultPanel.hidden = false;
}

function draw() {
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  ctx.clearRect(0, 0, width, height);

  drawCourse(width, height);
  drawFinishLine(width, height);
  drawHorses(width, height);
  drawProgress(width);
}

function drawCourse(width, height) {
  const cx = width * 0.5;
  const cy = height * 0.53;
  const outerRx = width * 0.48;
  const outerRy = height * 0.44;
  const innerRx = width * 0.28;
  const innerRy = height * 0.225;

  const grass = ctx.createLinearGradient(0, 28, 0, height);
  grass.addColorStop(0, "#4aa84a");
  grass.addColorStop(0.45, "#76bd63");
  grass.addColorStop(1, "#3e963f");
  ctx.fillStyle = grass;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "#17385f";
  ctx.fillRect(0, 28, width, 38);
  ctx.fillStyle = "#e9efe8";
  ctx.fillRect(0, 66, width, 6);
  ctx.fillStyle = "#35648a";
  ctx.fillRect(0, 72, width, 8);

  ctx.fillStyle = "#bfc9c4";
  for (let x = 20; x < width; x += 24) {
    ctx.fillRect(x, 36, 10, 14);
  }

  ctx.fillStyle = "#8fa1a7";
  ctx.fillRect(0, height - 34, width, 34);
  ctx.fillStyle = "#dfe5dd";
  ctx.fillRect(0, height - 36, width, 3);

  ctx.fillStyle = "#adcf48";
  ctx.beginPath();
  ctx.ellipse(cx, cy, innerRx + 18, innerRy + 10, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#d4d8c3";
  ctx.beginPath();
  ctx.ellipse(cx, cy, outerRx, outerRy, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#49a947";
  ctx.beginPath();
  ctx.ellipse(cx, cy, outerRx - 18, outerRy - 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#75b95f";
  ctx.beginPath();
  ctx.ellipse(cx, cy, innerRx, innerRy, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, outerRx - 5, outerRy - 5, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.setLineDash([18, 18]);
  ctx.strokeStyle = "rgba(255,255,255,0.68)";
  ctx.lineWidth = 1.5;
  [0.07, 0.20, 0.33, 0.46, 0.59, 0.72, 0.85].forEach((lane) => {
    ctx.beginPath();
    ctx.ellipse(cx, cy, innerRx + (outerRx - innerRx) * lane, innerRy + (outerRy - innerRy) * lane, 0, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.setLineDash([]);
  ctx.restore();

  ctx.strokeStyle = "#f4f1df";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(cx, cy, outerRx - 2, outerRy - 2, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = "#315f35";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy, outerRx - 10, outerRy - 10, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#fff";
  for (let a = 0; a < Math.PI * 2; a += 0.19) {
    const x = cx + (outerRx - 7) * Math.cos(a);
    const y = cy + (outerRy - 7) * Math.sin(a);
    ctx.beginPath();
    ctx.arc(x, y, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "rgba(7,24,47,0.72)";
  ctx.fillRect(0, 0, width, 28);
  ctx.fillStyle = "#fff";
  ctx.font = "800 11px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("TOKYO RACECOURSE  ●  Turf 1800m", 16, 18);

  ctx.textAlign = "right";
  ctx.fillText("直線　400m", width - 16, height - 22);
}

function drawFinishLine(width, height) {
  const cx = width * 0.5;
  const cy = height * 0.53;
  const outerRy = height * 0.44;
  const innerRy = height * 0.225;
  const laneHeight = (outerRy - innerRy) / 7;
  const yTop = cy - outerRy;

  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#fff" : "#171717";
    ctx.fillRect(cx - 7, yTop + i * laneHeight, 7, laneHeight);
    ctx.fillStyle = i % 2 === 0 ? "#171717" : "#fff";
    ctx.fillRect(cx, yTop + i * laneHeight, 7, laneHeight);
  }
}

function drawHorses(width, height) {
  const visible = [...horses].sort((a, b) => b.progress - a.progress);
  const cx = width * 0.5;
  const cy = height * 0.53;
  const outerRx = width * 0.48;
  const outerRy = height * 0.44;
  const innerRx = width * 0.28;
  const innerRy = height * 0.225;

  visible.forEach((horse) => {
    const laneMix = 0.18 + (horse.lane - 0.10) * 0.64;
    const rx = innerRx + (outerRx - innerRx) * laneMix;
    const ry = innerRy + (outerRy - innerRy) * laneMix;
    const angle = -Math.PI / 2 + (horse.progress / RACE_DISTANCE) * Math.PI * 2;
    const x = cx + rx * Math.cos(angle);
    const y = cy + ry * Math.sin(angle);
    const dx = -rx * Math.sin(angle);
    const dy = ry * Math.cos(angle);
    const heading = Math.atan2(dy, dx);
    const scale = 1.24 + width / 1500 * 0.34;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(heading);
    ctx.scale(scale, scale);

    const gallop = Math.sin(performance.now() * 0.016 + horse.phaseOffset);
    const gallopSpeed = 0.55 + horse.speed / 88;

    ctx.fillStyle = "rgba(20,43,20,0.22)";
    ctx.beginPath();
    ctx.ellipse(-2, 12, 28, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1a1a18";
    ctx.lineWidth = 4;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#5d3822";

    const legSwing = gallop * 7 * gallopSpeed;
    ctx.beginPath();
    ctx.moveTo(-12, 5);
    ctx.lineTo(-16 - legSwing, 15);
    ctx.lineTo(-20 - legSwing * 0.45, 22);
    ctx.moveTo(10, 5);
    ctx.lineTo(13 + legSwing, 15);
    ctx.lineTo(18 + legSwing * 0.45, 22);
    ctx.moveTo(-4, 6);
    ctx.lineTo(-7 + legSwing * 0.7, 17);
    ctx.lineTo(-12 + legSwing * 0.25, 22);
    ctx.moveTo(17, 4);
    ctx.lineTo(21 - legSwing * 0.7, 15);
    ctx.lineTo(25 - legSwing * 0.25, 21);
    ctx.stroke();

    ctx.fillStyle = "#101010";
    ctx.beginPath();
    ctx.ellipse(-20 - legSwing * 0.45, 23, 5, 2, 0.1, 0, Math.PI * 2);
    ctx.ellipse(18 + legSwing * 0.45, 22, 5, 2, -0.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = horse.color === "#ffffff" ? "#e7dfcf" : horse.color;
    ctx.beginPath();
    ctx.moveTo(-22, -2);
    ctx.bezierCurveTo(-20, -18, 10, -20, 24, -8);
    ctx.bezierCurveTo(31, -2, 20, 11, 0, 12);
    ctx.bezierCurveTo(-17, 13, -27, 7, -22, -2);
    ctx.fill();

    ctx.fillStyle = "rgba(255,255,255,0.18)";
    ctx.beginPath();
    ctx.moveTo(-12, -14);
    ctx.quadraticCurveTo(4, -20, 17, -10);
    ctx.quadraticCurveTo(4, -8, -11, -5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#17130f";
    ctx.beginPath();
    ctx.moveTo(20, -17);
    ctx.quadraticCurveTo(6, -25, -10, -19);
    ctx.lineTo(-16, -12);
    ctx.quadraticCurveTo(3, -15, 20, -6);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = horse.color === "#ffffff" ? "#d8cdb7" : horse.color;
    ctx.beginPath();
    ctx.ellipse(26, -7, 11, 8, -0.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#1a1714";
    ctx.beginPath();
    ctx.moveTo(25, -14);
    ctx.lineTo(29, -23);
    ctx.lineTo(32, -13);
    ctx.moveTo(32, -13);
    ctx.lineTo(38, -20);
    ctx.lineTo(38, -9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#1d1d1d";
    ctx.beginPath();
    ctx.moveTo(-21, -4);
    ctx.bezierCurveTo(-30, -12, -39, -5, -43, 5);
    ctx.bezierCurveTo(-34, 2, -29, 12, -20, 7);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#2c1d15";
    ctx.beginPath();
    ctx.moveTo(21, -10);
    ctx.lineTo(34, -13);
    ctx.lineTo(37, -8);
    ctx.lineTo(23, -5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(31, -8, 1.2, 0, Math.PI * 2);
    ctx.fill();

    const saddle = horse === player ? "#101b32" : "#f0eee5";
    ctx.fillStyle = saddle;
    ctx.beginPath();
    ctx.moveTo(-10, -12);
    ctx.quadraticCurveTo(-1, -18, 10, -12);
    ctx.lineTo(8, -3);
    ctx.quadraticCurveTo(-2, -7, -12, -3);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = horse === player ? "#edaa24" : "#e8d35b";
    ctx.fillRect(-4, -11, 11, 5);

    ctx.strokeStyle = "#202020";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-1, -11);
    ctx.lineTo(-7, -25);
    ctx.moveTo(6, -11);
    ctx.lineTo(12, -24);
    ctx.stroke();

    ctx.fillStyle = horse === player ? "#f4c94a" : "#f2f0e7";
    ctx.beginPath();
    ctx.moveTo(-8, -27);
    ctx.quadraticCurveTo(-1, -34, 8, -27);
    ctx.lineTo(10, -12);
    ctx.lineTo(-9, -12);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#d89b74";
    ctx.beginPath();
    ctx.arc(0, -33, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.ellipse(0, -33, 7, 3, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "#5c3a25";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(8, -24);
    ctx.quadraticCurveTo(22, -20, 32, -10);
    ctx.stroke();

    if (horse === player) {
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -2, 29, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = "#07182f";
      ctx.fillRect(-19, -43, 38, 17);
      ctx.fillStyle = "#fff";
      ctx.font = "900 10px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("YOU", 0, -31);
    }

    ctx.restore();
  });
}

function drawProgress(width) {
  const progress = Math.min(1, player.progress / RACE_DISTANCE);
  ctx.fillStyle = "rgba(7,24,47,0.85)";
  ctx.fillRect(width - 116, 38, 98, 28);
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(width - 108, 57, 82, 4);
  ctx.fillStyle = "#edaa24";
  ctx.fillRect(width - 108, 57, 82 * progress, 4);
  ctx.fillStyle = "#fff";
  ctx.font = "800 10px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("GOAL", width - 108, 51);
}

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) {
    event.preventDefault();
  }
  if (event.key === " ") useWhip();
  keys.add(event.key);
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key);
});

ui.startButton.addEventListener("click", startCountdown);
ui.retryButton.addEventListener("click", startCountdown);
ui.whipButton.addEventListener("pointerdown", useWhip);
window.addEventListener("resize", resizeCanvas);

function loop(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;
  update(dt);
  draw();
  requestAnimationFrame(loop);
}

resizeCanvas();
resetRace();
requestAnimationFrame(loop);
