/* 主題：首頁主視覺與頁首導覽（在 app.js 之後執行；首頁每次重繪後再套一次） */
(function () {
  const { R, tools } = window.Core;
  const diffs = window.DIFFS ? Object.values(window.DIFFS.tools).reduce((s, a) => s + a.length, 0) : 0;

  const hdr = document.querySelector('.site-header');
  const nav = document.createElement('nav');
  nav.className = 'top-nav';
  nav.innerHTML = '<a href="#">工具一覽</a><button type="button" data-go="diff">與原版差異</button>';
  hdr.insertBefore(nav, hdr.querySelector('.year-badge'));
  nav.querySelector('[data-go]').onclick = () => {
    const go = () => { const el = document.querySelector('.diff-home'); if (el) el.scrollIntoView({ behavior: 'smooth' }); };
    if (document.querySelector('.diff-home')) go(); else { location.hash = ''; setTimeout(go, 80); }
  };

  function decorate() {
    const intro = document.querySelector('.home-intro');
    if (!intro || intro.dataset.themed) return;
    intro.dataset.themed = '1';
    intro.innerHTML = `
      <h1 class="hero-title">財稅試算<br>工具箱</h1>
      <div class="hero-band">
        <p class="hero-lead">把公司設立、發票、扣繳與勞健保的試算，<span>整理成一套每個數字都查得到依據的工具。</span></p>
        <aside class="hero-about">
          <h2>關於工具箱</h2>
          <div class="stats">
            <div><b>${tools.length}</b><span>個試算工具</span></div>
            <div><b>${R.year}</b><span>年度費率</span></div>
            <div><b>${diffs}</b><span>項與原版的差異說明</span></div>
            <div><b>0</b><span>筆資料上傳</span></div>
          </div>
          <p>所有計算都在你的瀏覽器內完成，輸入的資料不會上傳或保存。</p>
        </aside>
      </div>`;
    const grid = document.querySelector('.tool-grid');
    if (grid) grid.insertAdjacentHTML('beforebegin', '<div class="sec-head"><h2>試算工具</h2><p>點進工具開始試算；每個工具都有「計算說明」列出公式與法源。</p></div>');
  }

  window.addEventListener('hashchange', decorate);
  decorate();
})();
