"use strict";

/* =====================================================
   STATE & WEATHER DICTIONARY (ENGLISH ONLY)
===================================================== */
const state = {
  latitude: 35.6892,
  longitude: 51.3890,
  city: "Tehran",
  weather: null,
  aqi: 78,
  aqiData: null,
  simMode: "live"
};

const weatherDict = {
  0:  { en: "Sunny", mode: "sunny", icon: "☀️", summary: "Generally sunny with a gentle breeze. UV index is moderate." },
  1:  { en: "Mainly Clear", mode: "sunny", icon: "🌤", summary: "Mostly clear skies with pleasant temperatures throughout the day." },
  2:  { en: "Partly Cloudy", mode: "cloudy", icon: "⛅", summary: "Partly cloudy skies with mild winds." },
  3:  { en: "Overcast", mode: "cloudy", icon: "☁️", summary: "Cloudy skies expected through the afternoon." },
  45: { en: "Foggy", mode: "fog", icon: "🌫", summary: "Dense fog reducing visibility. Drive carefully." },
  48: { en: "Rime Fog", mode: "fog", icon: "🌫", summary: "Freezing fog with low visibility." },
  51: { en: "Light Drizzle", mode: "rain", icon: "🌦", summary: "Light drizzle expected. Keep an umbrella handy." },
  53: { en: "Drizzle", mode: "rain", icon: "🌧", summary: "Steady light rain showers through the day." },
  55: { en: "Dense Drizzle", mode: "rain", icon: "🌧", summary: "Persistent drizzle and damp conditions." },
  61: { en: "Light Rain", mode: "rain", icon: "🌧", summary: "Rain showers expected through the afternoon. Rain intensity is moderate." },
  63: { en: "Rainy", mode: "rain", icon: "🌧", summary: "Rain showers expected through the afternoon. Rain intensity is moderate." },
  65: { en: "Heavy Rain", mode: "rain", icon: "🌧", summary: "Heavy rain showers expected. Wet roads and gusty winds." },
  71: { en: "Light Snow", mode: "snow", icon: "🌨", summary: "Light snow with a freezing breeze. Ice forming on surfaces." },
  73: { en: "Snow", mode: "snow", icon: "❄️", summary: "Light snow with a freezing breeze. Ice forming on surfaces." },
  75: { en: "Heavy Snow", mode: "snow", icon: "❄️", summary: "Heavy snowfall accumulating on the ground. Bundle up warmly." },
  77: { en: "Snow Grains", mode: "snow", icon: "❄️", summary: "Cold wintry conditions with snow grains." },
  80: { en: "Rain Showers", mode: "rain", icon: "🌦", summary: "Passing rain showers with brief breaks." },
  81: { en: "Moderate Showers", mode: "rain", icon: "🌧", summary: "Moderate rain showers expected." },
  82: { en: "Violent Showers", mode: "thunder", icon: "⛈", summary: "Intense downpours and gusty winds." },
  85: { en: "Snow Showers", mode: "snow", icon: "🌨", summary: "Intermittent snow showers and cold wind." },
  86: { en: "Heavy Snow Showers", mode: "snow", icon: "❄️", summary: "Heavy snow showers with rapid accumulation." },
  95: { en: "Thunderstorm", mode: "thunder", icon: "⛈", summary: "Severe thunderstorm with heavy rain and strong gusty winds. Lightning warning active." },
  96: { en: "Thunderstorm & Hail", mode: "thunder", icon: "⛈", summary: "Severe thunderstorm with hail and frequent lightning." },
  99: { en: "Severe Thunderstorm", mode: "thunder", icon: "⛈", summary: "Severe thunderstorm warning active. Seek shelter indoors." }
};

function getWindDirText(deg) {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(((deg || 0) % 360) / 45) % 8];
}

/* =====================================================
   WEB AUDIO ENGINE (RAIN, WIND, THUNDER)
===================================================== */
const SoundFX = {
  ctx: null,
  enabled: false,
  rainGain: null,
  windGain: null,
  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const len = this.ctx.sampleRate * 2;
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * 0.15;

    const rSrc = this.ctx.createBufferSource();
    rSrc.buffer = buf; rSrc.loop = true;
    const rFlt = this.ctx.createBiquadFilter();
    rFlt.type = "bandpass"; rFlt.frequency.value = 1100;
    this.rainGain = this.ctx.createGain(); this.rainGain.gain.value = 0;
    rSrc.connect(rFlt).connect(this.rainGain).connect(this.ctx.destination);
    rSrc.start();

    const wSrc = this.ctx.createBufferSource();
    wSrc.buffer = buf; wSrc.loop = true;
    const wFlt = this.ctx.createBiquadFilter();
    wFlt.type = "lowpass"; wFlt.frequency.value = 260;
    this.windGain = this.ctx.createGain(); this.windGain.gain.value = 0;
    wSrc.connect(wFlt).connect(this.windGain).connect(this.ctx.destination);
    wSrc.start();
  },
  toggle() {
    this.init();
    if (!this.ctx) return;
    if (this.ctx.state === "suspended") this.ctx.resume();
    this.enabled = !this.enabled;
    document.getElementById("soundToggle").textContent = this.enabled ? "🔊" : "🔇";
    if (!this.enabled) {
      this.rainGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
      this.windGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    }
  },
  update(mode) {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const r = (mode === "rain" || mode === "thunder") ? 0.35 : 0;
    const w = (mode === "windy" || mode === "thunder") ? 0.35 : 0.04;
    this.rainGain.gain.setTargetAtTime(r, now, 0.3);
    this.windGain.gain.setTargetAtTime(w, now, 0.3);
  },
  thunder() {
    if (!this.enabled || !this.ctx) return;
    const now = this.ctx.currentTime;
    const dur = 2.2;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * dur, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (this.ctx.sampleRate * 0.7));
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const flt = this.ctx.createBiquadFilter(); flt.type = "lowpass"; flt.frequency.value = 140;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.75, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(flt).connect(g).connect(this.ctx.destination);
    src.start(now);
  }
};
document.getElementById("soundToggle").addEventListener("click", () => SoundFX.toggle());

/* =====================================================
   HIGH-DETAIL SAMSUNG ILLUSTRATED CHARACTER & TERRAIN ENGINE
   - Expressive character with individual fingers/hand anatomy,
     visible facial features & hood/beanie details,
     textured multi-layered terrain with grass blades, pebbles,
     soil strata, snow drifts & water reflections.
===================================================== */
const CharacterScene = (() => {
  const canvas = document.getElementById("weatherCanvas");
  const ctx = canvas.getContext("2d");

  let W = 420, H = 390;
  let lastTime = performance.now();

  const sim = {
    mode: "sunny",
    isDay: 1,
    charX: 1.15,
    targetX: 0.77,
    walkPhase: 0,
    isWalking: true,
    snowBlanket: 0,
    lightningFlash: 0,
    bolts: [],
    raindrops: Array.from({ length: 150 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 14 + Math.random() * 16,
      speed: 1.45 + Math.random() * 0.75
    })),
    snowflakes: Array.from({ length: 130 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 1.6 + Math.random() * 3.0,
      speed: 0.16 + Math.random() * 0.18,
      drift: Math.random() * Math.PI * 2
    })),
    leaves: Array.from({ length: 22 }, () => ({
      x: Math.random(),
      y: 0.15 + Math.random() * 0.75,
      rot: Math.random() * Math.PI * 2,
      speed: 0.35 + Math.random() * 0.35,
      phase: Math.random() * Math.PI * 2
    })),
    fogLayers: Array.from({ length: 9 }, (_, i) => ({
      x: (i % 2) * 0.5,
      y: 0.35 + i * 0.075,
      w: 0.75 + (i % 3) * 0.2,
      speed: (i % 2 === 0 ? 1 : -1) * (0.025 + i * 0.004)
    })),
    ripples: []
  };

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width || 420;
    H = rect.height || 390;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function triggerEntrance() {
    sim.charX = 1.14;
    sim.isWalking = true;
    sim.walkPhase = 0;
  }

  function setMode(mode, isDay = 1) {
    const changed = sim.mode !== mode;
    sim.mode = mode;
    sim.isDay = isDay;
    SoundFX.update(mode);

    const body = document.body;
    body.className = "";
    if (mode === "sunny") body.classList.add("theme-clear");
    else if (mode === "cloudy") body.classList.add("theme-cloudy");
    else if (mode === "rain") body.classList.add("theme-rainy");
    else if (mode === "snow") body.classList.add("theme-snowy");
    else if (mode === "thunder") body.classList.add("theme-thunder");
    else if (mode === "windy") body.classList.add("theme-windy");
    else if (mode === "fog") body.classList.add("theme-foggy");
    else if (mode === "smog") body.classList.add("theme-smog");
    if (!isDay && mode === "sunny") body.classList.add("night");

    if (changed) {
      triggerEntrance();
      if (mode === "thunder") spawnLightning();
    }
  }

  function spawnLightning() {
    sim.lightningFlash = 0.45;
    SoundFX.thunder();
    let lx = W * (0.46 + Math.random() * 0.18);
    let ly = H * 0.14;
    const pts = [{ x: lx, y: ly }];
    const branch = [];
    while (ly < H * 0.72) {
      lx += (Math.random() - 0.52) * 34;
      ly += 18 + Math.random() * 20;
      pts.push({ x: lx, y: ly });
      if (pts.length === 4) {
        let bx = lx, by = ly;
        for (let b = 0; b < 4; b++) {
          bx -= 14 + Math.random() * 14;
          by += 14 + Math.random() * 12;
          branch.push({ x: bx, y: by });
        }
      }
    }
    sim.bolts.push({ pts, branch, alpha: 1.0 });
  }

  function drawSkyElements(t) {
    const m = sim.mode;

    if (m === "sunny" || m === "snow") {
      const sunX = W * 0.62;
      const sunY = H * 0.21;
      const glow = ctx.createRadialGradient(sunX, sunY, 6, sunX, sunY, 76);
      glow.addColorStop(0, m === "snow" ? "rgba(255,244,195,0.98)" : "rgba(255,248,200,1)");
      glow.addColorStop(0.35, "rgba(255,222,125,0.46)");
      glow.addColorStop(1, "rgba(255,222,125,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 76, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = m === "snow" ? "#fff1b8" : "#ffe680";
      ctx.beginPath();
      ctx.arc(sunX, sunY, 18 + Math.sin(t * 2) * 1, 0, Math.PI * 2);
      ctx.fill();
    }

    const drawVectorCloud = (cx, cy, scale, color) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(-24, 6, 16, 0, Math.PI * 2);
      ctx.arc(-4, -2, 22, 0, Math.PI * 2);
      ctx.arc(20, 4, 17, 0, Math.PI * 2);
      ctx.roundRect(-34, 4, 66, 18, 9);
      ctx.fill();
      ctx.restore();
    };

    if (m === "sunny" || m === "snow" || m === "windy") {
      const cCol = m === "snow" ? "rgba(255,255,255,0.58)" : "rgba(255,255,255,0.24)";
      drawVectorCloud(W * 0.54 + Math.sin(t * 0.3) * 8, H * 0.31, 0.85, cCol);
      drawVectorCloud(W * 0.86 + Math.cos(t * 0.25) * 10, H * 0.26, 1.05, cCol);
    } else if (m === "rain" || m === "thunder" || m === "cloudy") {
      const darkCloud = m === "thunder" ? "rgba(24, 34, 46, 0.9)" : "rgba(74, 92, 110, 0.74)";
      drawVectorCloud(W * 0.48, H * 0.22, 1.45, darkCloud);
      drawVectorCloud(W * 0.78, H * 0.19, 1.65, darkCloud);
      drawVectorCloud(W * 0.92, H * 0.28, 1.25, darkCloud);
    }

    if (m === "smog") {
      ctx.save();
      ctx.fillStyle = "rgba(84, 74, 58, 0.48)";
      const buildings = [
        [0.12, 95, 36], [0.22, 135, 32], [0.31, 80, 40],
        [0.43, 150, 38], [0.54, 110, 34], [0.64, 140, 42],
        [0.76, 90, 36], [0.86, 125, 38]
      ];
      buildings.forEach(([bx, bh, bw]) => {
        ctx.fillRect(W * bx, H * 0.84 - bh, bw, bh + 30);
      });
      ctx.restore();
    }
  }

  /* =====================================================
     DETAILED TERRAIN & GROUND SURFACE TEXTURE
     - Multi-layered ridges, grass tufts, stones/pebbles,
       soil shading, snow cushions, and water puddles
  ===================================================== */
  function drawLandscapeAndGround(t) {
    const m = sim.mode;
    const snow = sim.snowBlanket;

    ctx.save();

    // Far mountain ridge
    ctx.beginPath();
    ctx.moveTo(0, H * 0.80);
    ctx.lineTo(W * 0.18, H * 0.67);
    ctx.lineTo(W * 0.36, H * 0.76);
    ctx.lineTo(W * 0.56, H * 0.69);
    ctx.lineTo(W, H * 0.74);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();
    ctx.fillStyle = snow > 0.2
      ? "rgba(205, 224, 240, 0.55)"
      : m === "thunder"
        ? "rgba(36, 52, 62, 0.65)"
        : "rgba(116, 142, 148, 0.34)";
    ctx.fill();

    // Mid rolling hill
    ctx.beginPath();
    ctx.moveTo(0, H * 0.82);
    ctx.quadraticCurveTo(W * 0.35, H * 0.73, W * 0.68, H * 0.80);
    ctx.lineTo(W, H * 0.76);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.closePath();

    if (snow > 0.15) {
      ctx.fillStyle = `rgba(226, 238, 248, ${0.48 + snow * 0.5})`;
    } else if (m === "rain" || m === "thunder") {
      ctx.fillStyle = "rgba(56, 75, 86, 0.68)";
    } else if (m === "smog") {
      ctx.fillStyle = "rgba(105, 93, 74, 0.62)";
    } else {
      ctx.fillStyle = "rgba(148, 168, 156, 0.45)";
    }
    ctx.fill();

    // Foreground terrain mound
    ctx.beginPath();
    ctx.moveTo(W * 0.34, H * 0.86);
    ctx.quadraticCurveTo(W * 0.68, H * 0.75, W, H * 0.78);
    ctx.lineTo(W, H);
    ctx.lineTo(W * 0.30, H);
    ctx.closePath();

    if (snow > 0.15) {
      const sGrad = ctx.createLinearGradient(0, H * 0.75, 0, H);
      sGrad.addColorStop(0, "#f7fbff");
      sGrad.addColorStop(0.55, "#dcebf7");
      sGrad.addColorStop(1, "#b8d0e6");
      ctx.fillStyle = sGrad;
    } else if (m === "rain") {
      const rGrad = ctx.createLinearGradient(0, H * 0.75, 0, H);
      rGrad.addColorStop(0, "#677d8c");
      rGrad.addColorStop(1, "#435562");
      ctx.fillStyle = rGrad;
    } else if (m === "thunder") {
      const tGrad = ctx.createLinearGradient(0, H * 0.75, 0, H);
      tGrad.addColorStop(0, "#4e625c");
      tGrad.addColorStop(1, "#2f3d39");
      ctx.fillStyle = tGrad;
    } else if (m === "windy") {
      const wGrad = ctx.createLinearGradient(0, H * 0.75, 0, H);
      wGrad.addColorStop(0, "#879870");
      wGrad.addColorStop(1, "#5c6b4a");
      ctx.fillStyle = wGrad;
    } else if (m === "smog") {
      const smGrad = ctx.createLinearGradient(0, H * 0.75, 0, H);
      smGrad.addColorStop(0, "#97876d");
      smGrad.addColorStop(1, "#695c48");
      ctx.fillStyle = smGrad;
    } else {
      const gGrad = ctx.createLinearGradient(0, H * 0.75, 0, H);
      gGrad.addColorStop(0, "#d2bc90");
      gGrad.addColorStop(0.55, "#a99e7d");
      gGrad.addColorStop(1, "#798c85");
      ctx.fillStyle = gGrad;
    }
    ctx.fill();

    // Detailed grass blades & terrain pebbles (when not heavily snowed)
    if (snow < 0.55) {
      const grassColor = m === "rain" || m === "thunder"
        ? "rgba(82, 112, 96, 0.72)"
        : m === "windy"
          ? "rgba(92, 128, 62, 0.75)"
          : "rgba(116, 134, 88, 0.65)";
      const sway = m === "windy" || m === "thunder" ? Math.sin(t * 7) * 4.5 : Math.sin(t * 2.2) * 1.2;

      ctx.strokeStyle = grassColor;
      ctx.lineWidth = 1.4;
      ctx.lineCap = "round";

      const tufts = [
        [0.44, 0.84], [0.49, 0.82], [0.56, 0.80], [0.62, 0.79],
        [0.69, 0.78], [0.84, 0.79], [0.91, 0.78], [0.96, 0.79]
      ];
      tufts.forEach(([gx, gy], idx) => {
        const bx = W * gx;
        const by = H * gy;
        for (let b = -1; b <= 1; b++) {
          ctx.beginPath();
          ctx.moveTo(bx + b * 3, by);
          ctx.quadraticCurveTo(bx + b * 4 + sway * 0.5, by - 5, bx + b * 5 + sway + (idx % 2 ? 1 : -1), by - 9);
          ctx.stroke();
        }
      });

      // Small terrain stones/pebbles with highlight & shadow
      const stones = [
        [0.52, 0.835, 3.2], [0.60, 0.815, 2.4], [0.86, 0.81, 3.6], [0.93, 0.825, 2.6]
      ];
      stones.forEach(([sx, sy, sr]) => {
        const px = W * sx;
        const py = H * sy;
        ctx.fillStyle = "rgba(55, 50, 42, 0.45)";
        ctx.beginPath();
        ctx.ellipse(px, py + 1, sr * 1.2, sr * 0.65, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "rgba(225, 218, 204, 0.58)";
        ctx.beginPath();
        ctx.ellipse(px, py, sr, sr * 0.6, 0, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    if (snow > 0.25 || m === "snow") {
      const drawSnowPine = (px, py, sc) => {
        ctx.save();
        ctx.translate(px, py);
        ctx.scale(sc, sc);
        ctx.fillStyle = "#35524d";
        ctx.beginPath();
        ctx.moveTo(0, -34); ctx.lineTo(-14, -12); ctx.lineTo(14, -12);
        ctx.moveTo(0, -22); ctx.lineTo(-17, 0); ctx.lineTo(17, 0);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(0, -34); ctx.lineTo(-8, -21); ctx.lineTo(8, -21);
        ctx.fill();
        ctx.restore();
      };
      drawSnowPine(W * 0.50, H * 0.79, 0.75);
      drawSnowPine(W * 0.91, H * 0.76, 1.05);
    }

    if (m === "rain") {
      const pGrad1 = ctx.createLinearGradient(W * 0.72, H * 0.82, W * 0.80, H * 0.85);
      pGrad1.addColorStop(0, "rgba(135, 180, 212, 0.35)");
      pGrad1.addColorStop(0.5, "rgba(195, 226, 245, 0.58)");
      pGrad1.addColorStop(1, "rgba(115, 160, 195, 0.32)");
      ctx.fillStyle = pGrad1;
      ctx.beginPath();
      ctx.ellipse(W * 0.76, H * 0.835, 38, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(165, 202, 226, 0.42)";
      ctx.beginPath();
      ctx.ellipse(W * 0.64, H * 0.85, 22, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  /* =====================================================
     HIGH-DETAIL CHARACTER WITH FINGERS, FACE & OUTFIT DETAILS
  ===================================================== */
  function drawDetailedHand(x, y, angle, fingerCount = 4, spread = 0.22) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = "#e5ab84";
    ctx.strokeStyle = "rgba(92, 58, 38, 0.35)";
    ctx.lineWidth = 0.8;

    // Palm
    ctx.beginPath();
    ctx.roundRect(-3.2, -3.5, 6.4, 7, 2.5);
    ctx.fill();
    ctx.stroke();

    // Individual fingers
    for (let i = 0; i < fingerCount; i++) {
      const ratio = fingerCount === 1 ? 0 : (i / (fingerCount - 1)) - 0.5;
      const fAngle = ratio * spread * fingerCount;
      const fLen = i === 0 || i === fingerCount - 1 ? 4.2 : 5.0;
      ctx.save();
      ctx.rotate(fAngle);
      ctx.beginPath();
      ctx.roundRect(-1.1, 2.2, 2.2, fLen, 1);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Thumb
    ctx.beginPath();
    ctx.roundRect(-4.8, -1.5, 2.4, 4.2, 1.1);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function drawCharacter(t) {
    const m = sim.mode;
    const cx = W * sim.charX;
    const cy = H * 0.83;
    const bob = sim.isWalking ? Math.abs(Math.sin(sim.walkPhase)) * 3.5 : Math.sin(t * 2.2) * 1.1;
    const stride = sim.isWalking ? Math.sin(sim.walkPhase) * 9 : 0;
    const windLean = (m === "windy" || m === "thunder") ? -0.07 : 0;

    ctx.save();
    ctx.translate(cx, cy - bob);
    ctx.rotate(windLean);

    // Ground contact shadow
    ctx.fillStyle = "rgba(0, 0, 0, 0.24)";
    ctx.beginPath();
    ctx.ellipse(0, bob, 21, 4.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Backpack with straps & pocket detail
    ctx.fillStyle = (m === "rain") ? "#2563eb" : "#334155";
    ctx.beginPath();
    ctx.roundRect(6, -86, 14, 34, 7);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.14)";
    ctx.beginPath();
    ctx.roundRect(8, -72, 9, 13, 3.5);
    ctx.fill();

    // Legs & footwear
    ctx.fillStyle = "#1e293b";
    ctx.save();
    ctx.translate(4, -44);
    ctx.rotate((-stride * 0.04));
    ctx.fillRect(-4.5, 0, 9, 40);
    ctx.fillStyle = (m === "snow" || m === "rain") ? "#1f2937" : "#f8fafc";
    ctx.beginPath();
    ctx.roundRect(-8, 37, 14, 6, 3);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(-5, -44);
    ctx.rotate((stride * 0.04));
    ctx.fillStyle = "#243247";
    ctx.fillRect(-4.5, 0, 9, 40);
    ctx.fillStyle = (m === "snow" || m === "rain") ? "#111827" : "#ffffff";
    ctx.beginPath();
    ctx.roundRect(-9, 37, 14, 6, 3);
    ctx.fill();
    ctx.restore();

    // Outfit palette
    let coatColor = "#9e8669";
    let innerColor = "#ffffff";
    if (m === "rain") {
      coatColor = "#eab308";
      innerColor = "#ca8a04";
    } else if (m === "snow") {
      coatColor = "#3b4d63";
      innerColor = "#475569";
    } else if (m === "thunder") {
      coatColor = "#274754";
      innerColor = "#1e3842";
    } else if (m === "windy") {
      coatColor = "#3b6998";
      innerColor = "#e2e8f0";
    }

    ctx.fillStyle = innerColor;
    ctx.fillRect(-9, -86, 16, 42);

    ctx.fillStyle = coatColor;
    ctx.beginPath();
    ctx.moveTo(-11, -88);
    ctx.lineTo(11, -88);
    ctx.lineTo(14, (m === "thunder" || m === "rain") ? -32 : -42);
    ctx.lineTo(-13, (m === "thunder" || m === "rain") ? -32 : -42);
    ctx.closePath();
    ctx.fill();

    // Coat placket, buttons & pocket seam
    ctx.strokeStyle = "rgba(15, 23, 42, 0.28)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-2, -86);
    ctx.lineTo(-2, -40);
    ctx.stroke();

    if (m === "snow" || m === "windy") {
      ctx.fillStyle = m === "snow" ? "#7c8c78" : "#1e3a8a";
      ctx.beginPath();
      ctx.roundRect(-10, -90, 20, 7, 3.5);
      ctx.fill();

      const flutter = m === "windy" ? Math.sin(t * 14) * 5 : Math.sin(t * 3) * 1.5;
      ctx.beginPath();
      ctx.moveTo(6, -86);
      ctx.quadraticCurveTo(18, -82 + flutter, m === "windy" ? 28 : 11, m === "windy" ? -78 - flutter : -66);
      ctx.lineTo(m === "windy" ? 26 : 5, m === "windy" ? -72 - flutter : -66);
      ctx.closePath();
      ctx.fill();
    }

    // Neck & Head
    ctx.fillStyle = "#e5ab84";
    ctx.fillRect(-4, -95, 7, 8);
    ctx.beginPath();
    ctx.arc(-1, -103, 9.8, 0, Math.PI * 2);
    ctx.fill();

    // Detailed Facial Features: eyebrow, eye, nose & gentle mouth/expression
    ctx.strokeStyle = "#2b1d18";
    ctx.lineWidth = 1.4;
    ctx.lineCap = "round";
    // Eyebrow (furrowed slightly in thunder/windy)
    ctx.beginPath();
    if (m === "thunder" || m === "windy") {
      ctx.moveTo(-8.5, -107.5);
      ctx.lineTo(-4.2, -106.2);
    } else {
      ctx.moveTo(-8.5, -106.8);
      ctx.lineTo(-4.2, -107.2);
    }
    ctx.stroke();

    // Eye & catchlight
    ctx.fillStyle = "#1e1b18";
    ctx.beginPath();
    ctx.arc(-6.3, -104, 1.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(-6.8, -104.5, 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Nose profile
    ctx.strokeStyle = "rgba(115, 68, 44, 0.65)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-9.5, -104.5);
    ctx.lineTo(-11.4, -101.2);
    ctx.lineTo(-9.2, -100.6);
    ctx.stroke();

    // Mouth (hidden when wearing smog mask)
    if (m !== "smog") {
      ctx.strokeStyle = "#7a4432";
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      if (m === "thunder" || m === "snow") {
        ctx.moveTo(-8.5, -97.6);
        ctx.lineTo(-5.8, -97.6);
      } else {
        ctx.arc(-7.2, -98.4, 2.2, 0.15 * Math.PI, 0.85 * Math.PI);
      }
      ctx.stroke();
    }

    // Hood, Winter Beanie, or Styled Hair
    if (m === "rain" || m === "thunder") {
      ctx.fillStyle = coatColor;
      ctx.beginPath();
      ctx.arc(0, -103, 11.8, -Math.PI * 0.15, Math.PI * 1.15, true);
      ctx.lineTo(8, -92);
      ctx.closePath();
      ctx.fill();
      // Hood inner lining & trim
      ctx.strokeStyle = "rgba(255,255,255,0.22)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-2, -103, 10.2, 0.72 * Math.PI, 1.48 * Math.PI);
      ctx.stroke();
    } else if (m === "snow") {
      ctx.fillStyle = "#6b7c6e";
      ctx.beginPath();
      ctx.arc(-1, -105, 10.4, Math.PI, 0);
      ctx.fill();
      // Ribbed beanie cuff
      ctx.fillStyle = "#566659";
      ctx.beginPath();
      ctx.roundRect(-11.2, -108.5, 20.4, 4.2, 2);
      ctx.fill();
      ctx.fillStyle = "#8a9c8d";
      ctx.beginPath();
      ctx.arc(-1, -116.5, 3.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = "#261c1a";
      ctx.beginPath();
      ctx.arc(-1, -105, 10.2, Math.PI * 0.9, Math.PI * 2.1);
      ctx.fill();
      // Hair strand detail
      ctx.strokeStyle = "rgba(255,255,255,0.16)";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(-2, -106, 7.5, Math.PI * 1.05, Math.PI * 1.75);
      ctx.stroke();
    }

    if (m === "sunny") {
      ctx.strokeStyle = "#e2e8f0";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(-1, -104, 10.6, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(2, -103, 3.8, 0, Math.PI * 2);
      ctx.fill();
    }

    if (m === "smog") {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.roundRect(-11.2, -102.5, 12.2, 8.2, 3.2);
      ctx.fill();
      ctx.stroke();
      // Pleat lines on mask
      ctx.beginPath();
      ctx.moveTo(-10, -99.8); ctx.lineTo(-0.5, -99.8);
      ctx.moveTo(-10, -97.2); ctx.lineTo(-0.5, -97.2);
      ctx.moveTo(1.0, -100.5); ctx.lineTo(6.2, -102.8);
      ctx.stroke();
    }

    // Left Arm (Holding Smartphone with individual fingers)
    ctx.strokeStyle = coatColor;
    ctx.lineWidth = 6.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-6, -82);
    ctx.lineTo(-14, -70);
    ctx.lineTo(-22, -82);
    ctx.stroke();

    // Smartphone
    ctx.save();
    ctx.translate(-24, -88);
    ctx.rotate(-0.28);
    ctx.fillStyle = "#1e293b";
    ctx.beginPath();
    ctx.roundRect(-2.6, -6.2, 5.2, 11.4, 1.5);
    ctx.fill();
    ctx.fillStyle = "rgba(186, 230, 253, 0.72)";
    ctx.fillRect(-1.5, -4.6, 3, 8.2);
    ctx.restore();

    drawDetailedHand(-21.5, -83.5, 0.55, 4, 0.16);

    // Right Arm + Umbrella in Rain Mode OR detailed free hand
    if (m === "rain") {
      ctx.strokeStyle = coatColor;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(4, -82);
      ctx.lineTo(2, -68);
      ctx.lineTo(-7, -75);
      ctx.stroke();

      drawDetailedHand(-7.2, -75.5, -0.35, 4, 0.15);

      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(-6, -71, 3.2, 0, Math.PI);
      ctx.stroke();

      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-4, -74);
      ctx.lineTo(-4, -134);
      ctx.stroke();

      ctx.fillStyle = "#263545";
      ctx.beginPath();
      ctx.arc(-4, -120, 34, Math.PI, 0);
      ctx.quadraticCurveTo(13, -125, -4, -120);
      ctx.quadraticCurveTo(-21, -125, -38, -120);
      ctx.fill();
    } else {
      ctx.strokeStyle = coatColor;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(4, -82);
      if (m === "thunder") {
        ctx.lineTo(8, -94);
        ctx.lineTo(2, -104);
        ctx.stroke();
        drawDetailedHand(1.5, -105.5, 0.25, 4, 0.16);
      } else {
        ctx.lineTo(7, -64);
        ctx.lineTo(4, -52);
        ctx.stroke();
        drawDetailedHand(4, -50.5, 0.05, 4, 0.15);
      }
    }

    ctx.restore();
  }

  function updateAndDrawWeatherEffects(dt, t) {
    const m = sim.mode;

    if (m === "rain" || m === "thunder") {
      const slant = m === "thunder" ? -24 : -10;
      ctx.strokeStyle = "rgba(210, 232, 250, 0.54)";
      ctx.lineWidth = 1.3;

      sim.raindrops.forEach(d => {
        d.y += d.speed * dt * (m === "thunder" ? 1.45 : 1.15);
        d.x += (slant / W) * dt * 12;
        if (d.x < 0) d.x += 1;
        if (d.y > 0.85) {
          if (Math.random() < 0.25 && sim.ripples.length < 24) {
            sim.ripples.push({ x: d.x * W, y: H * (0.81 + Math.random() * 0.06), r: 1, alpha: 0.7 });
          }
          d.y = -0.05;
          d.x = Math.random();
        }
        const rx = d.x * W;
        const ry = d.y * H;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + slant * 0.45, ry + d.len);
        ctx.stroke();
      });

      for (let i = sim.ripples.length - 1; i >= 0; i--) {
        const rp = sim.ripples[i];
        rp.r += dt * 18;
        rp.alpha -= dt * 1.4;
        if (rp.alpha <= 0) { sim.ripples.splice(i, 1); continue; }
        ctx.strokeStyle = `rgba(220, 240, 255, ${rp.alpha})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    if (m === "snow") {
      sim.snowBlanket = Math.min(1, sim.snowBlanket + dt * 0.25);
      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      sim.snowflakes.forEach(s => {
        s.drift += dt * 2.2;
        s.y += s.speed * dt;
        s.x += Math.sin(s.drift) * 0.025 * dt;
        if (s.y > 0.88) { s.y = -0.02; s.x = Math.random(); }
        ctx.beginPath();
        ctx.arc(s.x * W, s.y * H, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
    } else {
      sim.snowBlanket = Math.max(0, sim.snowBlanket - dt * 0.35);
    }

    if (m === "thunder") {
      if (Math.random() < dt * 0.42) spawnLightning();
      if (sim.lightningFlash > 0) {
        sim.lightningFlash -= dt * 1.5;
        ctx.fillStyle = `rgba(235, 245, 255, ${Math.max(0, sim.lightningFlash)})`;
        ctx.fillRect(0, 0, W, H);
      }
      for (let i = sim.bolts.length - 1; i >= 0; i--) {
        const b = sim.bolts[i];
        b.alpha -= dt * 2.8;
        if (b.alpha <= 0) { sim.bolts.splice(i, 1); continue; }
        ctx.save();
        ctx.strokeStyle = `rgba(255, 248, 214, ${b.alpha})`;
        ctx.shadowColor = "#fde047";
        ctx.shadowBlur = 18;
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        b.pts.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
        ctx.stroke();

        if (b.branch.length) {
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          b.branch.forEach((p, idx) => idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y));
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    if (m === "windy") {
      ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
      ctx.lineWidth = 1.4;
      for (let w = 0; w < 5; w++) {
        const wy = H * (0.24 + w * 0.12);
        const wx = ((t * 190 + w * 130) % (W + 160)) - 80;
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.quadraticCurveTo(wx + 35, wy - 8, wx + 75, wy);
        ctx.stroke();
      }

      sim.leaves.forEach(lf => {
        lf.x -= lf.speed * dt;
        lf.rot += dt * 4.5;
        if (lf.x < -0.05) { lf.x = 1.05; lf.y = 0.2 + Math.random() * 0.65; }
        const lx = lf.x * W;
        const ly = lf.y * H + Math.sin(t * 4 + lf.phase) * 10;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(lf.rot);
        ctx.fillStyle = "#65a30d";
        ctx.beginPath();
        ctx.ellipse(0, 0, 5, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }

    if (m === "fog") {
      sim.fogLayers.forEach(fl => {
        fl.x += fl.speed * dt;
        if (fl.x > 1.1) fl.x = -0.5;
        if (fl.x < -0.5) fl.x = 1.1;
        const fx = fl.x * W;
        const fy = fl.y * H;
        const grad = ctx.createRadialGradient(fx, fy, 10, fx, fy, W * fl.w * 0.5);
        grad.addColorStop(0, "rgba(235, 240, 245, 0.52)");
        grad.addColorStop(1, "rgba(235, 240, 245, 0)");
        ctx.fillStyle = grad;
        ctx.fillRect(0, fy - 45, W, 90);
      });
    }

    if (m === "smog") {
      const smogGrad = ctx.createLinearGradient(0, 0, 0, H);
      smogGrad.addColorStop(0, "rgba(168, 146, 108, 0.28)");
      smogGrad.addColorStop(1, "rgba(130, 112, 82, 0.42)");
      ctx.fillStyle = smogGrad;
      ctx.fillRect(0, 0, W, H);
    }
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    const t = now / 1000;

    if (sim.isWalking) {
      sim.walkPhase += dt * 11;
      sim.charX -= dt * 0.26;
      if (sim.charX <= sim.targetX) {
        sim.charX = sim.targetX;
        sim.isWalking = false;
      }
    }

    ctx.clearRect(0, 0, W, H);
    drawSkyElements(t);
    drawLandscapeAndGround(t);
    drawCharacter(t);
    updateAndDrawWeatherEffects(dt, t);

    requestAnimationFrame(loop);
  }

  window.addEventListener("resize", resize);
  resize();
  requestAnimationFrame(loop);

  return { setMode, triggerEntrance };
})();

/* =====================================================
   MOUNTAIN CLIMBING MINI STAGE
===================================================== */
const MountainMini = (() => {
  const canvas = document.getElementById("mountainCanvas");
  const ctx = canvas.getContext("2d");
  let W = 460, H = 155, prog = 0.25, last = performance.now();

  function resize() {
    const rect = canvas.parentElement.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width || 460; H = rect.height || 155;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    prog += dt * 0.03;
    if (prog > 0.85) prog = 0.15;

    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#1e3a5f"); g.addColorStop(1, "#4a6fa5");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.moveTo(0, H); ctx.lineTo(0, H * 0.85); ctx.lineTo(W, H * 0.28); ctx.lineTo(W, H);
    ctx.fill();

    ctx.strokeStyle = "#f8fafc"; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(W * 0.2, H * 0.74); ctx.lineTo(W, H * 0.28); ctx.stroke();

    const cx = W * prog;
    const cy = H * (0.85 - prog * 0.57);
    ctx.fillStyle = "#f59e0b";
    ctx.beginPath(); ctx.arc(cx, cy - 14, 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#2563eb";
    ctx.fillRect(cx - 2.5, cy - 11, 5, 7);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(cx, cy - 4); ctx.lineTo(cx - 3, cy); ctx.moveTo(cx, cy - 4); ctx.lineTo(cx + 3, cy); ctx.stroke();

    requestAnimationFrame(draw);
  }
  window.addEventListener("resize", resize);
  resize();
  requestAnimationFrame(draw);
})();

/* =====================================================
   LIVE WEATHER & AIR QUALITY API + UI RENDERING
===================================================== */
function renderHourlyCurve(hourly) {
  const colsEl = document.getElementById("hourlyCols");
  const svgEl = document.getElementById("hourlyCurveSvg");
  colsEl.innerHTML = "";
  svgEl.innerHTML = "";

  const nowHour = new Date().getHours();
  let start = hourly.time.findIndex(t => new Date(t).getHours() >= nowHour);
  if (start < 0) start = 0;

  const temps = [];
  for (let i = start; i < Math.min(start + 8, hourly.time.length); i++) {
    const tVal = Math.round(hourly.temperature_2m[i]);
    temps.push(tVal);
    const wInfo = weatherDict[hourly.weather_code[i]] || weatherDict[0];
    const timeLabel = i === start ? "Now" : new Date(hourly.time[i]).toLocaleTimeString([], { hour: "numeric", hour12: true });

    const col = document.createElement("div");
    col.innerHTML = `
      <div class="h-time">${timeLabel}</div>
      <div class="h-temp">${tVal}°</div>
      <div class="h-curve-space"></div>
      <div class="h-icon">${wInfo.icon}</div>
    `;
    colsEl.appendChild(col);
  }

  if (temps.length < 2) return;
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const span = Math.max(1, maxT - minT);

  const pts = temps.map((tp, idx) => {
    const x = (idx + 0.5) * (520 / temps.length);
    const y = 28 - ((tp - minT) / span) * 20;
    return { x, y };
  });

  const pathD = pts.map((p, i) => (i === 0 ? `M ${p.x} ${p.y}` : `L ${p.x} ${p.y}`)).join(" ");
  svgEl.innerHTML = `
    <path d="${pathD}" fill="none" stroke="rgba(255,255,255,0.65)" stroke-width="2.2" />
    ${pts.map((p, i) => `<circle cx="${p.x}" cy="${p.y}" r="${i === 0 ? 4.5 : 3}" fill="#ffffff" />`).join("")}
  `;
}

function renderDailyBars(daily) {
  const listEl = document.getElementById("dailyList");
  listEl.innerHTML = "";

  const daysCount = Math.min(5, daily.time.length);
  const allMin = Math.min(...daily.temperature_2m_min.slice(0, daysCount));
  const allMax = Math.max(...daily.temperature_2m_max.slice(0, daysCount));
  const totalSpan = Math.max(1, allMax - allMin);

  for (let i = 0; i < daysCount; i++) {
    const dName = i === 0 ? "Today" : i === 1 ? "Tomorrow" : new Date(daily.time[i]).toLocaleDateString("en-US", { weekday: "short" });
    const hi = Math.round(daily.temperature_2m_max[i]);
    const lo = Math.round(daily.temperature_2m_min[i]);
    const wInfo = weatherDict[daily.weather_code[i]] || weatherDict[0];

    const leftPct = ((lo - allMin) / totalSpan) * 100;
    const widthPct = Math.max(14, ((hi - lo) / totalSpan) * 100);

    const row = document.createElement("div");
    row.className = "daily-row";
    row.innerHTML = `
      <div class="d-day">${dName}</div>
      <div class="d-temps">${hi}° / ${lo}°</div>
      <div class="d-icon">${wInfo.icon}</div>
      <div class="temp-bar-track">
        <div class="temp-bar-fill" style="left:${leftPct}%;width:${widthPct}%;"></div>
      </div>
    `;
    listEl.appendChild(row);
  }
}

function applyEffectiveMode(code, isDay, windSpeed, aqi) {
  if (state.simMode !== "live") {
    CharacterScene.setMode(state.simMode, isDay);
    return;
  }
  const wInfo = weatherDict[code] || weatherDict[0];
  let mode = wInfo.mode;

  if (aqi !== null && aqi > 140 && (mode === "sunny" || mode === "cloudy")) {
    mode = "smog";
  } else if (windSpeed >= 34 && (mode === "sunny" || mode === "cloudy")) {
    mode = "windy";
  }
  CharacterScene.setMode(mode, isDay);
}

function updateUI(data) {
  state.weather = data;
  const cur = data.current;
  const daily = data.daily;
  const code = cur.weather_code;
  const wInfo = weatherDict[code] || weatherDict[0];

  document.getElementById("locationName").textContent = state.city;
  document.getElementById("temperature").textContent = Math.round(cur.temperature_2m);
  document.getElementById("conditionEn").textContent = wInfo.en;
  document.getElementById("weatherSummaryText").textContent = wInfo.summary;

  document.getElementById("hiLoText").textContent = `↑ ${Math.round(daily.temperature_2m_max[0])}° / ↓ ${Math.round(daily.temperature_2m_min[0])}°`;
  document.getElementById("feelsLikeText").textContent = `Feels like ${Math.round(cur.apparent_temperature)}°`;

  const nowStr = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  document.getElementById("updatedText").textContent = `Updated today, ${nowStr}`;

  const windSpd = Math.round(cur.wind_speed_10m);
  const windDir = getWindDirText(cur.wind_direction_10m);
  document.getElementById("windValText").textContent = `${windSpd} km/h ${windDir}`;
  document.getElementById("humidityValText").textContent = `${cur.relative_humidity_2m}%`;

  const uv = Math.round(daily.uv_index_max[0] || 0);
  const uvCat = uv <= 2 ? "Low" : uv <= 5 ? "Moderate" : uv <= 7 ? "High" : "Very High";
  document.getElementById("uvLabelText").textContent = `UV Index: ${uv}`;
  document.getElementById("uvValText").textContent = uvCat;

  renderHourlyCurve(data.hourly);
  renderDailyBars(daily);
  applyEffectiveMode(code, cur.is_day, windSpd, state.aqi);
  updateActivities(cur.temperature_2m, windSpd, data.hourly.precipitation_probability[0] || 0, code);
}

function updateActivities(temp, wind, rainProb, code) {
  const bad = code >= 95 || wind >= 45 || rainProb >= 65 || (state.aqi && state.aqi > 150);
  const caution = wind >= 28 || rainProb >= 30 || temp <= 0 || temp >= 34 || (state.aqi && state.aqi > 100);

  const setSt = (id, level) => {
    const el = document.getElementById(id);
    el.className = "act-st " + (level === "Unsafe" ? "st-bad" : level === "Caution" ? "st-caution" : "st-good");
    el.textContent = level;
  };

  const level = bad ? "Unsafe" : caution ? "Caution" : "Suitable";
  setSt("walkStatus", level);
  setSt("cycleStatus", (code >= 71 && code <= 86) ? "Unsafe" : level);
  setSt("hikeStatus", wind >= 32 ? "Caution" : level);

  document.getElementById("outdoorOverallBadge").textContent = level;
  document.getElementById("outdoorOverallBadge").style.color = level === "Unsafe" ? "#fca5a5" : level === "Caution" ? "#fde047" : "#86efac";
  document.getElementById("outdoorSummary").textContent =
    level === "Unsafe" ? "Outdoor activities are not recommended due to severe weather or air quality."
    : level === "Caution" ? "Take extra care outdoors due to wind, temperature, or air quality."
    : "Weather conditions are generally favorable for walking, cycling, and hiking.";
}

async function fetchWeather() {
  try {
    const url = new URL("https://api.open-meteo.com/v1/forecast");
    url.search = new URLSearchParams({
      latitude: state.latitude,
      longitude: state.longitude,
      current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m",
      hourly: "temperature_2m,precipitation_probability,weather_code",
      daily: "weather_code,temperature_2m_max,temperature_2m_min,uv_index_max",
      timezone: "auto",
      forecast_days: "7"
    }).toString();

    const res = await fetch(url);
    const data = await res.json();
    updateUI(data);
    fetchAirQuality();
  } catch (e) {
    console.error("Weather fetch error:", e);
  } finally {
    document.getElementById("loadingScreen").classList.add("hidden");
  }
}

async function fetchAirQuality() {
  try {
    const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
    url.search = new URLSearchParams({
      latitude: state.latitude,
      longitude: state.longitude,
      current: "us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide",
      timezone: "auto"
    }).toString();

    const res = await fetch(url);
    const data = await res.json();
    const c = data.current || {};
    const aqi = Math.round(c.us_aqi ?? 50);
    state.aqi = aqi;

    const cat = aqi <= 50 ? "Good" : aqi <= 100 ? "Moderate" : aqi <= 150 ? "Unhealthy (SG)" : "Unhealthy";
    document.getElementById("aqiLabelText").textContent = `Air quality: ${aqi}`;
    document.getElementById("aqiValText").textContent = `${cat} • PM2.5`;
    document.getElementById("aqiBadge").textContent = `${cat} (${aqi})`;
    document.getElementById("aqiDot").style.left = `${Math.min(100, aqi / 3)}%`;

    document.getElementById("pm25Val").textContent = c.pm2_5 != null ? c.pm2_5.toFixed(1) : "--";
    document.getElementById("pm10Val").textContent = c.pm10 != null ? c.pm10.toFixed(1) : "--";
    document.getElementById("o3Val").textContent = c.ozone != null ? c.ozone.toFixed(1) : "--";
    document.getElementById("no2Val").textContent = c.nitrogen_dioxide != null ? c.nitrogen_dioxide.toFixed(1) : "--";

    if (state.weather) {
      applyEffectiveMode(state.weather.current.weather_code, state.weather.current.is_day, state.weather.current.wind_speed_10m, aqi);
    }
  } catch (e) {
    console.warn("AQI unavailable", e);
  }
}

/* =====================================================
   MOUNTAIN SEARCH & FORECAST
===================================================== */
async function loadMountain(query = "Tochal") {
  try {
    const geoRes = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=en&format=json`);
    const geo = await geoRes.json();
    if (!geo.results || !geo.results.length) return;
    const p = geo.results[0];

    const wRes = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${p.latitude}&longitude=${p.longitude}&current=temperature_2m,wind_speed_10m,wind_gusts_10m,snowfall,surface_pressure,weather_code`);
    const w = await wRes.json();
    const c = w.current;

    document.getElementById("mPeakName").textContent = p.name;
    document.getElementById("mPeakTemp").textContent = `${Math.round(c.temperature_2m)}°C`;
    document.getElementById("mPeakElev").textContent = `${Math.round(w.elevation || 3000)} m`;
    document.getElementById("mWind").textContent = `${Math.round(c.wind_speed_10m)} km/h`;
    document.getElementById("mGust").textContent = `${Math.round(c.wind_gusts_10m)} km/h`;
    document.getElementById("mSnow").textContent = `${c.snowfall || 0} cm`;
    document.getElementById("mPress").textContent = `${Math.round(c.surface_pressure)} hPa`;

    const risk = (c.weather_code >= 95 || c.wind_speed_10m >= 50) ? "EXTREME RISK" : (c.wind_speed_10m >= 30 || c.temperature_2m <= -8) ? "MODERATE RISK" : "LOW RISK";
    const tag = document.getElementById("mountainRiskTag");
    tag.textContent = risk;
    tag.style.color = risk === "EXTREME RISK" ? "#fca5a5" : risk === "MODERATE RISK" ? "#fde047" : "#86efac";
  } catch (e) {
    console.warn("Mountain fetch failed", e);
  }
}

/* =====================================================
   INTERACTIONS & SEARCH MODAL
===================================================== */
document.getElementById("replayEntranceBtn").addEventListener("click", () => CharacterScene.triggerEntrance());
document.getElementById("refreshBtn").addEventListener("click", fetchWeather);
document.getElementById("refreshTextBtn").addEventListener("click", fetchWeather);

document.getElementById("navMenuBtn").addEventListener("click", () => {
  document.getElementById("outdoorSection").scrollIntoView({ behavior: "smooth" });
});

document.querySelectorAll("#simBar .sim-chip").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("#simBar .sim-chip").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    const mode = btn.dataset.sim;
    state.simMode = mode;

    if (mode === "live" && state.weather) {
      updateUI(state.weather);
    } else {
      const presets = {
        sunny:   { temp: 24, en: "Sunny", hi: 26, lo: 12, feels: 24, sum: "Generally sunny with a gentle breeze. UV index is moderate." },
        rain:    { temp: 14, en: "Rainy", hi: 16, lo: 10, feels: 12, sum: "Rain showers expected through the afternoon. Rain intensity is moderate." },
        snow:    { temp: -2, en: "Snow", hi: 1, lo: -5, feels: -6, sum: "Light snow with a freezing breeze. Ice forming on surfaces." },
        thunder: { temp: 16, en: "Thunderstorm", hi: 18, lo: 12, feels: 15, sum: "Severe thunderstorm with heavy rain and strong gusty winds. Lightning warning active." },
        windy:   { temp: 17, en: "Windy", hi: 19, lo: 11, feels: 14, sum: "Strong wind gusts blowing leaves across the area." },
        fog:     { temp: 8,  en: "Foggy", hi: 11, lo: 5, feels: 7, sum: "Layered volumetric fog drifting across the area with reduced visibility." },
        smog:    { temp: 15, en: "Unhealthy Smog", hi: 18, lo: 11, feels: 15, sum: "Air quality warning active (AQI 184). Wearing a mask is recommended outdoors." }
      };
      const p = presets[mode];
      if (p) {
        document.getElementById("temperature").textContent = p.temp;
        document.getElementById("conditionEn").textContent = p.en;
        document.getElementById("hiLoText").textContent = `↑ ${p.hi}° / ↓ ${p.lo}°`;
        document.getElementById("feelsLikeText").textContent = `Feels like ${p.feels}°`;
        document.getElementById("weatherSummaryText").textContent = p.sum;
        CharacterScene.setMode(mode, 1);
      }
    }
  });
});

const searchModal = document.getElementById("searchModal");
const citySearchInput = document.getElementById("citySearchInput");
const citySearchResults = document.getElementById("citySearchResults");

document.getElementById("openSearchBtn").addEventListener("click", () => {
  searchModal.classList.add("open");
  citySearchInput.focus();
});
document.getElementById("closeSearchBtn").addEventListener("click", () => {
  searchModal.classList.remove("open");
});

document.getElementById("geoLocBtn").addEventListener("click", () => {
  if (!navigator.geolocation) return;
  navigator.geolocation.getCurrentPosition(pos => {
    state.latitude = pos.coords.latitude;
    state.longitude = pos.coords.longitude;
    state.city = "My Location";
    state.simMode = "live";
    searchModal.classList.remove("open");
    fetchWeather();
  });
});

let searchDebounce;
citySearchInput.addEventListener("input", e => {
  clearTimeout(searchDebounce);
  const q = e.target.value.trim();
  if (q.length < 2) { citySearchResults.innerHTML = ""; return; }
  searchDebounce = setTimeout(async () => {
    const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`);
    const data = await res.json();
    citySearchResults.innerHTML = "";
    (data.results || []).forEach(pl => {
      const item = document.createElement("div");
      item.className = "search-item";
      item.textContent = [pl.name, pl.admin1, pl.country].filter(Boolean).join(", ");
      item.addEventListener("click", () => {
        state.latitude = pl.latitude;
        state.longitude = pl.longitude;
        state.city = pl.name;
        state.simMode = "live";
        searchModal.classList.remove("open");
        citySearchInput.value = "";
        fetchWeather();
      });
      citySearchResults.appendChild(item);
    });
  }, 350);
});

document.getElementById("mountainSearchBtn").addEventListener("click", () => {
  const q = document.getElementById("mountainInput").value.trim();
  if (q) loadMountain(q);
});
document.getElementById("mountainInput").addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.value.trim()) loadMountain(e.target.value.trim());
});

fetchWeather();
loadMountain("Tochal");