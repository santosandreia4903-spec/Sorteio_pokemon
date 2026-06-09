const SHAKE_REQUIRED = 100;
const SHAKE_DECAY_MS = 1200;
const CYCLE_INTERVAL_MS = 90;
const BALL_SIZE = 92;
const THROW_MIN_UP = 50;
const THROW_MIN_SPEED = 0.65;

const POKEMON_POOL = [
  { id: 25, name: "Pikachu" },
  { id: 6, name: "Charizard" },
  { id: 1, name: "Bulbasaur" },
  { id: 7, name: "Squirtle" },
  { id: 133, name: "Eevee" },
  { id: 150, name: "Mewtwo" },
  { id: 94, name: "Gengar" },
  { id: 143, name: "Snorlax" },
  { id: 448, name: "Lucario" },
  { id: 131, name: "Lapras" },
  { id: 149, name: "Dragonite" },
  { id: 282, name: "Gardevoir" },
];

const spriteUrl = (id) =>
  `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${id}.png`;

const formAdd = document.getElementById("form-add");
const nameInput = document.getElementById("name-input");
const nameList = document.getElementById("name-list");
const emptyState = document.getElementById("empty-state");
const countHint = document.getElementById("count-hint");
const remainingHint = document.getElementById("remaining-hint");
const btnClear = document.getElementById("btn-clear");
const btnResetDraws = document.getElementById("btn-reset-draws");
const drawerHistoryList = document.getElementById("drawer-history-list");
const drawerHistoryEmpty = document.getElementById("drawer-history-empty");
const navMenuBtn = document.getElementById("nav-menu-btn");
const navDrawer = document.getElementById("nav-drawer");
const navOverlay = document.getElementById("nav-overlay");
const navClose = document.getElementById("nav-close");
const navMenuBadge = document.getElementById("nav-menu-badge");
const navDrawerCount = document.getElementById("nav-drawer-count");

const cardArena = document.getElementById("card-arena");
const arenaInstruction = document.getElementById("arena-instruction");
const pokemonSlots = document.getElementById("pokemon-slots");
const arenaTargets = document.getElementById("arena-targets");
const throwTarget = document.getElementById("throw-target");
const throwField = document.getElementById("throw-field");
const pokeballEl = document.getElementById("pokeball");
const pokeballHint = document.getElementById("pokeball-hint");
const shakeMeterFill = document.getElementById("shake-meter-fill");
const arenaReveal = document.getElementById("arena-reveal");
const capturePokemonImg = document.getElementById("capture-pokemon-img");
const capturePokemonName = document.getElementById("capture-pokemon-name");
const captureTrainerName = document.getElementById("capture-trainer-name");
const captureDatetime = document.getElementById("capture-datetime");
const btnDismissReveal = document.getElementById("btn-dismiss-reveal");

const slots = [...pokemonSlots.querySelectorAll(".slot")];

let names = [];
let history = [];
let turmas = [];
let isBusy = false;
let shakeEnergy = 0;
let shakeDecayTimer = null;
let cycleTimer = null;
let pointerId = null;
let isDragging = false;
let dragOffset = { x: 0, y: 0 };
let dragStart = { x: 0, y: 0 };
let lastPointer = { x: 0, y: 0, t: 0 };
let releaseVelocity = { x: 0, y: 0 };
let ballX = 0;
let ballY = 0;
let lastShakeSound = 0;

function saveNames() {
  SorteioData.setNames(names);
}

function saveHistory() {
  SorteioData.setHistory(history);
}

function saveTurmas() {
  SorteioData.setTurmas(turmas);
}

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function normalizeName(value) {
  return value.trim().replace(/\s+/g, " ");
}

function getDrawnNames() {
  return new Set(history.map((h) => h.name.toLowerCase()));
}

function getRemaining() {
  const drawn = getDrawnNames();
  return names.filter((n) => !drawn.has(n.toLowerCase()));
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function formatDateTime(iso) {
  const d = new Date(iso);
  return d.toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function escapeHtml(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML;
}

function updateShakeMeter() {
  const pct = Math.min(100, (shakeEnergy / SHAKE_REQUIRED) * 100);
  shakeMeterFill.style.width = `${pct}%`;
  const ready = shakeEnergy >= SHAKE_REQUIRED;
  pokeballEl.classList.toggle("ready", ready);
  throwField.classList.toggle("field-ready", ready);
  arenaTargets.classList.toggle("target-ready", ready);

  if (isBusy) return;

  if (getRemaining().length === 0) {
    pokeballHint.textContent = "Todos já sorteados!";
    arenaInstruction.textContent = "Reinicie os sorteios ou adicione mais participantes.";
    return;
  }

  if (ready) {
    pokeballHint.textContent = "Pronto! Arremesse para os Pokémon!";
    arenaInstruction.textContent = "Arraste a bola para cima e solte na zona dos Pokémon!";
    arenaInstruction.classList.add("ready");
    throwTarget.textContent = "Arremesse aqui! ↑";
  } else {
    pokeballHint.textContent = `Chacoalhe no campo (${Math.floor(pct)}%)`;
    arenaInstruction.textContent = "Mova a Pokébola pelo campo e chacoalhe com energia!";
    arenaInstruction.classList.remove("ready");
    throwTarget.textContent = "Zona dos Pokémon";
    throwField.classList.remove("field-shaking");
  }
}

function getBallSize() {
  return pokeballEl.offsetWidth || BALL_SIZE;
}

function clampBallPosition(x, y) {
  const rect = throwField.getBoundingClientRect();
  const size = getBallSize();
  const maxX = rect.width - size;
  const maxY = rect.height - size;
  ballX = Math.max(0, Math.min(maxX, x));
  ballY = Math.max(0, Math.min(maxY, y));
}

function applyBallPosition() {
  pokeballEl.style.left = `${ballX}px`;
  pokeballEl.style.top = `${ballY}px`;
  pokeballEl.style.marginLeft = "0";
  pokeballEl.style.marginTop = "0";
}

function resetBallPosition() {
  const rect = throwField.getBoundingClientRect();
  const size = getBallSize();
  ballX = (rect.width - size) / 2;
  ballY = rect.height * 0.62 - size / 2;
  clampBallPosition(ballX, ballY);
  applyBallPosition();
}

function addShake(amount) {
  if (isBusy || getRemaining().length === 0) return;
  const prev = shakeEnergy;
  shakeEnergy = Math.min(SHAKE_REQUIRED + 20, shakeEnergy + amount);
  const now = Date.now();
  if (now - lastShakeSound > 110 && typeof SorteioFX !== "undefined") {
    lastShakeSound = now;
    SorteioFX.playShake();
  }
  if (prev < SHAKE_REQUIRED && shakeEnergy >= SHAKE_REQUIRED && typeof SorteioFX !== "undefined") {
    SorteioFX.vibrateReady();
  }
  updateShakeMeter();
  clearTimeout(shakeDecayTimer);
  shakeDecayTimer = setTimeout(() => {
    if (!isBusy && shakeEnergy < SHAKE_REQUIRED) {
      shakeEnergy = Math.max(0, shakeEnergy - 25);
      updateShakeMeter();
    }
  }, SHAKE_DECAY_MS);
}

function initSlotSprites() {
  const picks = [];
  while (picks.length < 3) {
    const p = pickRandom(POKEMON_POOL);
    if (!picks.find((x) => x.id === p.id)) picks.push(p);
  }
  slots.forEach((slot, i) => {
    const img = slot.querySelector(".slot-sprite");
    img.src = spriteUrl(picks[i].id);
    img.alt = picks[i].name;
  });
}

function startSlotCycling() {
  slots.forEach((s) => s.classList.add("cycling"));
  const remaining = getRemaining();
  const allNames = names.length ? names : ["—"];

  if (typeof SorteioFX !== "undefined") SorteioFX.startCyclingSound();

  cycleTimer = setInterval(() => {
    slots.forEach((slot, i) => {
      const nameEl = slot.querySelector(".slot-name");
      const img = slot.querySelector(".slot-sprite");
      const poolName = remaining.length ? pickRandom(remaining) : pickRandom(allNames);
      const poolMon = pickRandom(POKEMON_POOL);
      nameEl.textContent = typeof poolName === "string" ? poolName : poolName;
      img.src = spriteUrl(poolMon.id);
      img.alt = poolMon.name;
      slot.dataset.pokemonId = String(poolMon.id);
    });
  }, CYCLE_INTERVAL_MS);
}

function stopSlotCycling() {
  clearInterval(cycleTimer);
  slots.forEach((s) => s.classList.remove("cycling"));
  if (typeof SorteioFX !== "undefined") SorteioFX.stopCyclingSound();
}

function setSlotsFinal(winner, pokemon) {
  slots.forEach((slot, i) => {
    const nameEl = slot.querySelector(".slot-name");
    const img = slot.querySelector(".slot-sprite");
    if (i === 1) {
      nameEl.textContent = winner;
      img.src = spriteUrl(pokemon.id);
      img.alt = pokemon.name;
      slot.classList.add("target-hit");
    } else {
      const others = getRemaining().filter((n) => n !== winner);
      const other = others.length ? pickRandom(others) : pickRandom(names);
      const mons = POKEMON_POOL.filter((p) => p.id !== pokemon.id);
      const mon = mons.length ? pickRandom(mons) : pokemon;
      nameEl.textContent = other;
      img.src = spriteUrl(mon.id);
    }
  });
}

function renderHistory() {
  drawerHistoryList.innerHTML = "";
  const sorted = [...history].reverse();

  sorted.forEach((entry) => {
    const li = document.createElement("li");
    li.className = "history-item";
    const monName = entry.pokemonName || "Pokémon";
    const monId = entry.pokemonId || 25;
    li.innerHTML = `
      <img src="${spriteUrl(monId)}" alt="${escapeHtml(monName)}" loading="lazy" />
      <div class="history-item-info">
        <strong>${escapeHtml(entry.name)}</strong>
        <span>Capturou ${escapeHtml(monName)}</span>
      </div>
      <time datetime="${entry.drawnAt}">${formatDateTime(entry.drawnAt)}</time>
    `;
    drawerHistoryList.appendChild(li);
  });

  const count = history.length;
  drawerHistoryEmpty.classList.toggle("hidden", count > 0);
  btnResetDraws.disabled = count === 0 || isBusy;

  navMenuBadge.textContent = String(count);
  navMenuBadge.classList.toggle("hidden", count === 0);
  navDrawerCount.textContent =
    count === 1 ? "1 captura" : `${count} capturas`;
}

function openDrawer() {
  navDrawer.classList.add("open");
  navOverlay.classList.add("open");
  navDrawer.setAttribute("aria-hidden", "false");
  navMenuBtn.setAttribute("aria-expanded", "true");
  document.body.classList.add("drawer-open");
}

function closeDrawer() {
  navDrawer.classList.remove("open");
  navOverlay.classList.remove("open");
  navDrawer.setAttribute("aria-hidden", "true");
  navMenuBtn.setAttribute("aria-expanded", "false");
  document.body.classList.remove("drawer-open");
}

navMenuBtn.addEventListener("click", () => {
  if (navDrawer.classList.contains("open")) closeDrawer();
  else openDrawer();
});

navClose.addEventListener("click", closeDrawer);
navOverlay.addEventListener("click", closeDrawer);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && navDrawer.classList.contains("open")) closeDrawer();
});

function renderParticipants() {
  nameList.innerHTML = "";
  const drawn = getDrawnNames();

  names.forEach((name, index) => {
    const li = document.createElement("li");
    const wasDrawn = drawn.has(name.toLowerCase());
    li.className = `name-item${wasDrawn ? " drawn" : ""}`;

    const main = document.createElement("div");
    main.className = "name-item-main";
    const span = document.createElement("span");
    span.textContent = name;
    main.appendChild(span);

    if (wasDrawn) {
      const badge = document.createElement("span");
      badge.className = "badge-drawn";
      badge.textContent = "Já sorteado";
      main.appendChild(badge);
    }

    const removeBtn = document.createElement("button");
    removeBtn.type = "button";
    removeBtn.className = "btn-remove";
    removeBtn.setAttribute("aria-label", `Remover ${name}`);
    removeBtn.textContent = "×";
    removeBtn.disabled = isBusy;
    removeBtn.addEventListener("click", () => removeName(index));

    li.appendChild(main);
    li.appendChild(removeBtn);
    nameList.appendChild(li);
  });

  const count = names.length;
  const remaining = getRemaining().length;
  const label = count === 1 ? "participante" : "participantes";
  countHint.textContent = `${count} ${label} cadastrados`;
  remainingHint.textContent =
    remaining === 0 && count > 0
      ? "Todos os participantes já foram sorteados!"
      : `${remaining} disponíveis para o próximo sorteio`;

  emptyState.classList.toggle("hidden", count > 0);
  btnClear.disabled = count < 1 || isBusy;
  if (btnSaveAsTurma) btnSaveAsTurma.disabled = count < 1 || isBusy;


  const canDraw = remaining > 0;
  cardArena.classList.toggle("all-done", count > 0 && !canDraw);
  pokeballEl.classList.toggle("disabled", !canDraw || isBusy);

  if (!isBusy) updateShakeMeter();
}

function render() {
  renderParticipants();
  renderHistory();
  renderTurmas();
  if (!cycleTimer && !isBusy) initSlotSprites();
}

function addName(raw) {
  const name = normalizeName(raw);
  if (!name) return false;

  if (names.some((n) => n.toLowerCase() === name.toLowerCase())) {
    shakeInput();
    return false;
  }

  names.push(name);
  saveNames();
  render();
  return true;
}

function shakeInput() {
  nameInput.style.animation = "none";
  nameInput.offsetHeight;
  nameInput.style.animation = "input-shake 0.4s ease";
  setTimeout(() => { nameInput.style.animation = ""; }, 400);
}

if (!document.getElementById("input-shake-style")) {
  const s = document.createElement("style");
  s.id = "input-shake-style";
  s.textContent = `@keyframes input-shake {
    25% { transform: translateX(-5px); }
    75% { transform: translateX(5px); }
  }`;
  document.head.appendChild(s);
}

function removeName(index) {
  const removed = names[index];
  names.splice(index, 1);
  history = history.filter((h) => h.name.toLowerCase() !== removed.toLowerCase());
  saveNames();
  saveHistory();
  render();
}

async function runCaptureSequence(winner) {
  isBusy = true;
  cardArena.classList.add("is-busy");
  render();

  const pokemon = pickRandom(POKEMON_POOL);
  const drawnAt = new Date().toISOString();

  startSlotCycling();
  await delay(1800);
  stopSlotCycling();
  setSlotsFinal(winner, pokemon);
  await delay(600);

  arenaReveal.classList.remove("hidden");
  if (typeof SorteioFX !== "undefined") {
    SorteioFX.playCapture();
    SorteioFX.vibrateCapture();
    SorteioFX.fireConfetti();
  }
  capturePokemonImg.src = spriteUrl(pokemon.id);
  capturePokemonImg.alt = pokemon.name;
  capturePokemonName.textContent = pokemon.name;
  captureTrainerName.textContent = winner;
  captureDatetime.textContent = formatDateTime(drawnAt);

  history.push({
    name: winner,
    pokemonId: pokemon.id,
    pokemonName: pokemon.name,
    drawnAt,
  });
  saveHistory();
  renderHistory();

  document.querySelectorAll(".name-item").forEach((li) => {
    const span = li.querySelector(".name-item-main span");
    if (span && span.textContent === winner) {
      li.classList.add("winner-flash");
    }
  });

  await waitForDismiss(6000);
  closeReveal();
}

function waitForDismiss(autoMs) {
  return new Promise((resolve) => {
    const t = setTimeout(resolve, autoMs);
    btnDismissReveal.addEventListener(
      "click",
      () => {
        clearTimeout(t);
        resolve();
      },
      { once: true }
    );
  });
}

function closeReveal() {
  arenaReveal.classList.add("hidden");
  slots.forEach((s) => s.classList.remove("target-hit"));
  shakeEnergy = 0;
  pokeballEl.classList.remove("hidden-ball");
  resetBallPosition();
  initSlotSprites();
  isBusy = false;
  cardArena.classList.remove("is-busy");
  render();
}

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function getThrowTargetPoint(clientX) {
  const targetsRect = arenaTargets.getBoundingClientRect();
  const slotsRect = pokemonSlots.getBoundingClientRect();
  const centerY = slotsRect.top + slotsRect.height * 0.45;
  let targetX = targetsRect.left + targetsRect.width / 2;

  if (clientX != null) {
    const slotEls = slots;
    let closest = slotEls[1];
    let minDist = Infinity;
    slotEls.forEach((slot) => {
      const r = slot.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const d = Math.abs(clientX - cx);
      if (d < minDist) {
        minDist = d;
        closest = slot;
      }
    });
    const r = closest.getBoundingClientRect();
    targetX = r.left + r.width / 2;
  }

  return { x: targetX, y: centerY };
}

function throwPokeball(aimClientX) {
  if (isBusy || shakeEnergy < SHAKE_REQUIRED) return;
  const remaining = getRemaining();
  if (remaining.length === 0) return;

  const winner = pickRandom(remaining);
  if (typeof SorteioFX !== "undefined") SorteioFX.playThrow();
  const rect = pokeballEl.getBoundingClientRect();
  const target = getThrowTargetPoint(aimClientX);
  const size = getBallSize();
  const half = size / 2;

  isBusy = true;
  pokeballEl.classList.add("hidden-ball");

  const fly = document.createElement("div");
  fly.className = "flying-ball";
  fly.innerHTML = pokeballEl.querySelector(".pokeball").outerHTML;
  document.body.appendChild(fly);

  const startX = rect.left + rect.width / 2 - half;
  const startY = rect.top + rect.height / 2 - half;
  fly.style.left = `${startX}px`;
  fly.style.top = `${startY}px`;

  const endX = target.x - half;
  const endY = target.y - half;
  const duration = 620;
  const start = performance.now();
  let lastTrail = 0;

  function spawnTrail(x, y) {
    const trail = document.createElement("div");
    trail.className = "ball-trail";
    trail.style.left = `${x - 7}px`;
    trail.style.top = `${y - 7}px`;
    document.body.appendChild(trail);
    setTimeout(() => trail.remove(), 450);
  }

  function animateFly(now) {
    const t = Math.min(1, (now - start) / duration);
    const ease = 1 - Math.pow(1 - t, 2.8);
    const x = startX + (endX - startX) * ease;
    const arc = Math.sin(t * Math.PI) * 90;
    const y = startY + (endY - startY) * ease - arc;
    const rot = t * 900;
    const scale = 1 - t * 0.12;
    fly.style.left = `${x}px`;
    fly.style.top = `${y}px`;
    fly.style.transform = `rotate(${rot}deg) scale(${scale})`;

    if (now - lastTrail > 45) {
      lastTrail = now;
      spawnTrail(x + half, y + half);
    }

    if (t < 1) {
      requestAnimationFrame(animateFly);
    } else {
      fly.remove();
      slots.forEach((s) => s.classList.add("slot-hit-flash"));
      setTimeout(() => slots.forEach((s) => s.classList.remove("slot-hit-flash")), 400);
      shakeEnergy = 0;
      updateShakeMeter();
      runCaptureSequence(winner);
    }
  }

  requestAnimationFrame(animateFly);
}

function moveBallToPointer(clientX, clientY) {
  const fieldRect = throwField.getBoundingClientRect();
  const size = getBallSize();
  const x = clientX - fieldRect.left - dragOffset.x;
  const y = clientY - fieldRect.top - dragOffset.y;
  clampBallPosition(x, y);
  applyBallPosition();
}

function trackPointerMotion(e) {
  const now = performance.now();
  const dx = e.clientX - lastPointer.x;
  const dy = e.clientY - lastPointer.y;
  const dt = Math.max(now - lastPointer.t, 8);
  const speed = (Math.abs(dx) + Math.abs(dy)) / dt;

  releaseVelocity = { x: dx / dt, y: -dy / dt };

  if (speed > 0.5) {
    addShake(speed * 3);
    pokeballEl.classList.add("shaking");
    throwField.classList.add("field-shaking");
  }

  lastPointer = { x: e.clientX, y: e.clientY, t: now };
}

function canThrow(e) {
  if (shakeEnergy < SHAKE_REQUIRED) return false;

  const upDy = dragStart.y - e.clientY;
  const upwardSpeed = releaseVelocity.y;
  const fieldRect = throwField.getBoundingClientRect();
  const ballCenterY = fieldRect.top + ballY + getBallSize() / 2;
  const inUpperZone = ballY < fieldRect.height * 0.35;
  const flickUp = upwardSpeed >= THROW_MIN_SPEED || upDy >= THROW_MIN_UP;

  return flickUp || inUpperZone;
}

function startDrag(e) {
  if (pokeballEl.classList.contains("disabled") || isBusy) return;
  pointerId = e.pointerId;
  isDragging = true;
  const ballRect = pokeballEl.getBoundingClientRect();
  dragOffset.x = e.clientX - ballRect.left;
  dragOffset.y = e.clientY - ballRect.top;
  dragStart = { x: e.clientX, y: e.clientY };
  lastPointer = { x: e.clientX, y: e.clientY, t: performance.now() };
  releaseVelocity = { x: 0, y: 0 };
  pokeballEl.classList.add("is-dragging");
  e.target.setPointerCapture(pointerId);
  e.preventDefault();
}

function endDrag(e) {
  if (pointerId !== e.pointerId) return;
  try { e.target.releasePointerCapture(pointerId); } catch(err) {}
  pointerId = null;
  isDragging = false;
  pokeballEl.classList.remove("is-dragging", "shaking");
  throwField.classList.remove("field-shaking");

  if (canThrow(e)) {
    throwPokeball(e.clientX);
  }
}

pokeballEl.addEventListener("pointerdown", startDrag);

throwField.addEventListener("pointerdown", (e) => {
  if (e.target === pokeballEl || pokeballEl.contains(e.target)) return;
  if (pokeballEl.classList.contains("disabled") || isBusy) return;
  const fieldRect = throwField.getBoundingClientRect();
  const size = getBallSize();
  ballX = e.clientX - fieldRect.left - size / 2;
  ballY = e.clientY - fieldRect.top - size / 2;
  clampBallPosition(ballX, ballY);
  applyBallPosition();
  startDrag(e);
});

window.addEventListener("pointermove", (e) => {
  if (pointerId !== e.pointerId || !isDragging || isBusy) return;
  moveBallToPointer(e.clientX, e.clientY);
  trackPointerMotion(e);
});

window.addEventListener("pointerup", endDrag);
window.addEventListener("pointercancel", (e) => {
  if (pointerId !== e.pointerId) return;
  try { e.target.releasePointerCapture(pointerId); } catch(err) {}
  pointerId = null;
  isDragging = false;
  pokeballEl.classList.remove("is-dragging", "shaking");
  throwField.classList.remove("field-shaking");
});

window.addEventListener("resize", () => {
  if (!isBusy && !isDragging) resetBallPosition();
});

/* Device shake (mobile) */
if (window.DeviceMotionEvent) {
  let lastAccel = { x: 0, y: 0, z: 0 };
  window.addEventListener(
    "devicemotion",
    (e) => {
      if (isBusy || getRemaining().length === 0) return;
      const a = e.accelerationIncludingGravity;
      if (!a) return;
      const delta =
        Math.abs(a.x - lastAccel.x) +
        Math.abs(a.y - lastAccel.y) +
        Math.abs(a.z - lastAccel.z);
      lastAccel = { x: a.x, y: a.y, z: a.z };
      if (delta > 12) {
        addShake(delta * 0.35);
        throwField.classList.add("field-shaking");
        pokeballEl.classList.add("shaking");
        clearTimeout(window._deviceShakeT);
        window._deviceShakeT = setTimeout(() => {
          throwField.classList.remove("field-shaking");
          if (!isDragging) pokeballEl.classList.remove("shaking");
        }, 180);
      }
    },
    { passive: true }
  );
}

formAdd.addEventListener("submit", (e) => {
  e.preventDefault();
  if (addName(nameInput.value)) nameInput.value = "";
  nameInput.focus();
});

btnClear.addEventListener("click", () => {
  if (names.length === 0) return;
  if (!confirm("Remover todos os participantes e o histórico de sorteios?")) return;
  names = [];
  history = [];
  saveNames();
  saveHistory();
  render();
});

btnResetDraws.addEventListener("click", () => {
  if (history.length === 0) return;
  if (!confirm("Reiniciar sorteios? Todos poderão ser sorteados novamente.")) return;
  history = [];
  saveHistory();
  shakeEnergy = 0;
  render();
});

/* =============================================
   SISTEMA DE TURMAS
   ============================================= */

let editingTurmaId = null;   // null = criando, string = editando
let modalMembros = [];       // membros temporários no modal aberto

const turmasContainer   = document.getElementById("turmas-container");
const turmasEmpty       = document.getElementById("turmas-empty");
const btnNovaTurma      = document.getElementById("btn-nova-turma");
const btnSaveAsTurma    = document.getElementById("btn-save-as-turma");
const modalTurma        = document.getElementById("modal-turma");
const modalTurmaOverlay = document.getElementById("modal-turma-overlay");
const modalTurmaTitle   = document.getElementById("modal-turma-title");
const inputTurmaName    = document.getElementById("input-turma-name");
const turmaMembroInput  = document.getElementById("turma-membro-input");
const turmaMembrosForm  = document.getElementById("turma-membros-form");
const turmaMembersList  = document.getElementById("turma-membros-list");
const turmaMembrosCount = document.getElementById("turma-membros-count");
const btnSalvarTurma    = document.getElementById("btn-salvar-turma");
const btnCancelarTurma  = document.getElementById("btn-cancelar-turma");

function renderModalMembros() {
  turmaMembersList.innerHTML = "";
  modalMembros.forEach((m, i) => {
    const li = document.createElement("li");
    li.className = "turma-membro-item";
    li.innerHTML = `
      <span class="turma-membro-num">${i + 1}</span>
      <span class="turma-membro-nome">${escapeHtml(m)}</span>
      <button type="button" class="btn-membro-remove" aria-label="Remover ${escapeHtml(m)}">×</button>
    `;
    li.querySelector(".btn-membro-remove").addEventListener("click", () => {
      modalMembros.splice(i, 1);
      renderModalMembros();
    });
    turmaMembersList.appendChild(li);
  });
  turmaMembrosCount.textContent =
    modalMembros.length === 0 ? "Nenhum membro ainda" :
    modalMembros.length === 1 ? "1 membro" :
    `${modalMembros.length} membros`;
  renderModalChips();
}

function renderModalChips() {
  const chipsEl    = document.getElementById("modal-chips");
  const sectionEl  = document.getElementById("modal-chips-section");
  const addAllBtn  = document.getElementById("btn-add-all-chips");
  if (!chipsEl || !sectionEl) return;

  const available = names.filter(
    (n) => !modalMembros.some((m) => m.toLowerCase() === n.toLowerCase())
  );

  if (available.length === 0 || names.length === 0) {
    sectionEl.classList.add("hidden");
    return;
  }

  sectionEl.classList.remove("hidden");
  if (addAllBtn) addAllBtn.textContent = `+ Todos (${available.length})`;

  chipsEl.innerHTML = "";
  available.forEach((name) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "modal-chip";
    chip.textContent = name;
    chip.addEventListener("click", () => {
      if (!modalMembros.some((m) => m.toLowerCase() === name.toLowerCase())) {
        modalMembros.push(name);
        renderModalMembros();
      }
    });
    chipsEl.appendChild(chip);
  });
}

function openModalTurma(turmaId) {
  editingTurmaId = turmaId || null;
  if (editingTurmaId) {
    const t = turmas.find((x) => x.id === editingTurmaId);
    modalTurmaTitle.textContent = "Editar turma";
    inputTurmaName.value = t ? t.name : "";
    modalMembros = t ? [...t.members] : [];
  } else {
    modalTurmaTitle.textContent = "Nova turma";
    inputTurmaName.value = "";
    modalMembros = [];
  }
  renderModalMembros();
  renderModalChips();
  modalTurmaOverlay.classList.add("open");
  modalTurma.classList.add("open");
  document.body.classList.add("modal-turma-open");
  setTimeout(() => inputTurmaName.focus(), 80);
}

function closeModalTurma() {
  modalTurmaOverlay.classList.remove("open");
  modalTurma.classList.remove("open");
  document.body.classList.remove("modal-turma-open");
  editingTurmaId = null;
  modalMembros = [];
}

function salvarTurma() {
  const name = inputTurmaName.value.trim();
  if (!name) {
    inputTurmaName.focus();
    inputTurmaName.classList.add("input-error");
    setTimeout(() => inputTurmaName.classList.remove("input-error"), 500);
    return;
  }
  if (editingTurmaId) {
    const idx = turmas.findIndex((x) => x.id === editingTurmaId);
    if (idx !== -1) {
      turmas[idx].name = name;
      turmas[idx].members = [...modalMembros];
    }
  } else {
    turmas.push({ id: genId(), name, members: [...modalMembros] });
  }
  saveTurmas();
  closeModalTurma();
  renderTurmas();
}

function deleteTurma(id) {
  if (!confirm("Excluir esta turma permanentemente?")) return;
  turmas = turmas.filter((t) => t.id !== id);
  saveTurmas();
  renderTurmas();
}

function loadTurmaIntoSorteio(id) {
  const t = turmas.find((x) => x.id === id);
  if (!t) return;
  if (t.members.length === 0) {
    alert("Esta turma não tem membros. Edite-a e adicione nomes primeiro.");
    return;
  }
  const msg = names.length > 0
    ? `Substituir os ${names.length} participante(s) atual(is) pelos ${t.members.length} aluno(s) de "${t.name}"?`
    : null;
  if (msg && !confirm(msg)) return;
  names = [...t.members];
  history = history.filter((h) => names.some((n) => n.toLowerCase() === h.name.toLowerCase()));
  saveNames();
  saveHistory();
  render();
}

function renderTurmas() {
  turmasContainer.innerHTML = "";
  if (turmas.length === 0) {
    turmasEmpty.classList.remove("hidden");
    return;
  }
  turmasEmpty.classList.add("hidden");
  turmas.forEach((t) => {
    const card = document.createElement("div");
    card.className = "turma-card";
    card.innerHTML = `
      <div class="turma-card-info">
        <span class="turma-card-name">${escapeHtml(t.name)}</span>
        <span class="turma-card-count">${t.members.length} ${t.members.length === 1 ? "aluno" : "alunos"}</span>
      </div>
      <div class="turma-card-actions">
        <button type="button" class="btn btn-turma-load" title="Carregar turma no sorteio">Carregar ↗</button>
        <button type="button" class="btn btn-turma-edit" title="Editar turma">Editar</button>
        <button type="button" class="btn btn-turma-del" title="Excluir turma">✕</button>
      </div>
    `;
    card.querySelector(".btn-turma-load").addEventListener("click", () => loadTurmaIntoSorteio(t.id));
    card.querySelector(".btn-turma-edit").addEventListener("click", () => openModalTurma(t.id));
    card.querySelector(".btn-turma-del").addEventListener("click", () => deleteTurma(t.id));
    turmasContainer.appendChild(card);
  });
}

/* Salvar lista atual como turma */
function saveCurrentAsTurma() {
  if (names.length === 0) return;
  openModalTurma(null);
  // Pré-preenche com todos os participantes atuais
  modalMembros = [...names];
  renderModalMembros();
}

/* Eventos do modal */
btnNovaTurma.addEventListener("click", () => openModalTurma(null));
btnSaveAsTurma.addEventListener("click", saveCurrentAsTurma);
btnSalvarTurma.addEventListener("click", salvarTurma);
btnCancelarTurma.addEventListener("click", closeModalTurma);
modalTurmaOverlay.addEventListener("click", closeModalTurma);

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && modalTurma.classList.contains("open")) closeModalTurma();
});

/* Botão 'Adicionar todos' na seção de chips */
document.getElementById("btn-add-all-chips")?.addEventListener("click", () => {
  const available = names.filter(
    (n) => !modalMembros.some((m) => m.toLowerCase() === n.toLowerCase())
  );
  modalMembros = [...modalMembros, ...available];
  renderModalMembros();
});

turmaMembrosForm.addEventListener("submit", (e) => {
  e.preventDefault();
  const val = turmaMembroInput.value.trim().replace(/\s+/g, " ");
  if (!val) return;
  if (modalMembros.some((m) => m.toLowerCase() === val.toLowerCase())) {
    turmaMembroInput.classList.add("input-error");
    setTimeout(() => turmaMembroInput.classList.remove("input-error"), 500);
    return;
  }
  modalMembros.push(val);
  turmaMembroInput.value = "";
  renderModalMembros();
  turmaMembroInput.focus();
});

function bindDataActions() {
  const btnExport = document.getElementById("btn-export-json");
  const btnImport = document.getElementById("btn-import-json");
  const inputImport = document.getElementById("input-import-json");

  btnExport?.addEventListener("click", () => SorteioData.exportToFile());

  btnImport?.addEventListener("click", () => inputImport?.click());

  inputImport?.addEventListener("change", async () => {
    const file = inputImport.files?.[0];
    if (!file) return;
    if (!confirm("Importar este JSON? Os dados atuais serão substituídos.")) {
      inputImport.value = "";
      return;
    }
    try {
      const imported = await SorteioData.importFromFile(file);
      names = imported.names;
      history = imported.history;
      turmas = imported.turmas;
      if (typeof SorteioFX !== "undefined") SorteioFX.applySettings(imported.settings);
      render();
      alert("Dados importados com sucesso!");
    } catch (err) {
      alert(err.message || "Não foi possível importar o arquivo.");
    } finally {
      inputImport.value = "";
    }
  });
}

function startApp() {
  const stored = SorteioData.getData();
  names = stored.names;
  history = stored.history;
  turmas = stored.turmas;

  if (typeof SorteioFX !== "undefined") {
    SorteioFX.init({
      getHistory: () => history,
      formatDateTime,
      settings: stored.settings,
    });
  }

  bindDataActions();
  render();
  initSlotSprites();
  resetBallPosition();
  nameInput.focus();
}

SorteioData.init().then(startApp);
