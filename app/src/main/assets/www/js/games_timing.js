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
      const curP = window.getPlayer(current);
      const nextP = window.getPlayer(current + 1);
      container.innerHTML = `
        <div class="turn-screen">
          <div class="player-badge">${curP.label} 차례 (${pNum}/${config.playerCount})</div>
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
          records.push({ name: curP.label, elapsed, diff });
          timeEl.classList.remove('blind');
          timeEl.textContent = `${elapsed.toFixed(2)}s`;
          subEl.innerHTML = `오차 <strong style="color:${diff < 0.25 ? '#10B981' : '#F43F5E'}">±${diff.toFixed(2)}초</strong>`;
          FX.sfx.pop();
          updateLog();

          if (current + 1 < config.playerCount) {
            btn.classList.remove('danger');
            btn.textContent = `다음: ${nextP.label} →`;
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
      const curP = window.getPlayer(current);
      const nextP = window.getPlayer(current + 1);
      pct = 0;
      speed = 26 + Math.random() * 14; // 사람마다 미세하게 다른 충전 속도!

      container.innerHTML = `
        <div class="turn-screen">
          <div class="player-badge">${curP.label} 차례 (${pNum}/${config.playerCount})</div>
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
        records.push({ name: curP.label, pct, exploded });
        updateLog();

        btn.classList.remove('danger');
        btn.classList.add('go');
        btn.textContent = current + 1 < config.playerCount
          ? `다음: ${nextP.label} →`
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
      const curP = window.getPlayer(current);
      const nextP = window.getPlayer(current + 1);
      container.innerHTML = `
        <div class="turn-screen">
          <div class="player-badge">${curP.label} 차례 (${pNum}/${config.playerCount})</div>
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
          records.push({ name: curP.label, ms: 99999, falseStart: true });
          valEl.textContent = '🚨 반칙!';
          valEl.style.color = '#F43F5E';
          subEl.textContent = '너무 빨리 눌렀습니다 (부정출발 최하위 처리)';
          FX.sfx.fail();
          updateLog();
          btn.classList.remove('danger');
          btn.textContent = current + 1 < config.playerCount ? `다음: ${nextP.label} →` : '결과 발표 보기 💀';
        } else if (state === 'go') {
          state = 'shown';
          const ms = Math.round(performance.now() - goAt);
          records.push({ name: curP.label, ms, falseStart: false });
          valEl.textContent = `${ms}ms`;
          valEl.style.color = ms < 280 ? '#22D3EE' : '#F8FAFC';
          subEl.textContent = ms < 240 ? '⚡ 빛의 반사신경!' : (ms < 360 ? '👍 준수한 속도!' : '🐢 살짝 느렸어요...');
          FX.sfx.pop();
          updateLog();
          btn.classList.remove('go');
          btn.textContent = current + 1 < config.playerCount ? `다음: ${nextP.label} →` : '결과 발표 보기 💀';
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

  // ==================== 4. 소수점 둘째자리 곱하기 ====================
  function digitMultiply(container, config, onComplete) {
    let destroyed = false;
    let current = 0;
    let step = 'ready1'; // ready1 | run1 | ready2 | run2 | shown
    let startAt = 0;
    let rafId = null;
    let firstTimeStr = null;
    let firstDigit = null;
    let secondTimeStr = null;
    let secondDigit = null;
    const records = [];

    function renderTimeWithHighlight(str) {
      // e.g. "3.28" -> "3.2" + highlighted "8"
      const head = str.slice(0, -1);
      const last = str.slice(-1);
      return `${head}<span style="color:#F43F5E;text-shadow:0 0 22px rgba(244,63,94,0.75);">${last}</span>`;
    }

    function render() {
      if (destroyed) return;
      const pNum = current + 1;
      const curP = window.getPlayer(current);
      const nextP = window.getPlayer(current + 1);
      firstTimeStr = secondTimeStr = null;
      firstDigit = secondDigit = null;

      container.innerHTML = `
        <div class="turn-screen">
          <div class="player-badge">${curP.label} 차례 (${pNum}/${config.playerCount})</div>
          <div style="width:100%;display:flex;flex-direction:column;align-items:center;gap:10px;">
            <p style="font-size:13px;color:#94A3B8;">스톱워치를 2번 멈춰 <strong style="color:#F43F5E">소수점 둘째자리</strong>를 곱하세요!<br>0이 나오면 0점 · <strong style="color:#22D3EE">가장 낮은 점수가 술래!</strong></p>
            <div id="dm-time" class="big-display">0.00</div>
            <div id="dm-formula" style="font-size:20px;font-weight:900;color:#E2E8F0;min-height:30px;">1차 ? × 2차 ? = ?</div>
            <div id="dm-sub" style="font-size:12px;color:#94A3B8;min-height:18px;"></div>
          </div>
          <button id="dm-btn" class="action-pad">1차 스톱워치 시작</button>
          <div class="mini-log" id="dm-log"></div>
        </div>
      `;
      updateLog();

      const timeEl = container.querySelector('#dm-time');
      const formulaEl = container.querySelector('#dm-formula');
      const subEl = container.querySelector('#dm-sub');
      const btn = container.querySelector('#dm-btn');

      function loop() {
        if (destroyed || (step !== 'run1' && step !== 'run2')) return;
        const elapsed = (performance.now() - startAt) / 1000;
        timeEl.textContent = elapsed.toFixed(2);
        rafId = requestAnimationFrame(loop);
      }

      btn.addEventListener('click', () => {
        if (step === 'ready1') {
          step = 'run1';
          startAt = performance.now();
          btn.classList.add('danger');
          btn.textContent = '1차 STOP!! ✋';
          subEl.textContent = '원하는 순간에 멈추세요!';
          FX.sfx.go();
          loop();
        } else if (step === 'run1') {
          step = 'ready2';
          if (rafId) cancelAnimationFrame(rafId);
          firstTimeStr = ((performance.now() - startAt) / 1000).toFixed(2);
          firstDigit = parseInt(firstTimeStr.slice(-1), 10);
          timeEl.innerHTML = renderTimeWithHighlight(firstTimeStr);
          formulaEl.innerHTML = `<span style="color:#22D3EE">${firstDigit}</span> × 2차 ? = ?`;
          subEl.textContent = firstDigit === 0 ? '😱 앗 1차에서 0이 나왔습니다!!' : `1차 숫자 [${firstDigit}] 확보! 이제 2차 도전!`;
          if (firstDigit === 0) FX.sfx.fail();
          else FX.sfx.pop();
          btn.classList.remove('danger');
          btn.textContent = '2차 스톱워치 시작';
        } else if (step === 'ready2') {
          step = 'run2';
          startAt = performance.now();
          btn.classList.add('danger');
          btn.textContent = '2차 STOP!! ✋';
          subEl.textContent = '두 번째 숫자를 잡으세요!';
          FX.sfx.go();
          loop();
        } else if (step === 'run2') {
          step = 'shown';
          if (rafId) cancelAnimationFrame(rafId);
          secondTimeStr = ((performance.now() - startAt) / 1000).toFixed(2);
          secondDigit = parseInt(secondTimeStr.slice(-1), 10);
          const score = firstDigit * secondDigit;
          records.push({
            name: curP.label,
            firstTimeStr,
            secondTimeStr,
            firstDigit,
            secondDigit,
            score,
          });

          timeEl.innerHTML = renderTimeWithHighlight(secondTimeStr);
          formulaEl.innerHTML = `<span style="color:#22D3EE">${firstDigit}</span> × <span style="color:#F43F5E">${secondDigit}</span> = <strong style="color:${score === 0 ? '#F43F5E' : (score >= 40 ? '#10B981' : '#F59E0B')}">${score}점</strong>`;
          subEl.textContent = score === 0 ? '💀 0점 폭망!!' : (score >= 56 ? '👑 미친 대박 점수!!' : '기록 저장 완료!');
          if (score === 0) FX.sfx.boom();
          else if (score >= 56) FX.sfx.win();
          else FX.sfx.pop();
          updateLog();

          btn.classList.remove('danger');
          btn.classList.add('go');
          btn.textContent = current + 1 < config.playerCount
            ? `다음: ${nextP.label} →`
            : '최종 술래 발표 💀';
        } else if (step === 'shown') {
          current++;
          if (current < config.playerCount) {
            step = 'ready1';
            render();
          } else {
            // 점수가 가장 낮은 사람이 술래! (동점이면 랜덤 섞어 공정 결정)
            const sorted = [...records]
              .map(r => ({ ...r, tie: Math.random() }))
              .sort((a, b) => (a.score !== b.score ? a.score - b.score : a.tie - b.tie));
            const taggerSet = new Set(sorted.slice(0, config.taggerCount).map(r => r.name));
            FX.sfx.boom();
            FX.burstConfetti();
            onComplete({
              subtitle: '곱셈 점수가 가장 낮은 술래 당첨!',
              winners: sorted.slice(0, config.taggerCount).map(r => ({
                name: r.name,
                detail: `${r.firstDigit}×${r.secondDigit} = ${r.score}점`,
              })),
              board: sorted.map(r => ({
                name: r.name,
                detail: `${r.firstDigit}×${r.secondDigit} = ${r.score}점 (${r.firstTimeStr}, ${r.secondTimeStr})`,
                isTagger: taggerSet.has(r.name),
              })),
            });
          }
        }
      });
    }

    function updateLog() {
      const log = container.querySelector('#dm-log');
      if (!log) return;
      log.innerHTML = records.map(r =>
        `<span class="log-pill ${r.score === 0 ? 'boom' : ''}">${r.name}: ${r.firstDigit}×${r.secondDigit}=${r.score}점</span>`
      ).join('');
    }

    render();
    return () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
    };
  }

  return {
    'blind-5sec': blind5Sec,
    'blind-chicken': blindChicken,
    'green-light': greenLight,
    'digit-multiply': digitMultiply,
  };
})();
