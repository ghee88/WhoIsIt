// 멀티터치 즉석형 게임 2종:
// 1) 핑거 서바이벌 (Finger Survival): 손가락 터치 즉시 스포트라이트 + 3초 카운트다운 종료와 동시에 바로 선정!
// 2) 폭탄 떠넘기기 (Hot Potato Bomb): 폭탄이 붙은 손가락을 다른 손가락에 부딪혀 실시간으로 떠넘기는 손가락 술래잡기!
window.MultitouchGames = (() => {
  const PALETTE = [
    '#22D3EE', '#F43F5E', '#A855F7', '#10B981', '#F59E0B',
    '#3B82F6', '#EC4899', '#84CC16', '#FB923C', '#E879F9'
  ];

  // ==================== 1. 핑거 서바이벌 (즉시 스포트라이트 + 3초 컷) ====================
  function fingerSurvival(container, config, onComplete) {
    container.innerHTML = `
      <div class="stage-hud">
        <div id="fs-hint" class="hud-pill">화면에 다 같이 손가락을 올려주세요! (최소 ${Math.max(2, config.taggerCount + 1)}명)</div>
        <div id="fs-count" class="hud-big"></div>
      </div>
      <canvas id="fs-canvas" class="touch-canvas"></canvas>
    `;

    const canvas = container.querySelector('#fs-canvas');
    const hintEl = container.querySelector('#fs-hint');
    const countEl = container.querySelector('#fs-count');
    const ctx = canvas.getContext('2d');

    let rafId = null;
    let resultTimer = null;
    let destroyed = false;
    let phase = 'waiting'; // waiting | countdown | done
    let phaseStart = 0;
    let fingers = new Map();
    let colorCursor = 0;
    let activeHighlightId = null;
    let lastSwitchTs = 0;
    let lastSec = -1;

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
      if (destroyed || phase === 'done') return;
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
        if (phase !== 'countdown' || e.type === 'touchstart' || e.type === 'touchend') {
          phase = 'countdown';
          phaseStart = performance.now();
          lastSec = -1;
          hintEl.textContent = `${n}명 감지! 카운트다운 종료 시 바로 당첨!`;
        }
      } else {
        phase = 'waiting';
        activeHighlightId = null;
        countEl.textContent = '';
        hintEl.textContent = n === 0
          ? `화면에 다 같이 손가락을 올려주세요! (최소 ${minRequired()}명)`
          : `${n}명 감지됨 — ${minRequired() - n}명 더 올려주세요!`;
      }
    }

    canvas.addEventListener('touchstart', syncTouches, { passive: false });
    canvas.addEventListener('touchmove', syncTouches, { passive: false });
    canvas.addEventListener('touchend', syncTouches, { passive: false });
    canvas.addEventListener('touchcancel', syncTouches, { passive: false });

    function finalize() {
      phase = 'done';
      countEl.textContent = '';
      activeHighlightId = null;

      const all = Array.from(fingers.values());
      const k = Math.min(config.taggerCount, Math.max(1, all.length - 1));
      const shuffled = [...all].sort(() => Math.random() - 0.5);
      const winnerIds = new Set(shuffled.slice(0, k).map(w => w.id));

      all.forEach(f => {
        if (winnerIds.has(f.id)) f.winner = true;
        else f.eliminated = true;
      });

      hintEl.textContent = '🎯 술래 확정!!';
      FX.sfx.boom();
      FX.burstConfetti();

      resultTimer = setTimeout(() => {
        if (destroyed) return;
        const winners = all.filter(f => f.winner).map(f => ({
          name: `손가락 ${f.label}`,
          detail: '🎯 스포트라이트 당첨',
        }));
        const board = all.map(f => ({
          name: `손가락 ${f.label}`,
          detail: f.winner ? '💀 술래 당첨!' : '✅ 생존',
          isTagger: f.winner,
        }));
        onComplete({
          winners,
          board,
          subtitle: '운명의 손가락이 선택되었습니다!',
        });
      }, 1150);
    }

    function draw(now) {
      if (destroyed) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const list = Array.from(fingers.values());

      // 터치 직후부터 바로 스포트라이트 고속 스캔 + 3초 카운트다운 동시 진행!
      if (phase === 'countdown' && list.length >= minRequired()) {
        const elapsed = (now - phaseStart) / 1000;
        const rem = Math.ceil(3.0 - elapsed);
        if (rem !== lastSec && rem > 0) {
          lastSec = rem;
          countEl.textContent = String(rem);
          FX.sfx.tick(520 + (3 - rem) * 140);
        }

        // 시간이 지날수록 스포트라이트 회전이 더 빨라짐 (140ms -> 55ms)
        const interval = Math.max(55, 145 - elapsed * 32);
        if (now - lastSwitchTs >= interval) {
          lastSwitchTs = now;
          const others = list.filter(f => f.id !== activeHighlightId);
          const pick = others.length ? others[Math.floor(Math.random() * others.length)] : list[0];
          activeHighlightId = pick.id;
          FX.pulse(10, 75);
        }

        if (elapsed >= 3.0) {
          finalize();
        }
      }

      for (const f of list) {
        if (f.eliminated) {
          ctx.save();
          ctx.globalAlpha = 0.18;
          ctx.beginPath();
          ctx.arc(f.x, f.y, 32, 0, Math.PI * 2);
          ctx.strokeStyle = '#64748B';
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
          continue;
        }

        const isHot = f.id === activeHighlightId || f.winner;
        const pulseR = 46 + Math.sin(now / 110) * 5 + (isHot ? 14 : 0);

        ctx.save();
        ctx.beginPath();
        ctx.arc(f.x, f.y, pulseR + 12, 0, Math.PI * 2);
        ctx.fillStyle = isHot ? 'rgba(244, 63, 94, 0.28)' : 'rgba(34, 211, 238, 0.10)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(f.x, f.y, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle = isHot ? '#F43F5E' : f.color;
        ctx.lineWidth = isHot ? 8 : 4.5;
        ctx.shadowColor = isHot ? '#F43F5E' : f.color;
        ctx.shadowBlur = isHot ? 30 : 14;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(f.x, f.y, 25, 0, Math.PI * 2);
        ctx.fillStyle = isHot ? '#F43F5E' : f.color;
        ctx.fill();

        ctx.fillStyle = '#080B14';
        ctx.font = '900 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.winner ? '💀' : f.label, f.x, f.y);
        ctx.restore();
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);

    return () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (resultTimer) clearTimeout(resultTimer);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('touchstart', syncTouches);
      canvas.removeEventListener('touchmove', syncTouches);
      canvas.removeEventListener('touchend', syncTouches);
      canvas.removeEventListener('touchcancel', syncTouches);
    };
  }

  // ==================== 2. 폭탄 떠넘기기 (실시간 손가락 술래잡기!) ====================
  function shockBomb(container, config, onComplete) {
    container.innerHTML = `
      <div class="stage-hud">
        <div id="sb-hint" class="hud-pill">다 같이 손가락을 올리세요! 폭탄이 붙으면 남에게 부딪혀 떠넘기세요!</div>
        <div id="sb-count" class="hud-big"></div>
      </div>
      <canvas id="sb-canvas" class="touch-canvas"></canvas>
    `;

    const canvas = container.querySelector('#sb-canvas');
    const hintEl = container.querySelector('#sb-hint');
    const countEl = container.querySelector('#sb-count');
    const ctx = canvas.getContext('2d');

    let rafId = null;
    let resultTimer = null;
    let destroyed = false;
    let phase = 'waiting'; // waiting | arming | live | done
    let phaseStart = 0;
    let explodeAt = 0;
    let lastBeepAt = 0;
    let fingers = new Map(); // id -> { id, x, y, color, label, hasBomb, immunityUntil, escaped, boomed }
    let colorCursor = 0;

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
      if (destroyed || phase === 'done') return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const seen = new Set();

      for (let i = 0; i < e.touches.length; i++) {
        const t = e.touches[i];
        seen.add(t.identifier);
        const x = t.clientX - rect.left;
        const y = t.clientY - rect.top;
        if (!fingers.has(t.identifier)) {
          if (phase === 'live') continue; // 진행 중 새 손가락 난입 무시
          const color = PALETTE[colorCursor % PALETTE.length];
          colorCursor++;
          fingers.set(t.identifier, {
            id: t.identifier,
            x, y,
            color,
            label: `P${fingers.size + 1}`,
            hasBomb: false,
            immunityUntil: 0,
            escaped: false,
            boomed: false,
          });
          FX.sfx.pop();
        } else {
          const f = fingers.get(t.identifier);
          f.x = x;
          f.y = y;
        }
      }

      // 게임 중(live) 폭탄을 가진 사람이 도망치려 손가락을 떼면 즉시 그 자리에서 폭발(반칙 패배)!
      for (const id of Array.from(fingers.keys())) {
        if (!seen.has(id)) {
          const f = fingers.get(id);
          if (phase === 'live' && f.hasBomb) {
            f.escaped = true;
            triggerExplosion('손가락을 떼서 도망치다 폭발!!');
            return;
          }
          if (phase !== 'live') {
            fingers.delete(id);
          } else {
            // 폭탄 없는 사람이 떼면 자동 폭탄 패널티!
            f.hasBomb = true;
            f.escaped = true;
            triggerExplosion('화면에서 손가락을 떼서 반칙 폭발!!');
            return;
          }
        }
      }

      if (phase === 'waiting' || phase === 'arming') {
        const n = fingers.size;
        if (n >= minRequired()) {
          if (phase !== 'arming' || e.type === 'touchstart' || e.type === 'touchend') {
            phase = 'arming';
            phaseStart = performance.now();
            hintEl.textContent = `${n}명 준비 완료! 잠시 후 폭탄이 투하됩니다...`;
          }
        } else {
          phase = 'waiting';
          countEl.textContent = '';
          hintEl.textContent = n === 0
            ? `다 같이 손가락을 올리세요! (최소 ${minRequired()}명)`
            : `${n}명 감지됨 — ${minRequired() - n}명 더 올려주세요!`;
        }
      }
    }

    canvas.addEventListener('touchstart', syncTouches, { passive: false });
    canvas.addEventListener('touchmove', syncTouches, { passive: false });
    canvas.addEventListener('touchend', syncTouches, { passive: false });
    canvas.addEventListener('touchcancel', syncTouches, { passive: false });

    function startBombGame(now) {
      phase = 'live';
      countEl.textContent = '';
      const all = Array.from(fingers.values());
      const k = Math.min(config.taggerCount, Math.max(1, all.length - 1));
      const shuffled = [...all].sort(() => Math.random() - 0.5);
      shuffled.slice(0, k).forEach(f => {
        f.hasBomb = true;
        f.immunityUntil = now + 400;
      });
      // 랜덤 5.5초 ~ 9.5초 뒤 폭발 (타이머 비공개!)
      explodeAt = now + 5500 + Math.random() * 4000;
      hintEl.textContent = '💣 폭탄 투하!! 다른 손가락에 부딪혀 떠넘기세요! (떼면 반칙!)';
      FX.sfx.go();
    }

    function triggerExplosion(customSub) {
      if (phase === 'done') return;
      phase = 'done';
      const all = Array.from(fingers.values());
      all.forEach(f => {
        if (f.hasBomb) f.boomed = true;
      });
      hintEl.textContent = '💥 콰앙!! 폭탄 폭발!!';
      FX.sfx.boom();
      FX.burstConfetti();

      resultTimer = setTimeout(() => {
        if (destroyed) return;
        const winners = all.filter(f => f.boomed).map(f => ({
          name: `손가락 ${f.label}`,
          detail: f.escaped ? '🚨 손 떼서 반칙 폭발' : '💣 폭탄 보유 폭발',
        }));
        const board = all.map(f => ({
          name: `손가락 ${f.label}`,
          detail: f.boomed ? (f.escaped ? '🚨 반칙 폭발!' : '💥 폭탄 폭발!') : '🏃 도망 성공!',
          isTagger: f.boomed,
        }));
        onComplete({
          winners,
          board,
          subtitle: customSub || '폭탄을 떠넘기지 못하고 터져버렸습니다!',
        });
      }, 1250);
    }

    function draw(now) {
      if (destroyed) return;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const list = Array.from(fingers.values());

      if (phase === 'arming' && list.length >= minRequired()) {
        const elapsed = (now - phaseStart) / 1000;
        const rem = Math.ceil(1.5 - elapsed);
        countEl.textContent = rem > 0 ? '💣' : '';
        if (elapsed >= 1.5) {
          startBombGame(now);
        }
      }

      if (phase === 'live') {
        // 남은 시간에 따라 째깍째깍 비프음 가속
        const leftMs = explodeAt - now;
        if (leftMs <= 0) {
          triggerExplosion();
        } else {
          const beepInterval = Math.max(95, Math.min(480, leftMs / 9));
          if (now - lastBeepAt >= beepInterval) {
            lastBeepAt = now;
            FX.sfx.zap(460 + Math.max(0, (5000 - leftMs) / 7));
          }

          // 손가락 충돌 감지 → 폭탄 즉시 패스!
          const PASS_DIST = 92;
          for (let i = 0; i < list.length; i++) {
            const a = list[i];
            if (!a.hasBomb || now < a.immunityUntil) continue;
            for (let j = 0; j < list.length; j++) {
              if (i === j) continue;
              const b = list[j];
              if (b.hasBomb || now < b.immunityUntil) continue;
              const dist = Math.hypot(a.x - b.x, a.y - b.y);
              if (dist <= PASS_DIST) {
                a.hasBomb = false;
                b.hasBomb = true;
                a.immunityUntil = now + 550;
                b.immunityUntil = now + 550;
                hintEl.textContent = `⚡ ${a.label} → ${b.label} 폭탄 떠넘기기 성공!!`;
                FX.sfx.pop();
                FX.pulse(35, 220);
                break;
              }
            }
          }
        }
      }

      // 손가락 렌더링
      for (const f of list) {
        const isBomb = f.hasBomb || f.boomed;
        const shake = isBomb && phase === 'live' ? (Math.random() - 0.5) * 6 : 0;
        const x = f.x + shake;
        const y = f.y + shake;
        const pulseR = isBomb ? (52 + Math.sin(now / 65) * 8) : (42 + Math.sin(now / 180) * 3);

        ctx.save();
        if (isBomb) {
          ctx.beginPath();
          ctx.arc(x, y, pulseR + 18, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(244, 63, 94, 0.30)';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(x, y, pulseR, 0, Math.PI * 2);
        ctx.strokeStyle = isBomb ? '#F43F5E' : f.color;
        ctx.lineWidth = isBomb ? 7 : 4;
        ctx.shadowColor = isBomb ? '#F43F5E' : f.color;
        ctx.shadowBlur = isBomb ? 28 : 12;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y, 26, 0, Math.PI * 2);
        ctx.fillStyle = isBomb ? '#F43F5E' : f.color;
        ctx.fill();

        ctx.fillStyle = '#080B14';
        ctx.font = isBomb ? '24px sans-serif' : '900 15px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(f.boomed ? '💥' : (isBomb ? '💣' : f.label), x, y);
        ctx.restore();
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);

    return () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (resultTimer) clearTimeout(resultTimer);
      window.removeEventListener('resize', resize);
      canvas.removeEventListener('touchstart', syncTouches);
      canvas.removeEventListener('touchmove', syncTouches);
      canvas.removeEventListener('touchend', syncTouches);
      canvas.removeEventListener('touchcancel', syncTouches);
    };
  }

  return {
    'finger-survival': fingerSurvival,
    'shock-bomb': shockBomb,
  };
})();
