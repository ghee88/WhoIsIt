// 공용 동물 플레이어 캐릭터 매핑 (최대 10명)
window.PLAYERS = [
  { emoji: '🐐', name: '염소',   label: '🐐 염소',   color: '#22D3EE' },
  { emoji: '🐷', name: '돼지',   label: '🐷 돼지',   color: '#F43F5E' },
  { emoji: '🐮', name: '소',     label: '🐮 소',     color: '#A855F7' },
  { emoji: '🦖', name: '공룡',   label: '🦖 공룡',   color: '#10B981' },
  { emoji: '🦊', name: '여우',   label: '🦊 여우',   color: '#F59E0B' },
  { emoji: '🐼', name: '판다',   label: '🐼 판다',   color: '#3B82F6' },
  { emoji: '🐸', name: '개구리', label: '🐸 개구리', color: '#84CC16' },
  { emoji: '🦁', name: '사자',   label: '🦁 사자',   color: '#FB923C' },
  { emoji: '🐧', name: '펭귄',   label: '🐧 펭귄',   color: '#EC4899' },
  { emoji: '🐙', name: '문어',   label: '🐙 문어',   color: '#E879F9' },
];
window.getPlayer = (index) => window.PLAYERS[index % window.PLAYERS.length];

// Web Audio 합성 효과음 + Android 네이티브 햅틱 진동 + 콘페티 엔진
window.FX = (() => {
  let soundOn = localStorage.getItem('whoisit_sound') !== '0';
  let hapticOn = localStorage.getItem('whoisit_haptic') !== '0';
  let audioCtx = null;

  function ensureAudio() {
    if (!soundOn) return null;
    if (!audioCtx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) audioCtx = new AC();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function tone(freq, dur = 0.08, type = 'sine', gainVal = 0.16, slideTo = null) {
    const ctx = ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  function pulse(ms = 18, amp = 120) {
    if (!hapticOn) return;
    if (window.AndroidHaptics && typeof window.AndroidHaptics.pulse === 'function') {
      try { window.AndroidHaptics.pulse(ms, amp); return; } catch (_) {}
    }
    if (navigator.vibrate) {
      try { navigator.vibrate(ms); } catch (_) {}
    }
  }

  function pattern(arr) {
    if (!hapticOn) return;
    if (window.AndroidHaptics && typeof window.AndroidHaptics.pattern === 'function') {
      try { window.AndroidHaptics.pattern(arr.join(',')); return; } catch (_) {}
    }
    if (navigator.vibrate) {
      try { navigator.vibrate(arr); } catch (_) {}
    }
  }

  const sfx = {
    tap: () => { tone(520, 0.05, 'triangle', 0.12, 680); pulse(14, 90); },
    tick: (pitch = 440) => { tone(pitch, 0.04, 'square', 0.08); pulse(12, 85); },
    pop: () => { tone(320, 0.09, 'sine', 0.18, 720); pulse(20, 120); },
    go: () => { tone(880, 0.18, 'triangle', 0.22, 1320); pulse(45, 200); },
    zap: (pitch = 720) => { tone(pitch, 0.06, 'sawtooth', 0.11, pitch * 1.35); pulse(18, 150); },
    boom: () => {
      tone(140, 0.42, 'sawtooth', 0.28, 36);
      setTimeout(() => tone(90, 0.35, 'square', 0.2, 28), 40);
      pattern([0, 90, 40, 140]);
    },
    win: () => {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.16), i * 75));
      pattern([0, 35, 30, 35, 30, 90]);
    },
    fail: () => {
      tone(280, 0.22, 'sawtooth', 0.2, 110);
      pattern([0, 120, 40, 120]);
    }
  };

  // Confetti particle burst
  let confettiParticles = [];
  let confettiAnim = null;

  function burstConfetti() {
    const canvas = document.getElementById('confetti-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#22D3EE', '#F43F5E', '#A855F7', '#F59E0B', '#10B981', '#FFFFFF'];
    confettiParticles = Array.from({ length: 65 }, () => ({
      x: canvas.width / 2,
      y: canvas.height * 0.42,
      vx: (Math.random() - 0.5) * 14,
      vy: (Math.random() - 0.78) * 16,
      size: 5 + Math.random() * 6,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.25,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 1.0,
    }));

    if (confettiAnim) cancelAnimationFrame(confettiAnim);
    function frame() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of confettiParticles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.35;
        p.rot += p.vr;
        p.life -= 0.015;
        if (p.life > 0) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = Math.max(0, p.life);
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
          ctx.restore();
        }
      }
      if (alive) {
        confettiAnim = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    confettiAnim = requestAnimationFrame(frame);
  }

  return {
    sfx,
    pulse,
    pattern,
    burstConfetti,
    isSoundOn: () => soundOn,
    isHapticOn: () => hapticOn,
    toggleSound: () => {
      soundOn = !soundOn;
      localStorage.setItem('whoisit_sound', soundOn ? '1' : '0');
      if (soundOn) sfx.tap();
      return soundOn;
    },
    toggleHaptic: () => {
      hapticOn = !hapticOn;
      localStorage.setItem('whoisit_haptic', hapticOn ? '1' : '0');
      if (hapticOn) pulse(25, 140);
      return hapticOn;
    },
  };
})();
