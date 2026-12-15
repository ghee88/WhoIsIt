// 복불복 · 관전형 게임 3종:
// 1) 지뢰 이빨 (러시안 룰렛)
// 2) 대환장 레이스 (랜덤 부스터·바나나·역전 워프 2D Canvas)
// 3) 네온 룰렛 (고속 스핀 + 감속 슬로우모션)
window.LuckGames = (() => {
  const COLORS = [
    '#22D3EE', '#F43F5E', '#A855F7', '#10B981', '#F59E0B',
    '#3B82F6', '#EC4899', '#84CC16', '#FB923C', '#E879F9'
  ];
  const RACER_ICONS = ['🚀', '🦄', '🦖', '🐙', '🦊', '🐼', '🐸', '🦁', '🐧', '👾'];

  // ==================== 1. 지뢰 이빨 (러시안 룰렛) ====================
  function mineTeeth(container, config, onComplete) {
    let destroyed = false;
    const totalTiles = Math.max(12, Math.min(16, config.playerCount * 3));
    const mineCount = config.taggerCount;
    const mineSet = new Set();
    while (mineSet.size < mineCount) {
      mineSet.add(Math.floor(Math.random() * totalTiles));
    }

    let turn = 0;
    const foundTaggers = [];
    const safeOpened = new Set();
    let finishTimer = null;

    function nextActivePlayer() {
      for (let i = 0; i < config.playerCount; i++) {
        const idx = (turn + i) % config.playerCount;
        const name = window.getPlayer(idx).label;
        if (!foundTaggers.includes(name)) {
          turn = idx;
          return name;
        }
      }
      return window.getPlayer(0).label;
    }

    let currentPlayer = nextActivePlayer();

    container.innerHTML = `
      <div class="turn-screen">
        <div id="mt-turn" class="player-badge">${currentPlayer} 차례</div>
        <div>
          <p id="mt-status" style="font-size:13px;color:#94A3B8;margin-bottom:14px;">
            숨겨진 지뢰 <strong style="color:#F43F5E">${mineCount}개</strong> · 돌아가며 하나씩 누르세요!
          </p>
          <div id="mine-grid" class="mine-grid"></div>
        </div>
        <div class="mini-log" id="mt-log"></div>
      </div>
    `;

    const grid = container.querySelector('#mine-grid');
    const turnEl = container.querySelector('#mt-turn');
    const statusEl = container.querySelector('#mt-status');
    const logEl = container.querySelector('#mt-log');

    for (let i = 0; i < totalTiles; i++) {
      const btn = document.createElement('button');
      btn.className = 'mine-tile';
      btn.textContent = '🦷';
      btn.addEventListener('click', () => {
        if (destroyed || foundTaggers.length >= mineCount) return;
        if (mineSet.has(i)) {
          btn.classList.add('boom');
          btn.textContent = '💣';
          foundTaggers.push(currentPlayer);
          FX.sfx.boom();
          logEl.innerHTML += `<span class="log-pill boom">💥 ${currentPlayer} 당첨!</span>`;

          if (foundTaggers.length >= mineCount) {
            statusEl.innerHTML = `<strong style="color:#F43F5E">모든 지뢰 폭발!! 술래 확정!</strong>`;
            FX.burstConfetti();
            finishTimer = setTimeout(() => {
              if (destroyed) return;
              const board = [];
              for (let p = 0; p < config.playerCount; p++) {
                const n = window.getPlayer(p).label;
                const isT = foundTaggers.includes(n);
                board.push({ name: n, detail: isT ? '💣 지뢰 폭발!' : '✅ 무사 생존', isTagger: isT });
              }
              onComplete({
                subtitle: '지뢰 이빨을 눌러버린 술래!',
                winners: foundTaggers.map(n => ({ name: n, detail: '💣 폭발' })),
                board,
              });
            }, 1100);
          } else {
            turn = (turn + 1) % config.playerCount;
            currentPlayer = nextActivePlayer();
            turnEl.textContent = `${currentPlayer} 차례`;
            const rem = mineCount - foundTaggers.length;
            statusEl.innerHTML = `남은 지뢰 <strong style="color:#F43F5E">${rem}개</strong> · 긴장하세요!`;
          }
        } else {
          btn.classList.add('safe');
          btn.textContent = '✓';
          safeOpened.add(i);
          FX.sfx.tap();
          turn = (turn + 1) % config.playerCount;
          currentPlayer = nextActivePlayer();
          turnEl.textContent = `🐊 ${currentPlayer} 차례`;
          const remainingTiles = totalTiles - safeOpened.size - foundTaggers.length;
          const remMines = mineCount - foundTaggers.length;
          const prob = Math.round((remMines / Math.max(1, remainingTiles)) * 100);
          statusEl.innerHTML = `안전! 다음 폭발 확률 <strong style="color:#F59E0B">${prob}%</strong>`;
        }
      });
      grid.appendChild(btn);
    }

    return () => {
      destroyed = true;
      if (finishTimer) clearTimeout(finishTimer);
    };
  }

  // ==================== 2. 대환장 레이스 ====================
  function chaosRace(container, config, onComplete) {
    let destroyed = false;
    let rafId = null;
    let finishTimer = null;
    let started = false;

    container.innerHTML = `
      <div class="stage-hud">
        <div id="race-banner" class="hud-pill">각자 동물을 확인하고 출발하세요! (꼴찌 ${config.taggerCount}명 술래)</div>
      </div>
      <canvas id="race-canvas" class="touch-canvas"></canvas>
      <div id="race-start-wrap" style="position:absolute;left:18px;right:18px;bottom:24px;display:flex;justify-content:center;z-index:10;">
        <button id="race-start-btn" class="action-pad go" style="height:74px;font-size:20px;">🏁 레이스 출발!!</button>
      </div>
    `;

    const canvas = container.querySelector('#race-canvas');
    const banner = container.querySelector('#race-banner');
    const startWrap = container.querySelector('#race-start-wrap');
    const startBtn = container.querySelector('#race-start-btn');
    const ctx = canvas.getContext('2d');

    function resize() {
      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize);

    const racers = Array.from({ length: config.playerCount }, (_, i) => {
      const p = window.getPlayer(i);
      return {
        name: p.name,
        fullName: p.label,
        icon: p.emoji,
        color: p.color,
        pos: 0, // 0..100
        vel: 9 + Math.random() * 4,
        effect: '',
        effectUntil: 0,
        finishedAt: null,
      };
    });

    let nextEventAt = 0;
    let lastTs = performance.now();
    let done = false;

    startBtn.addEventListener('click', () => {
      if (started) return;
      started = true;
      startWrap.style.display = 'none';
      lastTs = performance.now();
      nextEventAt = lastTs + 900;
      banner.textContent = `🏁 꼴찌 ${config.taggerCount}명이 술래! 레이스 출발!!`;
      FX.sfx.go();
    });

    function triggerChaos(now) {
      const target = racers[Math.floor(Math.random() * racers.length)];
      if (target.finishedAt) return;
      const roll = Math.random();
      if (roll < 0.42) {
        target.vel = 22 + Math.random() * 10;
        target.effect = '🔥터보!';
        target.effectUntil = now + 950;
        banner.textContent = `🔥 ${target.fullName} 슈퍼 터보 발동!!`;
        FX.sfx.zap(680);
      } else if (roll < 0.78) {
        target.vel = -4;
        target.effect = '🍌미끄덩!';
        target.effectUntil = now + 950;
        banner.textContent = `🍌 ${target.fullName} 바나나 밟고 미끄러짐!!`;
        FX.sfx.fail();
      } else {
        // 선두와 꼴찌 위치 스왑 역전!
        const active = racers.filter(r => !r.finishedAt).sort((a, b) => a.pos - b.pos);
        if (active.length >= 2) {
          const last = active[0];
          const first = active[active.length - 1];
          const tmp = last.pos;
          last.pos = first.pos - 1;
          first.pos = tmp;
          last.effect = '🌀역전!';
          first.effect = '😱추락!';
          last.effectUntil = first.effectUntil = now + 1100;
          banner.textContent = `🌀 대역전!! ${last.fullName} ↔ ${first.fullName} 위치 체인지!`;
          FX.sfx.pop();
        }
      }
    }

    function loop(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (started && !done && now >= nextEventAt) {
        triggerChaos(now);
        nextEventAt = now + 950 + Math.random() * 850;
      }

      let finishedCount = 0;
      if (started) {
        for (const r of racers) {
          if (r.finishedAt) {
            finishedCount++;
            continue;
          }
          if (now > r.effectUntil) {
            r.effect = '';
            r.vel += ((9.5 + Math.random() * 5.5) - r.vel) * dt * 2.5;
          }
          r.pos = Math.max(0, Math.min(100, r.pos + r.vel * dt));
          if (r.pos >= 100) {
            r.finishedAt = now;
            finishedCount++;
            FX.sfx.tick(780);
          }
        }
      }

      // 결승선에 (N - K)명이 통과하면 즉시 남은 K명이 꼴찌 술래 확정!
      if (started && !done && finishedCount >= config.playerCount - config.taggerCount) {
        done = true;
        const ranked = [...racers].sort((a, b) => {
          if (a.finishedAt && b.finishedAt) return a.finishedAt - b.finishedAt;
          if (a.finishedAt) return -1;
          if (b.finishedAt) return 1;
          return b.pos - a.pos;
        });
        const losers = ranked.slice(ranked.length - config.taggerCount);
        const loserSet = new Set(losers.map(r => r.fullName));
        banner.textContent = `💀 꼴찌 확정: ${losers.map(l => l.fullName).join(', ')}!`;
        FX.sfx.boom();
        FX.burstConfetti();

        finishTimer = setTimeout(() => {
          if (destroyed) return;
          onComplete({
            subtitle: '대환장 레이스 꼴찌 술래 당첨!',
            winners: losers.map(r => ({ name: r.fullName, detail: '꼴찌!' })),
            board: ranked.map((r, idx) => ({
              name: `${idx + 1}등 · ${r.fullName}`,
              detail: loserSet.has(r.fullName) ? '💀 술래!' : '🏁 완주',
              isTagger: loserSet.has(r.fullName),
            })),
          });
        }, 1400);
      }

      // 캔버스 그리기
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      const topPad = 76;
      const bottomPad = started ? 24 : 114;
      const laneH = (h - topPad - bottomPad) / racers.length;
      const startX = 62;
      const finishX = w - 34;

      // 결승선 체크무늬
      ctx.save();
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.75)';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.moveTo(finishX, topPad - 10);
      ctx.lineTo(finishX, h - bottomPad + 10);
      ctx.stroke();
      ctx.restore();

      racers.forEach((r, i) => {
        const cy = topPad + laneH * i + laneH / 2;
        // 트랙 라인
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(startX, cy);
        ctx.lineTo(finishX, cy);
        ctx.stroke();

        // 왼쪽 번호
        ctx.fillStyle = r.color;
        ctx.font = '800 12px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(r.name, 12, cy);

        // 진행 바
        const rx = startX + ((finishX - startX) * r.pos) / 100;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(startX, cy);
        ctx.lineTo(rx, cy);
        ctx.stroke();

        // 캐릭터 아이콘
        ctx.font = '24px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(r.icon, rx, cy);

        if (r.effect) {
          ctx.fillStyle = '#F8FAFC';
          ctx.font = '800 11px sans-serif';
          ctx.fillText(r.effect, rx, cy - 20);
        }
      });

      rafId = requestAnimationFrame(loop);
    }

    rafId = requestAnimationFrame(loop);

    return () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (finishTimer) clearTimeout(finishTimer);
      window.removeEventListener('resize', resize);
    };
  }

  // ==================== 3. 네온 룰렛 ====================
  function neonRoulette(container, config, onComplete) {
    let destroyed = false;
    let rafId = null;
    let finishTimer = null;

    let remaining = Array.from({ length: config.playerCount }, (_, i) => {
      const p = window.getPlayer(i);
      return {
        name: p.label,
        short: `${p.emoji} ${p.name}`,
        color: p.color,
      };
    });
    const picked = [];

    container.innerHTML = `
      <div class="turn-screen" style="justify-content:space-evenly;">
        <div id="rl-badge" class="player-badge">🎡 술래 ${config.taggerCount}명 추첨 (0/${config.taggerCount})</div>
        <canvas id="rl-canvas" width="300" height="300" style="width:290px;height:290px;"></canvas>
        <button id="rl-btn" class="action-pad" style="height:76px;font-size:19px;">룰렛 돌리기! ⚡</button>
        <div class="mini-log" id="rl-log"></div>
      </div>
    `;

    const canvas = container.querySelector('#rl-canvas');
    const ctx = canvas.getContext('2d');
    const badge = container.querySelector('#rl-badge');
    const btn = container.querySelector('#rl-btn');
    const log = container.querySelector('#rl-log');

    let angle = 0;
    let velocity = 0;
    let spinning = false;
    let lastSliceIdx = -1;

    function drawWheel() {
      const size = 300;
      const cx = size / 2;
      const cy = size / 2;
      const r = 130;
      ctx.clearRect(0, 0, size, size);

      const n = remaining.length;
      const slice = (Math.PI * 2) / n;

      for (let i = 0; i < n; i++) {
        const a0 = angle + i * slice;
        const a1 = a0 + slice;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, a0, a1);
        ctx.closePath();
        ctx.fillStyle = remaining[i].color;
        ctx.fill();
        ctx.strokeStyle = '#080B14';
        ctx.lineWidth = 3;
        ctx.stroke();

        // 텍스트
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(a0 + slice / 2);
        ctx.fillStyle = '#080B14';
        ctx.font = '900 16px sans-serif';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        ctx.fillText(remaining[i].short, r - 18, 0);
        ctx.restore();
      }

      // 중앙 캡
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fillStyle = '#080B14';
      ctx.fill();
      ctx.strokeStyle = '#22D3EE';
      ctx.lineWidth = 3;
      ctx.stroke();

      // 상단 포인터 (12시 방향 = -PI/2)
      ctx.beginPath();
      ctx.moveTo(cx, 6);
      ctx.lineTo(cx - 12, 26);
      ctx.lineTo(cx + 12, 26);
      ctx.closePath();
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
    }

    function getPointerIndex() {
      const n = remaining.length;
      const slice = (Math.PI * 2) / n;
      const norm = ((-Math.PI / 2 - angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      return Math.floor(norm / slice) % n;
    }

    function animate() {
      if (destroyed) return;
      if (spinning) {
        angle += velocity;
        velocity *= 0.985;

        const curIdx = getPointerIndex();
        if (curIdx !== lastSliceIdx) {
          lastSliceIdx = curIdx;
          FX.sfx.tick(520 + Math.min(350, velocity * 900));
        }

        if (velocity < 0.0025) {
          spinning = false;
          const winIdx = getPointerIndex();
          const chosen = remaining[winIdx];
          picked.push(chosen.name);
          FX.sfx.boom();
          log.innerHTML += `<span class="log-pill boom">🎯 ${chosen.name}</span>`;
          badge.textContent = `🎡 술래 ${config.taggerCount}명 추첨 (${picked.length}/${config.taggerCount})`;

          if (picked.length >= config.taggerCount) {
            btn.disabled = true;
            btn.textContent = '추첨 완료! 💀';
            FX.burstConfetti();
            finishTimer = setTimeout(() => {
              if (destroyed) return;
              const board = Array.from({ length: config.playerCount }, (_, i) => {
                const name = window.getPlayer(i).label;
                const isT = picked.includes(name);
                return { name, detail: isT ? '🎯 룰렛 당첨!' : '✅ 통과', isTagger: isT };
              });
              onComplete({
                subtitle: '네온 룰렛의 선택을 받은 술래!',
                winners: picked.map(n => ({ name: n, detail: '🎡 당첨' })),
                board,
              });
            }, 950);
          } else {
            remaining.splice(winIdx, 1);
            btn.disabled = false;
            btn.textContent = `다음 술래 돌리기 (${picked.length + 1}/${config.taggerCount}) ⚡`;
          }
        }
      }
      drawWheel();
      rafId = requestAnimationFrame(animate);
    }

    btn.addEventListener('click', () => {
      if (spinning || picked.length >= config.taggerCount) return;
      spinning = true;
      velocity = 0.34 + Math.random() * 0.22;
      btn.disabled = true;
      btn.textContent = '돌아가는 중... 🌀';
      FX.sfx.go();
    });

    drawWheel();
    rafId = requestAnimationFrame(animate);

    return () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (finishTimer) clearTimeout(finishTimer);
    };
  }

  // ==================== 4. 컵에 물따르기 (표면장력 스릴) ====================
  function waterCup(container, config, onComplete) {
    let destroyed = false;
    let rafId = null;
    let finishTimer = null;

    let turn = 0;
    const losers = [];
    let level = 0; // 0..overflowLimit
    let overflowLimit = 98 + Math.random() * 9; // 98~107% 랜덤 표면장력 한계!
    let pouring = false;
    let pouredThisTurn = 0;
    let spilled = false;
    let lastTs = performance.now();
    let lastSoundTs = 0;
    const drops = [];
    const splashParticles = [];

    function nextActivePlayer() {
      for (let i = 0; i < config.playerCount; i++) {
        const idx = (turn + i) % config.playerCount;
        const name = window.getPlayer(idx).label;
        if (!losers.includes(name)) {
          turn = idx;
          return name;
        }
      }
      return window.getPlayer(0).label;
    }

    let currentPlayer = nextActivePlayer();

    container.innerHTML = `
      <div class="turn-screen" style="padding:14px 16px 20px;gap:8px;">
        <div id="wc-turn" class="player-badge">${currentPlayer} 차례</div>
        <div id="wc-status" style="font-size:12px;color:#94A3B8;">버튼을 눌러 물을 따르세요! 조금이라도 따르고 떼면 다음 차례 · 넘치면 탈락!</div>
        <canvas id="wc-canvas" width="280" height="310" style="width:260px;height:290px;max-height:46vh;touch-action:none;"></canvas>
        <div style="width:100%;max-width:340px;display:flex;flex-direction:column;gap:8px;">
          <button id="wc-btn" class="action-pad" style="height:88px;font-size:20px;">🚰 꾹 눌러서 물 따르기</button>
          <div class="mini-log" id="wc-log"></div>
        </div>
      </div>
    `;

    const canvas = container.querySelector('#wc-canvas');
    const ctx = canvas.getContext('2d');
    const turnEl = container.querySelector('#wc-turn');
    const statusEl = container.querySelector('#wc-status');
    const btn = container.querySelector('#wc-btn');
    const logEl = container.querySelector('#wc-log');

    function startPour(e) {
      if (destroyed || spilled) return;
      if (e) e.preventDefault();
      pouring = true;
      pouredThisTurn = 0;
      lastTs = performance.now();
      btn.classList.add('danger');
      btn.textContent = '🌊 물 나오는 중... (손 떼면 멈춤)';
      FX.pulse(18, 110);
    }

    function stopPour(e) {
      if (!pouring || spilled) return;
      if (e) e.preventDefault();
      pouring = false;
      btn.classList.remove('danger');

      // 아주 살짝 탭해도 최소 한 방울은 따라지도록 보정
      if (pouredThisTurn <= 0) {
        level += 0.6;
        pouredThisTurn = 0.6;
        if (level >= overflowLimit) {
          triggerSpill();
          return;
        }
      }

      // 조금이라도 따라졌으면 즉시 다음 차례!
      FX.sfx.pop();
      turn = (turn + 1) % config.playerCount;
      currentPlayer = nextActivePlayer();
      turnEl.textContent = `${currentPlayer} 차례`;
      const pctView = Math.min(100, Math.round(level));
      statusEl.innerHTML = pctView >= 85
        ? `<strong style="color:#F43F5E">⚠️ 수위 ${pctView}%! 한 방울만 더 들어가도 넘칠 듯!!</strong>`
        : `현재 수위 <strong style="color:#22D3EE">${pctView}%</strong> · ${currentPlayer} 차례입니다!`;
      btn.textContent = '🚰 꾹 눌러서 물 따르기';
    }

    function triggerSpill() {
      spilled = true;
      pouring = false;
      btn.classList.remove('danger');
      btn.disabled = true;
      losers.push(currentPlayer);
      FX.sfx.boom();
      logEl.innerHTML += `<span class="log-pill boom">🌊 ${currentPlayer} 넘침!</span>`;

      for (let i = 0; i < 36; i++) {
        splashParticles.push({
          x: 140 + (Math.random() - 0.5) * 110,
          y: 112,
          vx: (Math.random() - 0.5) * 8,
          vy: -2 - Math.random() * 5,
          r: 3 + Math.random() * 4,
          life: 1,
        });
      }

      if (losers.length >= config.taggerCount) {
        statusEl.innerHTML = `<strong style="color:#F43F5E">🌊 콸콸콸!! ${currentPlayer} 컵을 넘치게 했습니다!!</strong>`;
        btn.textContent = '술래 확정!! 💀';
        FX.burstConfetti();
        finishTimer = setTimeout(() => {
          if (destroyed) return;
          const board = Array.from({ length: config.playerCount }, (_, i) => {
            const name = window.getPlayer(i).label;
            const isT = losers.includes(name);
            return { name, detail: isT ? '🌊 물 넘침!' : '✅ 아슬아슬 생존', isTagger: isT };
          });
          onComplete({
            subtitle: '물을 넘치게 한 술래 당첨!',
            winners: losers.map(n => ({ name: n, detail: '🌊 물 넘침' })),
            board,
          });
        }, 1250);
      } else {
        const rem = config.taggerCount - losers.length;
        statusEl.innerHTML = `<strong style="color:#F43F5E">🌊 ${currentPlayer} 당첨! 새 컵으로 남은 ${rem}명 계속 진행!</strong>`;
        btn.textContent = '새 컵 준비 중...';
        finishTimer = setTimeout(() => {
          if (destroyed) return;
          level = 0;
          overflowLimit = 98 + Math.random() * 9;
          spilled = false;
          btn.disabled = false;
          turn = (turn + 1) % config.playerCount;
          currentPlayer = nextActivePlayer();
          turnEl.textContent = `${currentPlayer} 차례`;
          statusEl.textContent = `새 컵! 남은 술래 ${rem}명 · 꾹 눌러 물을 따르세요!`;
          btn.textContent = '🚰 꾹 눌러서 물 따르기';
        }, 1400);
      }
    }

    btn.addEventListener('touchstart', startPour, { passive: false });
    btn.addEventListener('touchend', stopPour, { passive: false });
    btn.addEventListener('touchcancel', stopPour, { passive: false });
    btn.addEventListener('mousedown', startPour);
    window.addEventListener('mouseup', stopPour);

    function draw(now) {
      if (destroyed) return;
      const dt = Math.min(0.05, (now - lastTs) / 1000);
      lastTs = now;

      if (pouring && !spilled) {
        // 수위가 높을수록 살짝 긴장감 있게 미세 변동
        const rate = 24 + (level > 75 ? 4 : 0);
        const delta = rate * dt;
        level += delta;
        pouredThisTurn += delta;

        if (now - lastSoundTs > 85) {
          lastSoundTs = now;
          FX.sfx.tick(260 + Math.min(600, level * 5.2));
        }

        if (Math.random() < 0.6) {
          drops.push({ x: 140 + (Math.random() - 0.5) * 6, y: 54, vy: 5 + Math.random() * 3 });
        }

        if (level >= overflowLimit) {
          triggerSpill();
        }
      }

      ctx.clearRect(0, 0, 280, 310);

      // 1. 수도꼭지
      ctx.fillStyle = '#475569';
      ctx.fillRect(108, 12, 46, 18);
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(130, 26, 20, 24);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(126, 46, 28, 8);

      // 2. 물줄기
      if (pouring && !spilled) {
        const cupBottom = 282;
        const cupTop = 112;
        const waterY = cupBottom - Math.min(1, level / 100) * (cupBottom - cupTop);
        const grad = ctx.createLinearGradient(140, 54, 140, waterY);
        grad.addColorStop(0, '#67E8F9');
        grad.addColorStop(1, '#06B6D4');
        ctx.fillStyle = grad;
        const wobble = Math.sin(now / 40) * 1.6;
        ctx.fillRect(135 + wobble, 54, 10, Math.max(0, waterY - 54));
      }

      // 3. 컵 내부 물 (clip)
      const cupTop = 112;
      const cupBottom = 282;
      const cupH = cupBottom - cupTop;
      const fillRatio = Math.min(1.06, level / 100);
      const waterY = cupBottom - Math.min(1.0, fillRatio) * cupH;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(74, cupTop);
      ctx.lineTo(88, cupBottom);
      ctx.lineTo(192, cupBottom);
      ctx.lineTo(206, cupTop);
      ctx.closePath();
      ctx.clip();

      if (level > 0) {
        const wGrad = ctx.createLinearGradient(0, waterY, 0, cupBottom);
        wGrad.addColorStop(0, spilled ? '#F43F5E' : '#22D3EE');
        wGrad.addColorStop(1, spilled ? '#9F1239' : '#0284C7');
        ctx.fillStyle = wGrad;
        ctx.beginPath();
        ctx.moveTo(65, cupBottom + 4);
        for (let x = 65; x <= 215; x += 10) {
          const amp = pouring ? 3.5 : 1.2;
          const wy = waterY + Math.sin(x * 0.08 + now / 110) * amp;
          ctx.lineTo(x, wy);
        }
        ctx.lineTo(215, cupBottom + 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // 4. 표면장력 볼록 돔 (98% 이상일 때 컵 위로 볼록!)
      if (level > 96 && !spilled) {
        const domeH = Math.min(14, (level - 96) * 1.8);
        ctx.save();
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.moveTo(75, cupTop + 1);
        ctx.quadraticCurveTo(140, cupTop - domeH, 205, cupTop + 1);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 5. 유리컵 외곽선
      ctx.save();
      ctx.strokeStyle = spilled ? '#F43F5E' : 'rgba(226, 232, 240, 0.78)';
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(74, cupTop);
      ctx.lineTo(88, cupBottom);
      ctx.lineTo(192, cupBottom);
      ctx.lineTo(206, cupTop);
      ctx.stroke();

      // 눈금선 (25%, 50%, 75%)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.5;
      [0.25, 0.5, 0.75].forEach(r => {
        const y = cupBottom - r * cupH;
        ctx.beginPath();
        ctx.moveTo(96, y);
        ctx.lineTo(112, y);
        ctx.stroke();
      });

      // 수위 텍스트
      ctx.fillStyle = '#F8FAFC';
      ctx.font = '900 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(spilled ? 'OVERFLOW!' : `${Math.min(100, Math.floor(level))}%`, 140, 210);
      ctx.restore();

      // 6. 넘침 물방울 파티클
      for (let i = splashParticles.length - 1; i >= 0; i--) {
        const p = splashParticles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.32;
        p.life -= 0.025;
        if (p.life <= 0) {
          splashParticles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = p.life;
        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      rafId = requestAnimationFrame(draw);
    }

    rafId = requestAnimationFrame(draw);

    return () => {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (finishTimer) clearTimeout(finishTimer);
      window.removeEventListener('mouseup', stopPour);
    };
  }

  return {
    'mine-teeth': mineTeeth,
    'chaos-race': chaosRace,
    'neon-roulette': neonRoulette,
    'water-cup': waterCup,
  };
})();
