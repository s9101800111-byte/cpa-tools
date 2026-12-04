// 共用函式：所有工具都透過 window.Core 取用
(function () {
  const R = window.RATES;

  const num = (v) => {
    const n = parseFloat(String(v ?? '').replace(/,/g, ''));
    return Number.isFinite(n) ? n : 0;
  };
  const round = (n) => Math.round(n);
  const fmt = (n) => round(n).toLocaleString('zh-TW');
  const money = (n) => 'NT$ ' + fmt(n);
  const pct = (r, d = 2) => (r * 100).toFixed(d).replace(/\.?0+$/, '') + '%';

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));

  // 依級距表找投保級距：取第一個 >= 金額的級距，超過上限取上限
  function bracket(amount, table) {
    for (const b of table) if (b >= amount) return b;
    return table[table.length - 1];
  }

  // 金額轉中文大寫（財務用）
  function chineseUpper(n) {
    n = Math.floor(Math.abs(num(n)));
    if (n === 0) return '零元整';
    const digits = '零壹貳參肆伍陸柒捌玖';
    const small = ['', '拾', '佰', '仟'];
    const big = ['', '萬', '億', '兆'];
    const groups = [];
    while (n > 0) { groups.push(n % 10000); n = Math.floor(n / 10000); }
    let out = '';
    for (let gi = groups.length - 1; gi >= 0; gi--) {
      const g = groups[gi];
      if (g === 0) {
        if (out && !out.endsWith('零')) out += '零';
        continue;
      }
      // 本組不足千位、且前面已有字 → 補零
      if (out && g < 1000 && !out.endsWith('零')) out += '零';
      const s = String(g).padStart(4, '0');
      let zero = false;
      let started = false;
      for (let i = 0; i < 4; i++) {
        const d = +s[i];
        if (d === 0) { if (started) zero = true; continue; }
        if (zero) { out += '零'; zero = false; }
        out += digits[d] + small[3 - i];
        started = true;
      }
      out += big[gi];
    }
    out = out.replace(/零+$/, '');
    return out + '元整';
  }

  // 統一編號檢核（112 年 4 月起新制：加權和可被 5 整除；第 7 碼為 7 時另一種算法也可）
  function checkUBN(ubn) {
    ubn = String(ubn || '').trim();
    if (!/^\d{8}$/.test(ubn)) return { ok: false, reason: '統一編號須為 8 位數字' };
    const w = [1, 2, 1, 2, 1, 2, 4, 1];
    let sum = 0;
    for (let i = 0; i < 8; i++) {
      const p = +ubn[i] * w[i];
      sum += Math.floor(p / 10) + (p % 10);
    }
    if (sum % 5 === 0) return { ok: true };
    if (ubn[6] === '7' && (sum + 1) % 5 === 0) return { ok: true };
    return { ok: false, reason: '檢查碼不符' };
  }

  // 民國日期字串
  function rocDate(d) {
    d = d ? new Date(d) : new Date();
    if (isNaN(d)) return '';
    return `${d.getFullYear() - 1911} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日`;
  }

  // 每次重繪工具內容時，把 [data-out] 元素依 key 填值
  function setOut(root, map) {
    for (const [k, v] of Object.entries(map)) {
      root.querySelectorAll(`[data-out="${k}"]`).forEach((el) => { el.textContent = v; });
    }
  }

  // 輸入元件 → 值（checkbox 回傳 boolean）
  function readForm(root) {
    const o = {};
    root.querySelectorAll('[data-in]').forEach((el) => {
      const k = el.dataset.in;
      if (el.type === 'checkbox') o[k] = el.checked;
      else if (el.type === 'radio') { if (el.checked) o[k] = el.value; }
      else o[k] = el.value;
    });
    return o;
  }

  function onInput(root, fn) {
    root.addEventListener('input', fn);
    root.addEventListener('change', fn);
  }

  // 下拉選項
  const options = (list, selected) => list.map((o) => {
    const [v, t] = Array.isArray(o) ? o : [o.value, o.label];
    return `<option value="${esc(v)}"${String(v) === String(selected) ? ' selected' : ''}>${esc(t)}</option>`;
  }).join('');

  // 由「實拿金額」反推「給付總額」：forward(gross) 回傳 { net }。
  // 先試門檻以下（不扣任何費用），再用總扣率估算後在附近整數搜尋，回傳實拿剛好等於目標的最小總額。
  function solveGross(net, forward, maxRate) {
    net = Math.round(net);
    if (net <= 0) return 0;
    if (forward(net).net === net) return net;
    const guess = net / (1 - maxRate);
    const lo = Math.floor(guess) - 5;
    const hi = Math.ceil(net / (1 - maxRate - 0.05)) + 5;
    let best = null;
    for (let g = Math.max(net, lo); g <= hi; g++) {
      const n = forward(g).net;
      if (n === net) return g;
      if (n > net && best === null) best = g; // 找不到剛好的值時（尾差跳號），取第一個超過目標的總額
    }
    return best ?? Math.ceil(guess);
  }

  // 只列印指定區塊（發票、領款單、試算明細）
  function printEl(el) {
    el.classList.add('print-target');
    document.body.classList.add('printing');
    const done = () => {
      el.classList.remove('print-target');
      document.body.classList.remove('printing');
      window.removeEventListener('afterprint', done);
    };
    window.addEventListener('afterprint', done);
    window.print();
  }

  // 計算說明文件：工具的 explain() 回傳 { steps, params, code, notes }，這裡組成 HTML
  // steps: [[標題, 公式或說明]]；params: [[名稱, 目前值, rates.js 位置]]；code: [[檔案, 函式／說明]]
  function explainDoc(d) {
    const sec = (title, body) => (body ? `<h3>${title}</h3>${body}` : '');
    return [
      sec('計算步驟', d.steps && `<ol class="ex-steps">${d.steps.map(([t, f]) =>
        `<li><b>${t}</b>${f ? `<div class="formula">${f}</div>` : ''}</li>`).join('')}</ol>`),
      sec('使用的參數（改 data/rates.js 即生效）', d.params && `<table class="lines ex-params">
        <thead><tr><th>參數</th><th>目前值</th><th>rates.js 位置</th></tr></thead>
        <tbody>${d.params.map(([n, v, p]) => `<tr><td>${n}</td><td>${v}</td><td><code>${p || '—'}</code></td></tr>`).join('')}</tbody></table>`),
      sec('程式位置', d.code && `<ul class="ex-code">${d.code.map(([f, w]) => `<li><code>${f}</code>　${w}</li>`).join('')}</ul>`),
      sec('注意事項', d.notes && `<ul class="note">${d.notes.map((n) => `<li>${n}</li>`).join('')}</ul>`),
    ].join('');
  }

  // 級距表摘要：顯示筆數、頭尾，完整內容可展開
  function bracketSummary(table) {
    const head = table.slice(0, 3).map(fmt).join('、');
    return `${table.length} 級：${head} … ${fmt(table[table.length - 1])}
      <details><summary>展開全部</summary><div class="ex-brackets">${table.map(fmt).join('、')}</div></details>`;
  }

  // 給工具註冊
  const tools = [];
  function register(t) { tools.push(t); }

  window.Core = {
    R, num, round, fmt, money, pct, esc, bracket, chineseUpper, checkUBN, rocDate,
    setOut, readForm, onInput, options, register, tools, printEl, solveGross, explainDoc, bracketSummary,
  };
})();
