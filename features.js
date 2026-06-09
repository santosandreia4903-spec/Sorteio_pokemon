/**
 * Sons, confete, exportação, modo apresentação e vibração
 */
const SorteioFX = (() => {
  let audioCtx = null;
  let settings = { sound: true, vibrate: true };
  let confettiAnim = null;
  let presentationActive = false;
  let cyclingInterval = null;
  let cyclingTick = 0;

  const confettiCanvas = () => document.getElementById("confetti-canvas");

  function loadSettings(initial) {
    if (initial) {
      settings = { sound: true, vibrate: true, ...initial };
      return;
    }
    if (typeof SorteioData !== "undefined") {
      settings = { ...settings, ...SorteioData.getSettings() };
    }
  }

  function saveSettings() {
    if (typeof SorteioData !== "undefined") {
      SorteioData.setSettings(settings);
    }
  }

  function applySettings(next) {
    settings = { sound: true, vibrate: true, ...next };
    const soundEl = document.getElementById("opt-sound");
    const vibrateEl = document.getElementById("opt-vibrate");
    if (soundEl) soundEl.checked = settings.sound;
    if (vibrateEl) vibrateEl.checked = settings.vibrate;
    saveSettings();
  }

  function ensureAudio() {
    if (!settings.sound) return null;
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      audioCtx = new Ctx();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function tone(freq, duration, type = "sine", gain = 0.12, when = 0) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime + when);
    g.gain.setValueAtTime(gain, ctx.currentTime + when);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + duration + 0.05);
  }

  function noiseBurst(duration = 0.08, gain = 0.06) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const bufferSize = ctx.sampleRate * duration;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(ctx.destination);
    src.start();
  }

  function playShake() {
    if (!settings.sound) return;
    noiseBurst(0.05, 0.04);
  }

  function playCyclingTick(tickIndex) {
    const ctx = ensureAudio();
    if (!ctx) return;

    // Frequência aumenta com o tick para criar aceleração dramática
    const progress = Math.min(tickIndex / 18, 1);
    const baseFreq = 180 + progress * 320;
    const tickDuration = 0.04 + (1 - progress) * 0.04;

    // Tom metálico de clique (como slot machine)
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(baseFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.4, ctx.currentTime + tickDuration);
    g.gain.setValueAtTime(0.055 + progress * 0.04, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + tickDuration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + tickDuration + 0.02);

    // Ruído de "roda girando" mais intenso conforme acelera
    noiseBurst(0.025 + progress * 0.015, 0.018 + progress * 0.012);
  }

  function startCyclingSound() {
    if (!settings.sound) return;
    stopCyclingSound();
    cyclingTick = 0;
    // Intervalo começa lento (150ms) e acelera até 65ms conforme os ticks passam
    function scheduleNext() {
      const progress = Math.min(cyclingTick / 18, 1);
      const interval = Math.round(145 - progress * 80);
      playCyclingTick(cyclingTick);
      cyclingTick++;
      cyclingInterval = setTimeout(scheduleNext, interval);
    }
    scheduleNext();
  }

  function stopCyclingSound() {
    if (cyclingInterval) {
      clearTimeout(cyclingInterval);
      cyclingInterval = null;
    }
    cyclingTick = 0;
    // Whoosh de impacto ao parar
    if (!settings.sound) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(520, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 0.28);
    g.gain.setValueAtTime(0.1, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.35);
    noiseBurst(0.12, 0.07);
  }

  function playThrow() {
    if (!settings.sound) return;
    const ctx = ensureAudio();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(280, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(90, ctx.currentTime + 0.35);
    g.gain.setValueAtTime(0.07, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.45);
  }

  function playCapture() {
    if (!settings.sound) return;
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, "square", 0.07, i * 0.1));
    setTimeout(() => tone(1318, 0.35, "sine", 0.09, 0), 420);
  }

  function vibrateCapture() {
    if (!settings.vibrate || !navigator.vibrate) return;
    navigator.vibrate([80, 50, 120, 50, 200]);
  }

  function vibrateReady() {
    if (!settings.vibrate || !navigator.vibrate) return;
    navigator.vibrate(30);
  }

  function fireConfetti() {
    const canvas = confettiCanvas();
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = (canvas.width = window.innerWidth);
    const h = (canvas.height = window.innerHeight);
    const colors = ["#ef4444", "#fde047", "#3b82f6", "#34d399", "#f472b6", "#a78bfa", "#fff"];
    const particles = Array.from({ length: 120 }, () => ({
      x: w * 0.5 + (Math.random() - 0.5) * w * 0.4,
      y: h * 0.35,
      vx: (Math.random() - 0.5) * 14,
      vy: Math.random() * -14 - 4,
      rot: Math.random() * 360,
      vr: (Math.random() - 0.5) * 12,
      size: Math.random() * 8 + 4,
      color: colors[Math.floor(Math.random() * colors.length)],
      shape: Math.random() > 0.5 ? "rect" : "circle",
      life: 1,
    }));

    if (confettiAnim) cancelAnimationFrame(confettiAnim);

    const start = performance.now();
    const duration = 2800;

    function frame(now) {
      const t = (now - start) / duration;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;
      particles.forEach((p) => {
        if (p.life <= 0) return;
        alive++;
        p.vy += 0.35;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life = 1 - t;
        if (p.life <= 0) return;
        ctx.globalAlpha = Math.min(1, p.life * 1.5);
        ctx.fillStyle = p.color;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rot * Math.PI) / 180);
        if (p.shape === "rect") {
          ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        } else {
          ctx.beginPath();
          ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      });
      ctx.globalAlpha = 1;
      if (t < 1 && alive > 0) {
        confettiAnim = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
        confettiAnim = null;
      }
    }
    confettiAnim = requestAnimationFrame(frame);
  }

  function buildExportText(history, formatDateTime) {
    if (!history.length) return "";
    const lines = ["🏆 *Sorteio Pokémon — Resultados*", ""];
    [...history].reverse().forEach((entry, i) => {
      const when = formatDateTime(entry.drawnAt);
      lines.push(
        `${i + 1}. *${entry.name}*`,
        `   Pokémon: ${entry.pokemonName || "—"}`,
        `   ${when}`,
        ""
      );
    });
    lines.push(`Total: ${history.length} sorteio(s)`);
    return lines.join("\n");
  }

  function buildPlainText(history, formatDateTime) {
    return buildExportText(history, formatDateTime).replace(/\*/g, "");
  }

  function exportWhatsApp(history, formatDateTime) {
    const text = buildExportText(history, formatDateTime);
    if (!text) {
      alert("Nenhum sorteio para exportar ainda.");
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  }

  function exportCopy(history, formatDateTime) {
    const text = buildPlainText(history, formatDateTime);
    if (!text) {
      alert("Nenhum sorteio para copiar ainda.");
      return;
    }
    navigator.clipboard.writeText(text).then(
      () => showToast("Lista copiada!"),
      () => {
        prompt("Copie o texto:", text);
      }
    );
  }

  function exportPrint(history, formatDateTime) {
    if (!history.length) {
      alert("Nenhum sorteio para imprimir ainda.");
      return;
    }
    const area = document.getElementById("print-area");
    if (!area) return;
    const rows = [...history]
      .reverse()
      .map(
        (e, i) => `
      <tr>
        <td>${i + 1}</td>
        <td><strong>${escapeHtml(e.name)}</strong></td>
        <td>${escapeHtml(e.pokemonName || "—")}</td>
        <td>${escapeHtml(formatDateTime(e.drawnAt))}</td>
      </tr>`
      )
      .join("");
    area.innerHTML = `
      <h1>Sorteio Pokémon — Resultados</h1>
      <p>Gerado em ${escapeHtml(formatDateTime(new Date().toISOString()))}</p>
      <table>
        <thead><tr><th>#</th><th>Treinador</th><th>Pokémon</th><th>Data/Hora</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
    window.print();
  }

  function escapeHtml(text) {
    const d = document.createElement("div");
    d.textContent = text;
    return d.innerHTML;
  }

  function showToast(msg) {
    let el = document.getElementById("fx-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "fx-toast";
      el.className = "fx-toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function unlockAudio() {
    ensureAudio();
  }

  function togglePresentation() {
    const btn = document.getElementById("btn-presentation");
    if (!document.fullscreenElement && presentationActive === false) {
      const el = document.documentElement;
      const req = el.requestFullscreen || el.webkitRequestFullscreen;
      if (req) req.call(el).catch(() => {});
      document.body.classList.add("presentation-mode");
      presentationActive = true;
      if (btn) {
        btn.textContent = "Sair da apresentação";
        btn.setAttribute("aria-pressed", "true");
      }
    } else {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (document.fullscreenElement && exit) exit.call(document);
      document.body.classList.remove("presentation-mode");
      presentationActive = false;
      if (btn) {
        btn.textContent = "Modo apresentação";
        btn.setAttribute("aria-pressed", "false");
      }
    }
  }

  function onFullscreenChange() {
    if (!document.fullscreenElement && presentationActive) {
      document.body.classList.remove("presentation-mode");
      presentationActive = false;
      const btn = document.getElementById("btn-presentation");
      if (btn) {
        btn.textContent = "Modo apresentação";
        btn.setAttribute("aria-pressed", "false");
      }
    }
  }

  function bindSettings() {
    const soundEl = document.getElementById("opt-sound");
    const vibrateEl = document.getElementById("opt-vibrate");
    if (soundEl) {
      soundEl.checked = settings.sound;
      soundEl.addEventListener("change", () => {
        settings.sound = soundEl.checked;
        saveSettings();
        if (settings.sound) unlockAudio();
      });
    }
    if (vibrateEl) {
      vibrateEl.checked = settings.vibrate;
      vibrateEl.addEventListener("change", () => {
        settings.vibrate = vibrateEl.checked;
        saveSettings();
      });
    }
    document.body.addEventListener(
      "pointerdown",
      () => unlockAudio(),
      { once: false, passive: true }
    );
  }

  function bindExport(getHistory, formatDateTime) {
    document.getElementById("btn-export-whatsapp")?.addEventListener("click", () => {
      exportWhatsApp(getHistory(), formatDateTime);
    });
    document.getElementById("btn-export-copy")?.addEventListener("click", () => {
      exportCopy(getHistory(), formatDateTime);
    });
    document.getElementById("btn-export-print")?.addEventListener("click", () => {
      exportPrint(getHistory(), formatDateTime);
    });
  }

  function init({ getHistory, formatDateTime, settings: initialSettings }) {
    loadSettings(initialSettings);
    bindSettings();
    bindExport(getHistory, formatDateTime);
    document.getElementById("btn-presentation")?.addEventListener("click", togglePresentation);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    document.addEventListener("webkitfullscreenchange", onFullscreenChange);
    window.addEventListener("resize", () => {
      const c = confettiCanvas();
      if (c && !confettiAnim) {
        c.width = window.innerWidth;
        c.height = window.innerHeight;
      }
    });
  }

  return {
    init,
    applySettings,
    playShake,
    playThrow,
    playCapture,
    startCyclingSound,
    stopCyclingSound,
    vibrateCapture,
    vibrateReady,
    fireConfetti,
    isSoundOn: () => settings.sound,
  };
})();
