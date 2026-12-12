// 순발력 · 타이밍 개인전 3종:
// 1) 블라인드 5.00초 맞추기 (3초 이후 블라인드)
// 2) 블라인드 치킨 게임 게이지 (70% 이후 블라인드, 100% 초과 시 폭발)
// 3) 초록불 반응속도 (부정출발 페널티)
window.TimingGames = (() => {
  // ==================== 1. 블라인드 5.00초 ====================
  function blind5Sec(container, config, onComplete) {
    let destroyed = false;
    let current = 0;
    let state = 'ready'; // ready | running | shown
    let startAt = 0;
    let rafId = null;
    const records = [];

    function render() {
      if (destroyed) return;
      const pNum = current + 1;
      container.innerHTML = `
        <div class="turn-screen">
          <div class="player-badge">👤 플레이어 ${pNum} / ${config.playerCount}</div>
          <div>
            <p style="font-size:13px;color:#94A3B8;margin-bottom:8px;">3.00초부터 숫자가 숨겨집니다!<br>정확히 <strong style="color:#22D3EE">5.00초</strong>에 멈추세요</p>
            <div id="b5-time" class="big-display">0.00</div>
            <div id="b5-sub" style="font-size:13px;color:#CBD5E1;margin-top:8px;min-height:20px;"></div>
          </div>
          <button id="b5-btn" class="action-pad">시작하기</button>
          <div class="mini-log" id="b5-log"></div>
        </div>
      `;
      updateLog();

      const timeEl = container.querySelector('#b5-time');
      const subEl = container.querySelector('#b5-sub');
      const btn = container.querySelector('#b5-btn');

      btn.addEventListener('click', () => {
        if (state === 'ready') {
          state = 'running';
          startAt = performance.now();
          btn.textContent = '5.00초에 STOP!';
          btn.classList.add('danger');
          subEl.textContent = '집중하세요...';
          FX.sfx.go();
          loop();
        } else if (state === 'running') {
          state = 'shown';
          if (rafId) cancelAnimationFrame(rafId);
          const elapsed = (performance.now() - startAt) / 1000;
          const diff = Math.abs(elapsed - 5.0);
          records.push({ name: `플레이어 ${pNum}`, elapsed, diff });
          timeEl.classList.remove('blind');
          timeEl.textContent = `${elapsed.toFixed(2)}s`;
          subEl.innerHTML = `오차 <strong style="color:${diff < 0.25 ? '#10B981' : '#F43F5E'}">±${diff.toFixed(2)}초</strong>`;
          FX.sfx.pop();
          updateLog();

          if (current + 1 < config.playerCount) {
            btn.classList.remove('danger');
            btn.textContent = `다음: 플레이어 ${pNum + 1} →`;
          } else {
            btn.classList.remove('danger');
            btn.classList.add('go');
            btn.textContent = '결과 발표 보기 💀';
          }
        } else if (state === 'shown') {
          current++;
          if (current < config.playerCount) {
            state = 'ready';
            render();
          } else {
            const sorted = [...records].sort((a, b) => b.diff - a.diff);
            const taggerSet = new Set(sorted.slice(0, config.taggerCount).map(r => r.name));
            FX.sfx.boom();
            FX.burstConfetti();
            onComplete({
              subtitle: '5.00초에서 가장 멀리 벗어난 술래!',
              winners: sorted.slice(0, config.taggerCount).map(r => ({
                name: r.name,
                detail: `${r.elapsed.toFixed(2)}s (오차 ±${r.diff.toFixed(2)}s)`
              })),
              board: sorted.map(r => ({
                name: r.name,
                detail: `${r.elapsed.toFixed(2)}초 (오차 ±${r.diff.toFixed(2)}초)`,
                isTagger: taggerSet.has(r.name),
              })),
            });
          }
        }
      });

      function loop() {
        if (destroyed || state !== 'running') return;
        const elapsed = (performance.now() - startAt) / 1000;
        if (elapsed >= 3.0) {
          timeEl.textContent = '?.??';
          timeEl.classList.add('blind');
          subEl.textContent = '🙈 BLIND 구간! 속으로 세세요!';
        } else {
          timeEl.textContent = elapsed.toFixed(2);
        }
        rafId = requestAnimationFrame(loop);
      }
    }

    function updateLog() {
      const log = container.querySelector('#b5-log');
      if (!log) return;
      log.innerHTML = records.map(r =>
        `<span class="log-pill">${r.name}: ${r.elapsed.toFixed(2)}s</span>`
      ).join('');
    }

    render();
    return () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }

  // ==================== 2. 블라인드 치킨 게임 게이지 ====================
  function blindChicken(container, config, onComplete) {
    let destroyed = false;
    let current = 0;
    let state = 'ready'; // ready | holding | shown
    let pct = 0;
    let speed = 28; // % per sec (randomized slightly per player for excitement!)
    let lastTs = 0;
    let rafId = null;
    const records = [];

    function render() {
      if (destroyed) return;
      const pNum = current + 1;
      pct = 0;
      speed = 26 + Math.random() * 14; // 사람마다 미세하게 다른 충전 속도!

      container.innerHTML = `
        <div class="turn-screen">
          <div class="player-badge">🐔 플레이어 ${pNum} / ${config.playerCount}</div>
          <div style="width:100%;display:flex;flex-direction:column;align-items:center;gap:12px;">
            <p style="font-size:13px;color:#94A3B8;">버튼을 꾹 눌러 게이지를 채우세요!<br><strong style="color:#A855F7">68% 이후 블라인드</strong> · <strong style="color:#F43F5E">100% 넘기면 폭발!</strong></p>
            <div id="ck-val" class="big-display">0%</div>
            <div class="gauge-wrap">
              <div id="ck-fill" class="gauge-fill"></div>
              <div id="ck-curtain" class="gauge-blind-curtain">🙈 BLIND</div>
            </div>
            <div id="ck-sub" style="font-size:13px;color:#CBD5E1;min-height:20px;">안 터지면 가장 적게 채운 겁쟁이가 술래!</div>
          </div>
          <button id="ck-btn" class="action-pad">꾹 누르고 있기 🔥</button>
          <div class="mini-log" id="ck-log"></div>
        </div>
      `;
      updateLog();

      const valEl = container.querySelector('#ck-val');
      const fillEl = container.querySelector('#ck-fill');
      const curtainEl = container.querySelector('#ck-curtain');
      const subEl = container.querySelector('#ck-sub');
      const btn = container.querySelector('#ck-btn');

      function startHold(e) {
        if (state !== 'ready') return;
        e.preventDefault();
        state = 'holding';
        lastTs = performance.now();
        btn.classList.add('danger');
        btn.textContent = '손 떼면 STOP!!';
        FX.sfx.go();
        tick(lastTs);
      }

      function endHold(e) {
        if (state !== 'holding') return;
        if (e) e.preventDefault();
        finishTurn(false);
      }

      function finishTurn(exploded) {
        state = 'shown';
        if (rafId) cancelAnimationFrame(rafId);
        curtainEl.style.display = 'none';
        fillEl.style.width = `${Math.min(100, pct)}%`;
        valEl.classList.remove('blind');
        if (exploded) {
          valEl.textContent = '💥 BOOM';
          valEl.style.color = '#F43F5E';
          subEl.textContent = `100% 초과 폭발! (${pct.toFixed(1)}%)`;
          FX.sfx.boom();
        } else {
          valEl.textContent = `${pct.toFixed(1)}%`;
          subEl.textContent = pct >= 90 ? '🔥 미친 강심장!!' : '생존! 다른 사람 결과를 지켜보세요';
          FX.sfx.pop();
        }
        records.push({ name: `플레이어 ${pNum}`, pct, exploded });
        updateLog();

        btn.classList.remove('danger');
        btn.classList.add('go');
        btn.textContent = current + 1 < config.playerCount
          ? `다음: 플레이어 ${pNum + 1} →`
          : '최종 술래 발표 💀';
      }

      function tick(now) {
        if (destroyed || state !== 'holding') return;
        const dt = (now - lastTs) / 1000;
        lastTs = now;
        // 후반부 살짝 가속
        pct += speed * (1 + (pct / 180)) * dt;

        if (pct >= 100) {
          finishTurn(true);
          return;
        }
        if (pct >= 68) {
          fillEl.style.width = '68%';
          valEl.textContent = '???%';
          valEl.classList.add('blind');
          subEl.textContent = '🙈 68% 돌파! 지금 터질지도 모릅니다...';
        } else {
          fillEl.style.width = `${pct}%`;
          valEl.textContent = `${Math.floor(pct)}%`;
        }
        rafId = requestAnimationFrame(tick);
      }

      btn.addEventListener('touchstart', startHold, { passive: false });
      btn.addEventListener('touchend', endHold, { passive: false });
      btn.addEventListener('touchcancel', endHold, { passive: false });
      btn.addEventListener('mousedown', startHold);
      window.addEventListener('mouseup', endHold);

      btn.addEventListener('click', () => {
        if (state !== 'shown') return;
        current++;
        if (current < config.playerCount) {
          state = 'ready';
          render();
        } else {
          // 폭발한 사람이 최우선 술래, 그 다음은 가장 적게 채운(겁쟁이) 순!
          const sorted = [...records].sort((a, b) => {
            if (a.exploded !== b.exploded) return a.exploded ? -1 : 1;
            if (a.exploded && b.exploded) return b.pct - a.pct;
            return a.pct - b.pct;
          });
          const taggerSet = new Set(sorted.slice(0, config.taggerCount).map(r => r.name));
          FX.sfx.boom();
          FX.burstConfetti();
          onComplete({
            subtitle: '폭발했거나 가장 겁먹은 술래 당첨!',
            winners: sorted.slice(0, config.taggerCount).map(r => ({
              name: r.name,
              detail: r.exploded ? '💥 폭발' : `🐔 ${r.pct.toFixed(1)}%`,
            })),
            board: sorted.map(r => ({
              name: r.name,
              detail: r.exploded ? '💥 100% 초과 폭발' : `${r.pct.toFixed(1)}%`,
              isTagger: taggerSet.has(r.name),
            })),
          });
        }
      });
    }

    function updateLog() {
      const log = container.querySelector('#ck-log');
      if (!log) return;
      log.innerHTML = records.map(r =>
        `<span class="log-pill ${r.exploded ? 'boom' : ''}">${r.name}: ${r.exploded ? '💥폭발' : r.pct.toFixed(0) + '%'}</span>`
      ).join('');
    }

    render();
    return () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }

  // ==================== 3. 초록불 반응속도 ====================
  function greenLight(container, config, onComplete) {
    let destroyed = false;
    let current = 0;
    let state = 'ready'; // ready | waiting | go | shown
    let waitTimer = null;
    let goAt = 0;
    const records = [];

    function render() {
      if (destroyed) return;
      const pNum = current + 1;
      container.innerHTML = `
        <div class="turn-screen">
          <div class="player-badge">🚦 플레이어 ${pNum} / ${config.playerCount}</div>
          <div>
            <p style="font-size:13px;color:#94A3B8;margin-bottom:8px;">초록불이 켜지는 순간 바로 탭하세요!<br><strong style="color:#F43F5E">빨간불에 누르면 부정출발!</strong></p>
            <div id="gl-val" class="big-display">READY</div>
            <div id="gl-sub" style="font-size:13px;color:#CBD5E1;margin-top:8px;min-height:20px;"></div>
          </div>
          <button id="gl-btn" class="action-pad">준비 시작</button>
          <div class="mini-log" id="gl-log"></div>
        </div>
      `;
      updateLog();

      const valEl = container.querySelector('#gl-val');
      const subEl = container.querySelector('#gl-sub');
      const btn = container.querySelector('#gl-btn');

      btn.addEventListener('click', () => {
        if (state === 'ready') {
          state = 'waiting';
          btn.classList.add('danger');
          btn.textContent = '빨간불... 기다리세요!';
          valEl.textContent = '🔴 WAIT';
          valEl.style.color = '#F43F5E';
          subEl.textContent = '초록불로 바뀔 때까지 절대 누르지 마세요';
          FX.sfx.tick(350);

          const delay = 1400 + Math.random() * 3200;
          waitTimer = setTimeout(() => {
            if (destroyed || state !== 'waiting') return;
            state = 'go';
            goAt = performance.now();
            btn.classList.remove('danger');
            btn.classList.add('go');
            btn.textContent = '지금 탭!! 🟢';
            valEl.textContent = '🟢 GO!!';
            valEl.style.color = '#10B981';
            subEl.textContent = '빠르게 누르세요!';
            FX.sfx.go();
          }, delay);
        } else if (state === 'waiting') {
          // 부정출발!
          if (waitTimer) clearTimeout(waitTimer);
          state = 'shown';
          records.push({ name: `플레이어 ${pNum}`, ms: 99999, falseStart: true });
          valEl.textContent = '🚨 반칙!';
          valEl.style.color = '#F43F5E';
          subEl.textContent = '너무 빨리 눌렀습니다 (부정출발 최하위 처리)';
          FX.sfx.fail();
          updateLog();
          btn.classList.remove('danger');
          btn.textContent = current + 1 < config.playerCount ? `다음: 플레이어 ${pNum + 1} →` : '결과 발표 보기 💀';
        } else if (state === 'go') {
          state = 'shown';
          const ms = Math.round(performance.now() - goAt);
          records.push({ name: `플레이어 ${pNum}`, ms, falseStart: false });
          valEl.textContent = `${ms}ms`;
          valEl.style.color = ms < 280 ? '#22D3EE' : '#F8FAFC';
          subEl.textContent = ms < 240 ? '⚡ 빛의 반사신경!' : (ms < 360 ? '👍 준수한 속도!' : '🐢 살짝 느렸어요...');
          FX.sfx.pop();
          updateLog();
          btn.classList.remove('go');
          btn.textContent = current + 1 < config.playerCount ? `다음: 플레이어 ${pNum + 1} →` : '결과 발표 보기 💀';
        } else if (state === 'shown') {
          current++;
          if (current < config.playerCount) {
            state = 'ready';
            render();
          } else {
            const sorted = [...records].sort((a, b) => b.ms - a.ms);
            const taggerSet = new Set(sorted.slice(0, config.taggerCount).map(r => r.name));
            FX.sfx.boom();
            FX.burstConfetti();
            onComplete({
              subtitle: '반응이 가장 느리거나 부정출발한 술래!',
              winners: sorted.slice(0, config.taggerCount).map(r => ({
                name: r.name,
                detail: r.falseStart ? '🚨 부정출발' : `${r.ms}ms`,
              })),
              board: sorted.map(r => ({
                name: r.name,
                detail: r.falseStart ? '🚨 부정출발' : `${r.ms}ms`,
                isTagger: taggerSet.has(r.name),
              })),
            });
          }
        }
      });
    }

    function updateLog() {
      const log = container.querySelector('#gl-log');
      if (!log) return;
      log.innerHTML = records.map(r =>
        `<span class="log-pill ${r.falseStart ? 'boom' : ''}">${r.name}: ${r.falseStart ? '🚨반칙' : r.ms + 'ms'}</span>`
      ).join('');
    }

    render();
    return () => {
      destroyed = true;
      if (waitTimer) clearTimeout(waitTimer);
    };
  }

  return {
    'blind-5sec': blind5Sec,
    'blind-chicken': blindChicken,
    'green-light': greenLight,
  };
})();
