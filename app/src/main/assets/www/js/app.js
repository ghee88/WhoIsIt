// WhoIsIt 메인 컨트롤러: 홈 설정, 랜덤 슬롯 룰렛, 8종 미니게임 라우팅, 결과 화면
window.WhoIsItApp = (() => {
  const GAMES = [
    {
      id: 'finger-survival',
      name: '핑거 서바이벌',
      emoji: '🖐️',
      tag: '멀티터치',
      tagClass: 'tag-touch',
      desc: '손가락 올리면 즉시 스포트라이트! 3초 카운트 후 바로 당첨',
    },
    {
      id: 'shock-bomb',
      name: '폭탄 떠넘기기',
      emoji: '💣',
      tag: '멀티터치',
      tagClass: 'tag-touch',
      desc: '폭탄 붙은 손가락을 남에게 부딪혀 떠넘기는 손가락 술래잡기!',
    },
    {
      id: 'blind-5sec',
      name: '블라인드 5.00초',
      emoji: '⏱️',
      tag: '타이밍',
      tagClass: 'tag-timing',
      desc: '3초 뒤 숫자 숨김! 5.00초 오차가 가장 큰 술래',
    },
    {
      id: 'blind-chicken',
      name: '블라인드 치킨',
      emoji: '🐔',
      tag: '타이밍',
      tagClass: 'tag-timing',
      desc: '68% 뒤 블라인드! 100% 넘기면 폭발, 겁쟁이도 술래',
    },
    {
      id: 'green-light',
      name: '초록불 반응속도',
      emoji: '🚦',
      tag: '순발력',
      tagClass: 'tag-timing',
      desc: '초록불에 바로 탭! 부정출발·꼴찌가 술래',
    },
    {
      id: 'mine-teeth',
      name: '지뢰 이빨',
      emoji: '🐊',
      tag: '복불복',
      tagClass: 'tag-luck',
      desc: '돌아가며 이빨 누르기! 지뢰를 터뜨린 술래',
    },
    {
      id: 'chaos-race',
      name: '대환장 레이스',
      emoji: '🏁',
      tag: '복불복',
      tagClass: 'tag-luck',
      desc: '터보·바나나·위치교환 대역전 경주! 꼴찌가 술래',
    },
    {
      id: 'neon-roulette',
      name: '네온 룰렛',
      emoji: '🎡',
      tag: '복불복',
      tagClass: 'tag-luck',
      desc: '고속 스핀과 슬로우모션으로 운명의 술래 추첨',
    },
    {
      id: 'water-cup',
      name: '컵에 물따르기',
      emoji: '🚰',
      tag: '복불복',
      tagClass: 'tag-luck',
      desc: '수도꼭지로 물 채우기! 컵을 넘치게 한 사람이 술래',
    },
    {
      id: 'digit-multiply',
      name: '소수점 곱하기',
      emoji: '✖️',
      tag: '타이밍',
      tagClass: 'tag-timing',
      desc: '초시계 2번 멈춰 소수점 둘째자리 곱! 최저점이 술래',
    },
  ];

  const REGISTRY = {
    ...window.MultitouchGames,
    ...window.TimingGames,
    ...window.LuckGames,
  };

  let playerCount = parseInt(localStorage.getItem('whoisit_players') || '4', 10);
  let taggerCount = parseInt(localStorage.getItem('whoisit_taggers') || '1', 10);
  const POOL_VER = 'v0.5';
  let enabledIds = new Set(
    localStorage.getItem('whoisit_pool_ver') === POOL_VER
      ? JSON.parse(localStorage.getItem('whoisit_pool') || JSON.stringify(GAMES.map(g => g.id)))
      : GAMES.map(g => g.id)
  );
  if (enabledIds.size === 0) enabledIds = new Set(GAMES.map(g => g.id));
  localStorage.setItem('whoisit_pool_ver', POOL_VER);

  let activeGameId = null;
  let cleanupCurrent = null;
  let currentScreen = 'home';

  const screenHome = document.getElementById('screen-home');
  const screenGame = document.getElementById('screen-game');
  const gameGrid = document.getElementById('game-grid');
  const gameMount = document.getElementById('game-mount');
  const overlayRoulette = document.getElementById('overlay-roulette');
  const overlayResult = document.getElementById('overlay-result');

  function saveState() {
    localStorage.setItem('whoisit_players', String(playerCount));
    localStorage.setItem('whoisit_taggers', String(taggerCount));
    localStorage.setItem('whoisit_pool', JSON.stringify(Array.from(enabledIds)));
  }

  function updateSteppers() {
    if (taggerCount >= playerCount) taggerCount = Math.max(1, playerCount - 1);
    document.getElementById('val-players').textContent = String(playerCount);
    document.getElementById('val-taggers').textContent = String(taggerCount);
    document.getElementById('random-pool-summary').textContent =
      `선택된 ${enabledIds.size}개 게임 중 랜덤 출격`;
    const badge = document.getElementById('accordion-count');
    if (badge) badge.textContent = `${enabledIds.size} / ${GAMES.length}`;
    saveState();
  }

  function renderGameGrid() {
    gameGrid.innerHTML = GAMES.map(g => {
      const on = enabledIds.has(g.id);
      return `
        <div class="game-card ${on ? '' : 'disabled-pool'}" data-game-id="${g.id}">
          <button class="pool-toggle ${on ? 'on' : ''}" data-toggle-id="${g.id}" aria-label="랜덤 포함 토글"></button>
          <div class="card-top">
            <div class="card-emoji">${g.emoji}</div>
          </div>
          <div>
            <span class="card-tag ${g.tagClass}">${g.tag}</span>
          </div>
          <div class="card-name">${g.name}</div>
          <div class="card-desc">${g.desc}</div>
        </div>
      `;
    }).join('');

    gameGrid.querySelectorAll('.pool-toggle').forEach(btn => {
      btn.addEventListener('click', e => {
        e.stopPropagation();
        const id = btn.dataset.toggleId;
        if (enabledIds.has(id)) {
          if (enabledIds.size === 1) {
            FX.sfx.fail();
            return;
          }
          enabledIds.delete(id);
        } else {
          enabledIds.add(id);
        }
        FX.sfx.tap();
        updateSteppers();
        renderGameGrid();
      });
    });

    gameGrid.querySelectorAll('.game-card').forEach(card => {
      card.addEventListener('click', () => {
        FX.sfx.tap();
        launchGame(card.dataset.gameId);
      });
    });
  }

  function startRandomRoulette() {
    const pool = GAMES.filter(g => enabledIds.has(g.id));
    if (pool.length === 0) return;

    const chosen = pool[Math.floor(Math.random() * pool.length)];
    overlayResult.classList.add('hidden');
    overlayRoulette.classList.remove('hidden');

    const emojiEl = document.getElementById('roulette-emoji');
    const nameEl = document.getElementById('roulette-name');
    const descEl = document.getElementById('roulette-desc');

    let step = 0;
    const total = 12;
    function spin() {
      const item = step < total - 1 ? pool[step % pool.length] : chosen;
      emojiEl.textContent = item.emoji;
      nameEl.textContent = item.name;
      descEl.textContent = step < total - 1 ? '랜덤 매칭 중...' : item.desc;
      FX.sfx.tick(420 + step * 35);
      step++;
      if (step < total) {
        setTimeout(spin, 65 + step * 14);
      } else {
        FX.sfx.go();
        setTimeout(() => {
          overlayRoulette.classList.add('hidden');
          launchGame(chosen.id);
        }, 650);
      }
    }
    spin();
  }

  function launchGame(gameId) {
    const meta = GAMES.find(g => g.id === gameId);
    const runner = REGISTRY[gameId];
    if (!meta || !runner) return;

    if (cleanupCurrent) {
      cleanupCurrent();
      cleanupCurrent = null;
    }

    activeGameId = gameId;
    currentScreen = 'game';
    overlayResult.classList.add('hidden');
    screenHome.classList.remove('active');
    screenGame.classList.add('active');

    document.getElementById('stage-title').textContent = `${meta.emoji} ${meta.name}`;
    document.getElementById('stage-meta').textContent =
      meta.tag === '멀티터치'
        ? `손가락 자동 감지 · 술래 ${taggerCount}명`
        : `${playerCount}명 참여 · 술래 ${taggerCount}명`;

    gameMount.innerHTML = '';
    cleanupCurrent = runner(
      gameMount,
      { playerCount, taggerCount },
      result => showResult(result)
    );
  }

  function showResult(result) {
    document.getElementById('result-subtitle').textContent = result.subtitle || '오늘의 술래 당첨!';
    document.getElementById('result-winners').innerHTML = (result.winners || [])
      .map(w => `<div class="winner-chip">${w.name}</div>`)
      .join('');
    document.getElementById('result-board').innerHTML = (result.board || [])
      .map(b => `
        <div class="board-row ${b.isTagger ? 'is-tagger' : ''}">
          <span>${b.name}</span>
          <span>${b.detail}</span>
        </div>
      `)
      .join('');
    overlayResult.classList.remove('hidden');
  }

  function goHome() {
    if (cleanupCurrent) {
      cleanupCurrent();
      cleanupCurrent = null;
    }
    activeGameId = null;
    currentScreen = 'home';
    overlayResult.classList.add('hidden');
    overlayRoulette.classList.add('hidden');
    screenGame.classList.remove('active');
    screenHome.classList.add('active');
  }

  function handleBack() {
    if (!overlayResult.classList.contains('hidden')) {
      goHome();
      return true;
    }
    if (currentScreen === 'game') {
      goHome();
      return true;
    }
    return false;
  }

  // 이벤트 바인딩
  document.getElementById('btn-players-minus').addEventListener('click', () => {
    if (playerCount > 2) { playerCount--; FX.sfx.tap(); updateSteppers(); }
  });
  document.getElementById('btn-players-plus').addEventListener('click', () => {
    if (playerCount < 10) { playerCount++; FX.sfx.tap(); updateSteppers(); }
  });
  document.getElementById('btn-taggers-minus').addEventListener('click', () => {
    if (taggerCount > 1) { taggerCount--; FX.sfx.tap(); updateSteppers(); }
  });
  document.getElementById('btn-taggers-plus').addEventListener('click', () => {
    if (taggerCount < playerCount - 1) { taggerCount++; FX.sfx.tap(); updateSteppers(); }
  });

  document.getElementById('btn-random-start').addEventListener('click', () => {
    FX.sfx.tap();
    startRandomRoulette();
  });

  document.getElementById('btn-toggle-all').addEventListener('click', () => {
    enabledIds = new Set(GAMES.map(g => g.id));
    FX.sfx.tap();
    updateSteppers();
    renderGameGrid();
  });

  const btnAccordion = document.getElementById('btn-games-accordion');
  const gamesDrawer = document.getElementById('games-drawer');
  if (btnAccordion && gamesDrawer) {
    btnAccordion.addEventListener('click', () => {
      const willOpen = gamesDrawer.classList.contains('hidden');
      gamesDrawer.classList.toggle('hidden', !willOpen);
      btnAccordion.classList.toggle('open', willOpen);
      btnAccordion.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      FX.sfx.tap();
    });
  }

  const btnSound = document.getElementById('btn-sound');
  const btnHaptic = document.getElementById('btn-haptic');
  function syncHeaderBtns() {
    btnSound.textContent = FX.isSoundOn() ? '🔊' : '🔇';
    btnSound.classList.toggle('off', !FX.isSoundOn());
    btnHaptic.classList.toggle('off', !FX.isHapticOn());
  }
  btnSound.addEventListener('click', () => { FX.toggleSound(); syncHeaderBtns(); });
  btnHaptic.addEventListener('click', () => { FX.toggleHaptic(); syncHeaderBtns(); });

  document.getElementById('btn-game-back').addEventListener('click', () => { FX.sfx.tap(); goHome(); });
  document.getElementById('btn-game-retry').addEventListener('click', () => {
    FX.sfx.tap();
    if (activeGameId) launchGame(activeGameId);
  });
  document.getElementById('btn-result-again').addEventListener('click', () => {
    FX.sfx.tap();
    if (activeGameId) launchGame(activeGameId);
  });
  document.getElementById('btn-result-random').addEventListener('click', () => {
    FX.sfx.tap();
    startRandomRoulette();
  });
  document.getElementById('btn-result-home').addEventListener('click', () => {
    FX.sfx.tap();
    goHome();
  });

  syncHeaderBtns();
  updateSteppers();
  renderGameGrid();

  return { handleBack, goHome, launchGame };
})();
