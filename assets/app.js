// 路由：#<工具id> 顯示該工具，空白顯示工具列表。用 hash 讓雙擊開檔也能運作。
(function () {
  const { tools, esc, R } = window.Core;
  const app = document.getElementById('app');

  document.getElementById('year-badge').textContent = `${R.year} 年度費率`;
  document.getElementById('rates-version').textContent = `${R.year} 年度（${R.updated}）`;

  function renderHome() {
    document.title = '財稅試算工具箱';
    app.innerHTML = `
      <section class="home-intro">
        <h1>財稅試算工具箱</h1>
        <p>公司設立、發票、扣繳、勞健保等常用試算。選一個工具開始：</p>
      </section>
      <section class="tool-grid">
        ${tools.map((t) => `
          <a class="tool-card" href="#${t.id}">
            <span class="tool-icon">${t.icon}</span>
            <span class="tool-name">${esc(t.title)}</span>
            <span class="tool-desc">${esc(t.desc)}</span>
          </a>`).join('')}
      </section>
      ${diffSection()}`;
  }

  // 與原版差異：資料在 data/diff.js
  const DIFF = window.DIFFS || { tools: {} };
  const KIND = { fix: ['修正', 'k-fix'], add: ['新增', 'k-add'], diff: ['作法不同', 'k-diff'] };

  function diffTable(list) {
    return `<table class="diff-table">
      <thead><tr><th style="width:84px">類型</th><th>項目</th><th>原版</th><th>本版</th><th>依據</th></tr></thead>
      <tbody>${list.map((d) => `<tr>
        <td><span class="kind ${KIND[d.kind][1]}">${KIND[d.kind][0]}</span></td>
        <td>${esc(d.aspect)}</td><td>${esc(d.orig)}</td><td>${esc(d.mine)}</td><td class="basis">${esc(d.basis)}</td>
      </tr>`).join('')}</tbody></table>`;
  }

  function diffSection() {
    const rows = tools.filter((t) => (DIFF.tools[t.id] || []).length);
    if (!rows.length) return '';
    const all = rows.flatMap((t) => DIFF.tools[t.id]);
    const count = (k) => all.filter((d) => d.kind === k).length;
    return `
      <section class="diff-home">
        <h2>與原版的計算方式差異</h2>
        <p class="hint">逐行比對原版網頁的計算程式整理（${esc(DIFF.checkedAt || '')}）。共 ${all.length} 項：
          <span class="kind k-fix">修正</span> ${count('fix')} 項（原版與法規不符或已過時）、
          <span class="kind k-add">新增</span> ${count('add')} 項、
          <span class="kind k-diff">作法不同</span> ${count('diff')} 項。點工具名稱展開。</p>
        ${rows.map((t) => {
          const list = DIFF.tools[t.id];
          const fixes = list.filter((d) => d.kind === 'fix').length;
          return `<details class="diff-tool">
            <summary>${t.icon} ${esc(t.title)}<span class="diff-count">${list.length} 項${fixes ? `・修正 ${fixes}` : ''}</span></summary>
            ${diffTable(list)}
          </details>`;
        }).join('')}
      </section>`;
  }

  function renderTool(t) {
    document.title = `${t.title}｜財稅試算工具箱`;
    app.innerHTML = `
      <nav class="crumb no-print"><a href="#">← 回工具列表</a></nav>
      <section class="tool-head">
        <span class="tool-kicker">${esc(t.kicker || '')}</span>
        <div class="tool-title-row">
          <h1>${esc(t.title)}</h1>
          ${t.explain ? '<button class="btn ghost small no-print" data-act="explain">ⓘ 計算說明</button>' : ''}
        </div>
        <p>${esc(t.subtitle || t.desc)}</p>
      </section>
      <section class="tool-body" id="tool-body"></section>`;
    t.render(document.getElementById('tool-body'));
    const btn = app.querySelector('[data-act="explain"]');
    if (btn) btn.onclick = () => openExplain(t);
  }

  // 計算說明視窗：每次開啟都重新產生，內容反映 rates.js 目前的值
  const dlg = document.createElement('dialog');
  dlg.className = 'explain-dialog';
  document.body.appendChild(dlg);
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });

  function openExplain(t) {
    dlg.innerHTML = `
      <div class="explain-head">
        <h2>${esc(t.title)}：計算說明</h2>
        <button class="btn ghost small" data-close>關閉</button>
      </div>
      <div class="explain-body">${Core.explainDoc(t.explain())}
        ${(DIFF.tools[t.id] || []).length ? `<h3>與原版的差異</h3>${diffTable(DIFF.tools[t.id])}` : ''}</div>`;
    dlg.querySelector('[data-close]').onclick = () => dlg.close();
    dlg.showModal();
  }

  // 換頁。一般網頁用 location.hash；Apps Script 網頁跑在 Google 的 iframe 裡，iframe 的 hash
  // 不會進瀏覽器「上一頁」，要改用 google.script.history，網址列的 #工具 才會同步、上一頁才有效。
  const gas = window.google && google.script && google.script.history ? google.script : null;
  let current = null;

  function show(id) {
    id = decodeURIComponent(String(id || '').replace(/^#/, ''));
    if (id === current) return;
    current = id;
    const t = tools.find((x) => x.id === id);
    if (t) renderTool(t); else renderHome();
    window.scrollTo(0, 0);
    window.dispatchEvent(new CustomEvent('cpa:route', { detail: id }));
  }

  function go(id) {
    id = String(id || '').replace(/^#/, '');
    if (!gas) { location.hash = id; return; } // 觸發 hashchange → show
    if (id !== current) gas.history.push(null, null, id);
    show(id);
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    go(a.getAttribute('href'));
  });
  window.App = { go };

  if (gas) {
    gas.history.setChangeHandler((e) => show(e.location.hash));
    gas.url.getLocation((loc) => show(loc.hash));
  } else {
    window.addEventListener('hashchange', () => show(location.hash));
    show(location.hash);
  }
})();
