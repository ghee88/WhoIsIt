// 멀티터치 즉석형 게임 2종: 1) 핑거 서바이벌 (Chwazi + 반전), 2) 감전 폭탄 돌리기
window.MultitouchGames = (() => {
  const PALETTE = [
    '#22D3EE', '#F43F5E', '#A855F7', '#10B981', '#F59E0B',
    '#3B82F6', '#EC4899', '#84CC16', '#FB923C', '#E879F9'
  ];

  function createTouchArena(container, config, mode, onComplete) {
    container.innerHTML = `
      <div class="stage-hud">
        <div id="mt-hint" class="hud-pill">화면에 다 같이 손가락을 올려주세요! (최소 ${config.taggerCount + 1}명)</div>
        <div id="mt-count" class="hud-big"></div>
      </div>
      <canvas id="mt-canvas" class="touch-canvas"></canvas>
    `;

    const canvas = container.querySelector('#mt-canvas');
    const hintEl = container.querySelector('#mt-hint');
    const countEl = container.querySelector('#mt-count');
    const ctx = canvas.getContext('2d');

    let rafId = null;
    let destroyed = false;
    let phase = 'waiting'; // waiting | countdown | running | done
    let phaseStart = 0;
    let fingers = new Map(); // id -> { id, x, y, color, label, eliminated, winner }
    let colorCursor = 0;
    let activeHighlightId = null;
    let shockTimer = null;
    let resultTimer = null;
    let fakeDone = false;

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    function minRequired() {
      return Math.max(2, config.taggerCount + 1);
    }

    function syncTouches(e) {
      if (destroyed || phase === 'running' || phase === 'done') return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const seen = new Set();

      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        seen.add(t.identifier);
        const x = t.clientX - rect.left;
        const y = t.clientY - rect.top;
        if (!fingers.has(t.identifier)) {
          const color = PALETTE[colorCursor % PALETTE.length];
          colorCursor++;
          fingers.set(t.identifier, {
            id: t.identifier,
            x, y,
            color,
            label: `P${fingers.size + 1}`,
            eliminated: false,
            winner: false,
          });
          FX.sfx.pop();
        } else {
          const f = fingers.get(t.identifier);
          f.x = x;
          f.y = y;
        }
      }

      for (const id of Array.from(fingers.keys())) {
        if (!seen.has(id)) fingers.delete(id);
      }

      const n = fingers.size;
      if (n >= minRequired()) {
        if (phase !== 'countdown') {
          phase = 'countdown';
          phaseStart = performance.now();
          hintEl.textContent = `${n}명 감지! 움직이지 말고 유지하세요...`;
        } else {
          // 새 손가락이 추가/제거되면 카운트다운 안정화 리셋
          if (e.type === 'touchstart' || e.type === 'touchend') {
            phaseStart = performance.now();
            hintEl.textContent = `${n}명 감지! 카운트다운 시작...`;
          }
        }
      } else {
        phase = 'waiting';
        countEl.textContent = '';
        hintEl.textContent = n === 0
          ? `화면에 다 같이 손가락을 올려주세요! (최소 ${minRequired()}명)`
          : `${n}명 감지됨 — ${minRequired() - n}명 더 올려주세요!`;
      }
    }

    // PC 브라우저 테스트용 마우스 클릭 지원 (실제 폰에서는 멀티터치 동작)
    function onMouseDown(e) {
      if (destroyed || phase === 'running' || phase === 'done') return;
      if ('ontouchstart' in window && navigator.maxTouchPoints > 0) return;
      const rect = canvas.getBoundingClientRect();
      const id = 'm_' + Math.random().toString(36).slice(2, 7);
      const color = PALETTE[colorCursor % PALETTE.length];
      colorCursor++;
      fingers.set(id, {
        id,
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
        color,
        label: `P${fingers.size + 1}`,
        eliminated: false,
        winner: false,
      });
      FX.sfx.pop();
      if (fingers.size >= minRequired()) {
        phase = 'countdown';
        phaseStart = performance.now();
        hintEl.textContent = `${fingers.size}명 준비! 잠시 후 시작...`;
      }
    }

    canvas.addEventListener('touchstart', syncTouches, { passive: false });
    canvas.addEventListener('touchmove', syncTouches, { passive: false });
    canvas.addEventListener('touchend', syncTouches, { passive: false });
    canvas.addEventListener('touchcancel', syncTouches, { passive: false });
    canvas.addEventListener('mousedown', onMouseDown);

    function pickRandomTaggers(allList, k) {
      const shuffled = [...allList].sort(() => Math.random() - 0.5);
      return shuffled.slice(0, Math.min(k, shuffled.length));
    }

    function startResolution() {
      phase = 'running';
      countEl.textContent = '';
      const all = Array.from(fingers.values());
      const k = Math.min(config.taggerCount, all.length - 1);
      const winners = pickRandomTaggers(all, k);
      const winnerIds = new Set(winners.map(w => w.id));

      if (mode === 'finger-survival') {
        hintEl.textContent = '⚡ 스포트라이트 스캔 중...';
        let step = 0;
        const totalSteps = 16 + Math.floor(Math.random() * 8);
        function spinStep() {
          if (destroyed) return;
          const pick = all[step % all.length];
          activeHighlightId = pick.id;
          FX.sfx.tick(380 + step * 26);
          step++;
          if (step < totalSteps) {
            shockTimer = setTimeout(spinStep, 70 + step * 9);
          } else if (!fakeDone && all.length >= 3) {
            // 0.5초 페이크 연출 (잠깐 다른 사람에게 멈추는 척!)
            fakeDone = true;
            const fake = all.find(f => !winnerIds.has(f.id)) || all[0];
            activeHighlightId = fake.id;
            hintEl.textContent = '잠깐... 설마 여기?!';
            FX.sfx.tick(620);
            shockTimer = setTimeout(() => {
              if (destroyed) return;
              finalize(all, winnerIds);
            }, 620);
          } else {
            finalize(all, winnerIds);
          }
        }
        spinStep();
      } else {
        // 감전 폭탄 돌리기 (Shock Bomb)
        hintEl.textContent = '💣 전류 폭탄이 옮겨 다니는 중!!';
        let delay = 230;
        let idx = Math.floor(Math.random() * all.length);
        const endAt = performance.now() + 2600 + Math.random() * 2400;

        function jump() {
          if (destroyed) return;
          idx = (idx + 1 + Math.floor(Math.random() * Math.max(1, all.length - 1))) % all.length;
          activeHighlightId = all[idx].id;
          const progress = Math.min(1, 1 - (endAt - performance.now()) / 4000);
          FX.sfx.zap(420 + progress * 680);
          if (performance.now() < endAt) {
            delay = Math.max(65, delay * 0.91);
            shockTimer = setTimeout(jump, delay);
          } else {
            finalize(all, winnerIds);
          }
        }
        jump();
      }
    }

    function finalize(all, winnerIds) {
      phase = 'done';
      activeHighlightId = null;
      all.forEach(f => {
        if (winnerIds.has(f.id)) {
          f.winner = true;
        } else {
          f.eliminated = true;
        }
      });
      hintEl.textContent = mode === 'shock-bomb' ? '💥 감전 폭발!! 술래 당첨!' : '🎯 술래 선정 완료!!';
      FX.sfx.boom();
      FX.burstConfetti();

      resultTimer = setTimeout(() => {
        if (destroyed) return;
        const winners = all.filter(f => f.winner).map(f => ({
          name: `손가락 ${f.label}`,
          detail: mode === 'shock-bomb' ? '💥 감전 당첨' : '🎯 스포트라이트 당첨',
          color: f.color,
        }));
        const board = all.map(f => ({
          name: `손가락 ${f.label}`,
          detail: f.winner ? '💀 술래 당첨!' : '✅ 생존',
          isTagger: f.winner,
        }));
        onComplete({ winners, board, subtitle: mode === 'shock-bomb' ? '폭탄이 터졌습니다!' : '운명의 손가락이 선택되었습니다!' });
      }, 1500);
    }

    let lastSec = -1;
    function draw(now) {
      if (destroyed) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      // 카운트다운 체크
      if (phase === 'countdown') {
        const elapsed = (now - phaseStart) / 1000;
        const rem = Math.ceil(3 - elapsed);
        if (rem !== lastSec && rem > 0) {
          lastSec = rem;
          countEl.textContent = String(rem);
          FX.sfx.tick(520 + (3 - rem) * 110);
        }
        if (elapsed >= 3.0) {
          startResolution();
        }
      } else {
        lastSec = -1;
      }

      const list = Array.from(fingers.values());

      // 감전 모드일 때 손가락 사이 네온 전기선 연결
      if (mode === 'shock-bomb' && list.length >= 2 && (phase === 'running' || phase === 'countdown')) {
        ctx.save();
        ctx.strokeStyle = phase === 'running' ? 'rgba(244, 63, 94, 0.45)' : 'rgba(34, 211, 238, 0.25)';
        ctx.lineWidth = phase === 'running' ? 3 : 1.5;
        for (let i = 0; i < list.length; i++) {
          const a = list[i];
          const b = list[(i + 1) % list.length];
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          const mx = (a.x + b.x) / 2 + (Math.random() - 0.5) * (phase === 'running' ? 24 : 6);
          const my = (a.y + b.y) / 2 + (Math.random() - 0.5) * (phase === 'running' ? 24 : 6);
          ctx.lineTo(mx, my);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.restore();
      }

      // 각 손가락 링 렌더링
      for (const f of list) {
        if (f.eliminated) {
          ctx.save();
          ctx.globalAlpha = 0.2;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 34, 0, Math.PI * 2);
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
          continue;
        }

        const isHot = f.id === activeHighlightId || f.winner;
        const pulseR = 46 + Math.sin(now / 130) * 6 + (isHot ? 14 : 0);

        ctx.save();
        // 외곽 글로우
        ctx.beginPath();
        ctx.arc(f.x, f.y, pulseR + 12, 0, Math.PI * 2);
        ctx.fillStyle = isHot ? 'rgba(244, 63, 94, 0.24)' : 'rgba(34, 211, 238, 0.12)';
        ctx.fill();

        // 메인 링
        ctx.beginPath();
        ctx.arc(f.x, f.y, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle = isHot ? '#F43F5E' : f.color;
        ctx.lineWidth = isHot ? 8 : 5;
        ctx.shadowColor = isHot ? '#F43F5E' : f.color;
        ctx.shadowBlur = isHot ? 28 : 16;
        ctx.stroke();

        // 내부 원 + 라벨
        ctx.beginPath();
        ctx.arc(f.x, f.y, 26, 0, Math.PI * 2);
        ctx.fillStyle = isHot ? '#F43F5E' : f.color;
        ctx.fill();

        ctx.fillStyle = '#080B14';
        ctx.font = '900 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.winner ? '💀' : (isHot && mode === 'shock-bomb' ? '⚡' : f.label), f.x, f.y);
        ctx.restore();
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);

    return () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (shockTimer) clearTimeout(shockTimer);
      if (resultTimer) clearTimeout(resultTimer);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('touchstart', syncTouches);
      canvas.removeEventListener('touchmove', syncTouches);
      canvas.removeEventListener('touchend', syncTouches);
      canvas.removeEventListener('touchcancel', syncTouches);
      canvas.removeEventListener('mousedown', onMouseDown);
    };
  }

  return {
    'finger-survival': (c, cfg, done) => createTouchArena(c, cfg, 'finger-survival', done),
    'shock-bomb': (c, cfg, done) => createTouchArena(c, cfg, 'shock-bomb', done),
  };
})();
