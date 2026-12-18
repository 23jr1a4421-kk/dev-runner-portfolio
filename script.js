const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// UI Elements
const startScreen = document.getElementById('startScreen');
const gameOverScreen = document.getElementById('gameOverScreen');
const portfolioModal = document.getElementById('portfolioModal');
const hud = document.getElementById('hud');
const scoreVal = document.getElementById('scoreVal');
const distVal = document.getElementById('distVal');
const skillsHud = document.getElementById('skillsHud');
const finalScore = document.getElementById('finalScore');
const finalDist = document.getElementById('finalDist');
const unlockedSummary = document.getElementById('unlockedSummary');
const milestoneToast = document.getElementById('milestoneToast');
const milestoneTitle = document.getElementById('milestoneTitle');
const milestoneDesc = document.getElementById('milestoneDesc');
const milestoneLink = document.getElementById('milestoneLink');

// Buttons
document.getElementById('startBtn').addEventListener('click', startGame);
document.getElementById('restartBtn').addEventListener('click', startGame);
document.getElementById('openPortfolioBtn').addEventListener('click', openPortfolio);
document.getElementById('startClassicBtn').addEventListener('click', openPortfolio);
document.getElementById('gameOverPortfolioBtn').addEventListener('click', openPortfolio);
document.getElementById('closePortfolioBtn').addEventListener('click', closePortfolio);

// Resize canvas
let W = 0, H = 0;
function resize() {
  W = canvas.width = window.innerWidth;
  H = canvas.height = window.innerHeight;
}
window.addEventListener('resize', resize);
resize();

// Game Data
const SKILL_LIST = ['Java', 'Python', 'AWS', 'Docker', 'K8s', 'Git', 'SQL', 'Trivy'];
const MILESTONES = [
  {
    dist: 250,
    shown: false,
    title: 'Automated Health Check System',
    desc: 'DevSecOps Bash monitoring (80% threshold), Nginx Alpine Dockerfile, GitHub Actions CI/CD & Trivy scans.',
    link: 'https://github.com/23jr1a4421-kk/devops-scripting-devsecops'
  },
  {
    dist: 550,
    shown: false,
    title: 'TrustVault',
    desc: 'Full-stack web application built for secure vault workflows with responsive login & user management.',
    link: 'https://trustvault-zj3c.onrender.com/login'
  },
  {
    dist: 850,
    shown: false,
    title: 'Anti-Thefting Alarm',
    desc: 'Security-focused engineering portfolio project built for real-time threat detection and alerting.',
    link: ''
  }
];

// Game State
let gameState = 'start'; // 'start' | 'playing' | 'gameover' | 'paused'
let score = 0;
let distance = 0;
let speed = 10;
let trackOffset = 0;
let spawnTimer = 0;
let unlockedSkills = new Set();
let toastTimeout = null;

// Player State (3 lanes: 0 = Left, 1 = Center, 2 = Right)
const player = {
  lane: 1,
  targetX: 0,
  currentX: 0,
  yOffset: 0,
  vy: 0,
  isJumping: false,
  isSliding: false,
  slideTimer: 0
};

// Entities: obstacles & coins
let entities = [];

// Perspective helper
function project(laneIndex, z) {
  // z: 0 (horizon) -> 1 (bottom/player)
  const horizonY = H * 0.24;
  const bottomY = H * 0.92;
  const y = horizonY + (bottomY - horizonY) * Math.pow(z, 1.7);

  const scale = 0.14 + 0.86 * Math.pow(z, 1.5);
  const roadWidthBottom = Math.min(W * 0.78, 560);
  const roadWidth = roadWidthBottom * scale;
  const laneWidth = roadWidth / 3;
  const centerX = W / 2;
  const x = centerX + (laneIndex - 1) * laneWidth;

  return { x, y, scale, laneWidth, roadWidth };
}

function resetGame() {
  score = 0;
  distance = 0;
  speed = 10;
  spawnTimer = 0;
  entities = [];
  unlockedSkills = new Set();
  skillsHud.innerHTML = '';
  MILESTONES.forEach(m => (m.shown = false));
  hideToast();

  player.lane = 1;
  player.yOffset = 0;
  player.vy = 0;
  player.isJumping = false;
  player.isSliding = false;
  player.slideTimer = 0;
}

function startGame() {
  resetGame();
  gameState = 'playing';
  startScreen.classList.add('hidden');
  gameOverScreen.classList.add('hidden');
  portfolioModal.classList.add('hidden');
  hud.classList.remove('hidden');
}

function openPortfolio() {
  if (gameState === 'playing') {
    gameState = 'paused';
  }
  portfolioModal.classList.remove('hidden');
}

function closePortfolio() {
  portfolioModal.classList.add('hidden');
  if (gameState === 'paused') {
    gameState = 'playing';
  }
}

function triggerGameOver() {
  gameState = 'gameover';
  hud.classList.add('hidden');
  finalScore.textContent = Math.floor(score);
  finalDist.textContent = Math.floor(distance);

  unlockedSummary.innerHTML = '';
  if (unlockedSkills.size === 0) {
    unlockedSummary.innerHTML = '<span class="muted">Collect glowing skill orbs on your next run!</span>';
  } else {
    unlockedSkills.forEach(skill => {
      const pill = document.createElement('span');
      pill.className = 'skill-pill';
      pill.textContent = skill;
      unlockedSummary.appendChild(pill);
    });
  }
  gameOverScreen.classList.remove('hidden');
}

function showToast(milestone) {
  milestoneTitle.textContent = milestone.title;
  milestoneDesc.textContent = milestone.desc;
  if (milestone.link) {
    milestoneLink.href = milestone.link;
    milestoneLink.classList.remove('hidden');
  } else {
    milestoneLink.classList.add('hidden');
  }
  milestoneToast.classList.remove('hidden');

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(hideToast, 5500);
}

function hideToast() {
  milestoneToast.classList.add('hidden');
}

function addSkillBadge(skill) {
  if (unlockedSkills.has(skill)) return;
  unlockedSkills.add(skill);
  const pill = document.createElement('span');
  pill.className = 'skill-pill';
  pill.textContent = skill;
  skillsHud.appendChild(pill);
}

// Controls: Keyboard
window.addEventListener('keydown', e => {
  if (gameState !== 'playing') return;
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') {
    if (player.lane > 0) player.lane--;
  } else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') {
    if (player.lane < 2) player.lane++;
  } else if (e.key === 'ArrowUp' || e.key === ' ' || e.key === 'w' || e.key === 'W') {
    e.preventDefault();
    jump();
  } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
    slide();
  }
});

// Controls: Mobile Swipe
let touchStartX = 0;
let touchStartY = 0;
canvas.addEventListener('touchstart', e => {
  touchStartX = e.touches[0].clientX;
  touchStartY = e.touches[0].clientY;
});
canvas.addEventListener('touchend', e => {
  if (gameState !== 'playing') return;
  const dx = e.changedTouches[0].clientX - touchStartX;
  const dy = e.changedTouches[0].clientY - touchStartY;
  if (Math.abs(dx) > Math.abs(dy)) {
    if (dx > 30 && player.lane < 2) player.lane++;
    if (dx < -30 && player.lane > 0) player.lane--;
  } else {
    if (dy < -30) jump();
    if (dy > 30) slide();
  }
});

function jump() {
  if (!player.isJumping) {
    player.isJumping = true;
    player.isSliding = false;
    player.vy = 14;
  }
}

function slide() {
  if (!player.isJumping) {
    player.isSliding = true;
    player.slideTimer = 0.55;
  }
}

// Spawn Obstacles & Skill Coins
function spawnEntities() {
  const lane = Math.floor(Math.random() * 3);
  const isSkill = Math.random() < 0.45;

  if (isSkill) {
    const label = SKILL_LIST[Math.floor(Math.random() * SKILL_LIST.length)];
    entities.push({
      type: 'skill',
      lane,
      z: 0.02,
      label,
      collected: false
    });
  } else {
    entities.push({
      type: 'obstacle',
      lane,
      z: 0.02
    });
  }
}

// Draw Background, Skyline & 3-Lane Track
function drawWorld() {
  // Sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, H * 0.35);
  skyGrad.addColorStop(0, '#050712');
  skyGrad.addColorStop(1, '#101b3d');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  // Horizon glow
  const horizonY = H * 0.24;
  const glow = ctx.createRadialGradient(W / 2, horizonY, 20, W / 2, horizonY, W * 0.45);
  glow.addColorStop(0, 'rgba(0, 240, 255, 0.35)');
  glow.addColorStop(0.5, 'rgba(255, 46, 136, 0.14)');
  glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, H * 0.6);

  // Ground fill
  ctx.fillStyle = '#090d1f';
  ctx.fillRect(0, horizonY, W, H - horizonY);

  // Road trapezoid
  const pTopL = project(-0.5, 0);
  const pTopR = project(2.5, 0);
  const pBotL = project(-0.5, 1.05);
  const pBotR = project(2.5, 1.05);

  const roadGrad = ctx.createLinearGradient(0, horizonY, 0, H);
  roadGrad.addColorStop(0, '#0c132b');
  roadGrad.addColorStop(1, '#141d3b');
  ctx.fillStyle = roadGrad;
  ctx.beginPath();
  ctx.moveTo(pTopL.x, pTopL.y);
  ctx.lineTo(pTopR.x, pTopR.y);
  ctx.lineTo(pBotR.x, pBotR.y);
  ctx.lineTo(pBotL.x, pBotL.y);
  ctx.closePath();
  ctx.fill();

  // Horizontal scrolling ties / grid lines
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.16)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const z = ((i / 14) + trackOffset) % 1;
    const left = project(-0.5, z);
    const right = project(2.5, z);
    ctx.beginPath();
    ctx.moveTo(left.x, left.y);
    ctx.lineTo(right.x, right.y);
    ctx.stroke();
  }

  // Lane divider lines
  for (let l = 0; l <= 3; l++) {
    const top = project(l - 0.5, 0);
    const bot = project(l - 0.5, 1.05);
    ctx.strokeStyle = l === 0 || l === 3 ? '#00f0ff' : 'rgba(255,255,255,0.28)';
    ctx.lineWidth = l === 0 || l === 3 ? 3 : 2;
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(bot.x, bot.y);
    ctx.stroke();
  }
}

// Draw Player Avatar
function drawPlayer() {
  const pos = project(player.lane, 0.88);
  player.targetX = pos.x;
  if (player.currentX === 0) player.currentX = pos.x;
  player.currentX += (player.targetX - player.currentX) * 0.22;

  const baseW = pos.laneWidth * 0.42;
  const baseH = player.isSliding ? 28 : 56;
  const drawY = pos.y - player.yOffset - baseH;

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.beginPath();
  ctx.ellipse(player.currentX, pos.y + 4, baseW * 0.65, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glow body
  ctx.fillStyle = '#00f0ff';
  ctx.shadowColor = '#00f0ff';
  ctx.shadowBlur = 18;
  ctx.beginPath();
  ctx.roundRect(player.currentX - baseW / 2, drawY, baseW, baseH, 10);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Visor / Head accent
  ctx.fillStyle = '#061126';
  ctx.beginPath();
  ctx.roundRect(player.currentX - baseW * 0.34, drawY + 8, baseW * 0.68, 12, 4);
  ctx.fill();
}

// Draw Entities
function drawEntities() {
  entities.sort((a, b) => a.z - b.z);
  for (const ent of entities) {
    if (ent.collected) continue;
    const p = project(ent.lane, ent.z);

    if (ent.type === 'skill') {
      const r = Math.max(8, p.laneWidth * 0.26);
      ctx.fillStyle = '#00ff9d';
      ctx.shadowColor = '#00ff9d';
      ctx.shadowBlur = 15;
      ctx.beginPath();
      ctx.arc(p.x, p.y - r * 1.1, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#041410';
      ctx.font = `bold ${Math.max(8, Math.floor(r * 0.68))}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ent.label, p.x, p.y - r * 1.1);
    } else {
      const w = p.laneWidth * 0.68;
      const h = Math.max(12, p.laneWidth * 0.48);
      ctx.fillStyle = '#ff2e88';
      ctx.shadowColor = '#ff2e88';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.roundRect(p.x - w / 2, p.y - h, w, h, 6);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.fillStyle = '#ffffff';
      ctx.font = `bold ${Math.max(8, Math.floor(h * 0.38))}px monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('404', p.x, p.y - h / 2);
    }
  }
}

// Main Loop
let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;

  // Background track animates even on start screen
  if (gameState === 'playing' || gameState === 'start') {
    trackOffset = (trackOffset + dt * (gameState === 'playing' ? speed * 0.14 : 0.45)) % 1;
  }

  if (gameState === 'playing') {
    distance += dt * (speed * 2.8);
    score += dt * 10;
    speed = Math.min(22, 10 + distance / 300);

    scoreVal.textContent = Math.floor(score);
    distVal.textContent = Math.floor(distance);

    // Check Milestones
    for (const m of MILESTONES) {
      if (!m.shown && distance >= m.dist) {
        m.shown = true;
        showToast(m);
      }
    }

    // Jump physics
    if (player.isJumping) {
      player.yOffset += player.vy * dt * 28;
      player.vy -= 38 * dt;
      if (player.yOffset <= 0) {
        player.yOffset = 0;
        player.vy = 0;
        player.isJumping = false;
      }
    }

    // Slide timer
    if (player.isSliding) {
      player.slideTimer -= dt;
      if (player.slideTimer <= 0) player.isSliding = false;
    }

    // Spawn entities
    spawnTimer -= dt;
    if (spawnTimer <= 0) {
      spawnEntities();
      spawnTimer = Math.max(0.42, 0.95 - distance / 1800);
    }

    // Update & check collisions
    for (const ent of entities) {
      ent.z += dt * (0.48 + speed * 0.025);

      if (!ent.collected && ent.z > 0.81 && ent.z < 0.93 && ent.lane === player.lane) {
        if (ent.type === 'skill') {
          ent.collected = true;
          score += 50;
          addSkillBadge(ent.label);
        } else if (ent.type === 'obstacle') {
          // Allow jumping over 404 obstacles
          if (player.yOffset < 36) {
            triggerGameOver();
            break;
          }
        }
      }
    }
    entities = entities.filter(e => e.z < 1.15 && !e.collected);
  }

  // Render
  drawWorld();
  drawEntities();
  drawPlayer();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);