// app.js - 홀짝 맞추기
(() => {
  'use strict';

  /*** 상태 ***/
  const state = {
    coins: 100,
    bet: 0,
    streak: 0,
    high: 100,
    sound: true,
    history: []
  };

  const el = (sel) => document.querySelector(sel);
  const coinsEl = el('#coins');
  const streakEl = el('#streak');
  const highEl = el('#high');
  const betFill = el('#betFill');
  const betValue = el('#betValue');
  const verdictEl = el('#verdict');
  const drawnEl = el('#drawn');
  const historyList = el('#historyList');
  const srLive = el('#srLive');
  const soundToggle = el('#soundToggle');

  /*** 저장/불러오기 ***/
  const save = () => localStorage.setItem('holjjak', JSON.stringify({
    coins: state.coins,
    high: state.high,
    sound: state.sound
  }));
  const load = () => {
    try{
      const raw = localStorage.getItem('holjjak');
      if(!raw) return;
      const data = JSON.parse(raw);
      if(typeof data.coins === 'number') state.coins = data.coins;
      if(typeof data.high === 'number') state.high = data.high;
      if(typeof data.sound === 'boolean') state.sound = data.sound;
    }catch(e){ /* ignore */ }
  };

  /*** 사운드 (WebAudio, 외부파일 없이) ***/
  let audioCtx = null;
  function playBeep(freq=440, dur=0.08, type='sine', volume=0.05){
    if(!state.sound) return;
    if(!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.value = volume;
    o.connect(g); g.connect(audioCtx.destination);
    o.start();
    setTimeout(()=>{ o.stop(); }, dur*1000);
  }
  function playWin(){ playBeep(880, .09, 'triangle', .06); setTimeout(()=>playBeep(1320, .09, 'triangle', .05), 90); }
  function playLose(){ playBeep(220, .12, 'sawtooth', .06); }

  /*** 렌더 ***/
  function render(){
    coinsEl.textContent = state.coins;
    streakEl.textContent = state.streak;
    highEl.textContent = state.high;
    betValue.textContent = state.bet;
    betFill.style.width = Math.min(100, (state.bet / Math.max(1, state.coins + state.bet)) * 100) + '%';
    soundToggle.checked = state.sound;

    historyList.innerHTML = '';
    state.history.slice(-10).reverse().forEach(item => {
      const li = document.createElement('li');
      li.innerHTML = `<strong>${item.round}회</strong> · ${item.num} → <b>${item.kind === 'odd' ? '홀' : '짝'}</b> · ${item.win ? '✅ 승' : '❌ 패'} · 코인 ${item.delta>0?'+':''}${item.delta}`;
      historyList.appendChild(li);
    });
  }

  /*** 유틸 ***/
  function announce(msg){
    srLive.textContent = '';
    setTimeout(() => srLive.textContent = msg, 10);
  }

  function resetGame(){
    state.coins = 100;
    state.bet = 0;
    state.streak = 0;
    state.high = Math.max(state.high, state.coins);
    state.history = [];
    drawnEl.textContent = '?';
    verdictEl.textContent = '결과 대기';
    announce('게임이 초기화되었습니다.');
    save(); render();
  }

  function addBet(n){
    n = Math.max(0, Math.min(n, 9999));
    const maxBet = state.coins; // 보유 코인 이상 베팅 불가
    state.bet = Math.max(0, Math.min(state.bet + n, maxBet));
    render();
  }

  function clearBet(){ state.bet = 0; render(); }

  function draw(){
    // 1~100 사이 정수 추첨
    return 1 + Math.floor(Math.random()*100);
  }

  let round = 0;
  function play(guess){ // guess: 'odd' | 'even'
    if(state.bet <= 0){
      announce('베팅 후 플레이하세요.');
      verdictEl.textContent = '먼저 베팅을 선택하세요.';
      return;
    }
    if(state.coins <= 0){
      verdictEl.textContent = '코인이 없습니다. 초기화를 눌러주세요.';
      announce('코인이 없습니다. 초기화가 필요합니다.');
      return;
    }

    round += 1;
    const num = draw();
    const kind = (num % 2 === 0) ? 'even' : 'odd';
    const win = (guess === kind);
    let delta = win ? state.bet : -state.bet;
    state.coins += delta;
    state.streak = win ? state.streak + 1 : 0;
    state.high = Math.max(state.high, state.coins);

    // 결과 표시
    drawnEl.textContent = String(num);
    verdictEl.innerHTML = win
      ? `정답! <b>${kind==='odd'?'홀':'짝'}</b> — 코인 <b>+${state.bet}</b>`
      : `아쉽어요! <b>${kind==='odd'?'홀':'짝'}</b> — 코인 <b>-${state.bet}</b>`;

    // 사운드
    if(win) playWin(); else playLose();

    // 히스토리
    state.history.push({ round, num, kind, win, delta });

    // 베팅 자동 초기화(과도한 연패 방지)
    state.bet = Math.min(state.bet, state.coins);

    save(); render();

    if(state.coins <= 0){
      announce('게임 종료. 코인이 0입니다.');
      verdictEl.textContent += ' · 코인이 0입니다. 초기화를 눌러 재도전!';
    }
  }

  /*** 이벤트 바인딩 ***/
  function bind(){
    // 베팅 칩
    document.querySelectorAll('.chip[data-bet]').forEach(btn => {
      btn.addEventListener('click', () => {
        const val = Number(btn.getAttribute('data-bet'));
        addBet(val);
        announce(`베팅 ${val} 추가`);
      });
    });
    el('#clearBet').addEventListener('click', clearBet);

    // 플레이
    el('#btnOdd').addEventListener('click', () => play('odd'));
    el('#btnEven').addEventListener('click', () => play('even'));

    // 키보드 단축키
    window.addEventListener('keydown', (e) => {
      if(e.key.toLowerCase() === 'h' || e.key === 'ArrowLeft') play('odd');
      if(e.key.toLowerCase() === 'j' || e.key === 'ArrowRight') play('even');
      if(e.key.toLowerCase() === 'r') resetGame();
    });

    // 초기화
    el('#btnReset').addEventListener('click', resetGame);

    // 사운드 토글
    soundToggle.addEventListener('change', () => {
      state.sound = soundToggle.checked;
      save(); render();
      announce(`효과음 ${state.sound ? '켜짐' : '꺼짐'}`);
    });
  }

  /*** 초기화 ***/
  function init(){
    load();
    render();
    bind();
  }

  init();
})();
