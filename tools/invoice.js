// 發票小幫手：手開二聯式／三聯式統一發票的金額計算與排版預覽
Core.register({
  id: 'invoice',
  icon: '🧾',
  title: '發票小幫手',
  kicker: 'ACCOUNTING',
  desc: '手開二聯／三聯發票金額與範本',
  subtitle: '輸入品項，自動算出銷售額、營業稅、總計與中文大寫，並產生可列印的填寫範本',
  explain() {
    const { R } = Core;
    const v = R.vat.rate;
    return {
      steps: [
        ['每列金額', '數量 × 單價'],
        ['三聯式＋未稅單價', `銷售額 = Σ 每列金額（四捨五入）\n營業稅 = 四捨五入(銷售額 × ${v})\n總計 = 銷售額 + 營業稅`],
        ['三聯式＋含稅單價', `總計 = 四捨五入(Σ 每列金額)\n銷售額 = 四捨五入(總計 ÷ ${1 + v})\n營業稅 = 總計 − 銷售額（讓三個數字一定對得上）\n每列未稅金額 = 四捨五入(每列 ÷ ${1 + v})，加總可能與銷售額差 1 元`],
        ['二聯式', `金額欄填含稅金額，不分列稅額\n未稅單價時：每列 = 四捨五入(數量 × 單價 × ${1 + v})\n總計 = Σ 每列含稅金額`],
        ['中文大寫', '把總計轉成財務大寫（壹貳參…拾佰仟萬億），組間不足千位補「零」'],
        ['統編帶出名稱', '先用統編檢核公式驗格式，再呼叫 g0v 公司資料 API 取公司名稱'],
      ],
      params: [
        ['營業稅率', `${v * 100}%`, 'vat.rate'],
        ['公司資料 API', R.companyApi, 'companyApi'],
      ],
      code: [
        ['tools/invoice.js', 'compute(mode)：金額計算；drawPaper()：產生預覽'],
        ['assets/core.js', 'chineseUpper()：中文大寫；checkUBN()：統編檢核'],
        ['tools/company_lookup.js', 'CompanyAPI.show()：用統編查公司'],
      ],
      notes: [
        '稅額尾數四捨五入（營業稅法第 14 條）；三聯式稅額與銷售額分別載明、二聯式以內含稅的定價開立（同法第 32 條）。',
        '此為手開發票的填寫範本，不是電子發票，也不會上傳任何資料。',
      ],
    };
  },
  render(root) {
    const { R, num, fmt, esc, chineseUpper, checkUBN, rocDate, readForm, printEl } = Core;
    const VAT = R.vat.rate;

    let type = '3';
    const items = [{ name: '', qty: 1, price: 0 }];

    root.innerHTML = `
      <div class="cols">
        <div class="no-print">
          <div class="card">
            <h2>發票設定</h2>
            <div class="field"><span>發票類型</span>
              <div class="seg" data-seg="type">
                <button data-v="2">二聯式（買方為個人）</button>
                <button data-v="3">三聯式（買方為公司）</button>
              </div></div>
            <label class="field"><span>發票日期</span><input type="date" data-in="date"></label>
            <div class="b2b">
              <div class="field"><span>買受人統一編號</span>
                <div class="row" style="gap:6px;flex-wrap:nowrap">
                  <input type="text" data-in="ubn" maxlength="8" inputmode="numeric" placeholder="8 位數字">
                  <button class="btn small" data-act="lookup" style="white-space:nowrap">帶出名稱</button>
                </div>
                <small class="hint" data-out="ubnMsg"></small></div>
              <label class="field"><span>買受人名稱</span><input type="text" data-in="buyer"></label>
            </div>
            <div class="field"><span>單價輸入方式</span>
              <label class="check"><input type="radio" name="pm" data-in="mode" value="ex" checked> 未稅單價</label>
              <label class="check"><input type="radio" name="pm" data-in="mode" value="in"> 含稅單價</label></div>
          </div>
          <div class="card">
            <h2>品項</h2>
            <table class="lines" id="inv-items">
              <thead><tr><th>品名</th><th class="n" style="width:70px">數量</th><th class="n" style="width:110px">單價</th><th style="width:30px"></th></tr></thead>
              <tbody></tbody>
            </table>
            <p><button class="btn ghost small" data-act="add">＋ 新增品項</button></p>
          </div>
        </div>
        <div>
          <div class="card" id="inv-paper-wrap">
            <div id="inv-paper"></div>
            <ul class="note no-print">
              <li>營業稅率 ${VAT * 100}%。三聯式金額欄填未稅金額；二聯式金額欄填含稅金額，不另列稅額。</li>
              <li>含稅單價換算未稅時採四捨五入，若各品項未稅金額加總與銷售額差 1 元屬正常尾差。</li>
              <li>此為排版預覽，僅供手寫填寫參考。</li>
            </ul>
            <p class="no-print"><button class="btn ghost small" data-act="print">列印範本</button></p>
          </div>
        </div>
      </div>`;

    const tbody = root.querySelector('#inv-items tbody');
    const dateIn = root.querySelector('[data-in="date"]');
    dateIn.valueAsDate = new Date();

    function drawItems() {
      tbody.innerHTML = items.map((it, i) => `
        <tr data-i="${i}">
          <td><input type="text" data-f="name" value="${esc(it.name)}" placeholder="品名"></td>
          <td><input type="number" data-f="qty" value="${it.qty}" min="0"></td>
          <td><input type="number" data-f="price" value="${it.price}" min="0"></td>
          <td><button class="btn ghost small" data-del="${i}" title="刪除" ${items.length === 1 ? 'disabled' : ''}>×</button></td>
        </tr>`).join('');
    }

    function compute(mode) {
      const lines = items.map((it) => ({ name: it.name, qty: num(it.qty), price: num(it.price), raw: num(it.qty) * num(it.price) }));
      if (type === '2') {
        // 二聯式：金額欄為含稅
        lines.forEach((l) => {
          l.unit = mode === 'ex' ? l.price * (1 + VAT) : l.price;
          l.amt = Math.round(mode === 'ex' ? l.raw * (1 + VAT) : l.raw);
        });
        const total = lines.reduce((s, l) => s + l.amt, 0);
        return { lines, total };
      }
      // 三聯式：金額欄為未稅
      let sales, tax, total;
      if (mode === 'ex') {
        lines.forEach((l) => { l.unit = l.price; l.amt = Math.round(l.raw); });
        sales = lines.reduce((s, l) => s + l.amt, 0);
        tax = Math.round(sales * VAT);
        total = sales + tax;
      } else {
        total = Math.round(lines.reduce((s, l) => s + l.raw, 0));
        sales = Math.round(total / (1 + VAT));
        tax = total - sales;
        lines.forEach((l) => { l.unit = l.price / (1 + VAT); l.amt = Math.round(l.raw / (1 + VAT)); });
      }
      return { lines, sales, tax, total };
    }

    function drawPaper() {
      const f = readForm(root);
      const r = compute(f.mode);
      const date = rocDate(f.date);
      const rows = r.lines.map((l) => `
        <tr><td>${esc(l.name) || '&nbsp;'}</td><td class="n">${l.qty ? fmt(l.qty) : ''}</td>
        <td class="n">${l.unit ? (Number.isInteger(+l.unit.toFixed(2)) ? fmt(l.unit) : l.unit.toFixed(2)) : ''}</td>
        <td class="n">${l.amt ? fmt(l.amt) : ''}</td></tr>`).join('');
      const head = `<thead><tr><th>品名</th><th>數量</th><th>單價</th><th>金額</th></tr></thead>`;
      const paper = root.querySelector('#inv-paper');
      if (type === '2') {
        paper.innerHTML = `
          <div class="paper invoice-2">
            <h3>二聯式統一發票</h3>
            <div class="sub">中華民國 ${esc(date)}</div>
            <div class="meta"><span>買受人：消費者</span></div>
            <table>${head}<tbody>${rows}</tbody>
              <tfoot><tr><td colspan="3">總計（含稅）</td><td class="n">${fmt(r.total)}</td></tr>
              <tr><td colspan="4">總計新臺幣（中文大寫）：${chineseUpper(r.total)}</td></tr></tfoot></table>
          </div>`;
      } else {
        paper.innerHTML = `
          <div class="paper invoice-3">
            <h3>三聯式統一發票</h3>
            <div class="sub">中華民國 ${esc(date)}</div>
            <div class="meta"><span>買受人：${esc(f.buyer)}</span><span>統一編號：${esc(f.ubn)}</span></div>
            <table>${head}<tbody>${rows}</tbody>
              <tfoot>
                <tr><td colspan="3">銷售額合計</td><td class="n">${fmt(r.sales)}</td></tr>
                <tr><td colspan="3">營業稅（應稅 ${VAT * 100}%）</td><td class="n">${fmt(r.tax)}</td></tr>
                <tr><td colspan="3">總計</td><td class="n">${fmt(r.total)}</td></tr>
                <tr><td colspan="4">總計新臺幣（中文大寫）：${chineseUpper(r.total)}</td></tr>
              </tfoot></table>
          </div>`;
      }
    }

    function setType(t) {
      type = t;
      root.querySelectorAll('[data-seg="type"] button').forEach((b) => b.classList.toggle('on', b.dataset.v === t));
      root.querySelector('.b2b').classList.toggle('hidden', t === '2');
      drawPaper();
    }

    // 事件
    root.querySelector('[data-seg="type"]').onclick = (e) => { if (e.target.dataset.v) setType(e.target.dataset.v); };
    tbody.addEventListener('input', (e) => {
      const tr = e.target.closest('tr');
      if (!tr) return;
      items[+tr.dataset.i][e.target.dataset.f] = e.target.value;
      drawPaper();
    });
    tbody.addEventListener('click', (e) => {
      const i = e.target.dataset.del;
      if (i === undefined) return;
      items.splice(+i, 1);
      drawItems(); drawPaper();
    });
    root.querySelector('[data-act="add"]').onclick = () => { items.push({ name: '', qty: 1, price: 0 }); drawItems(); drawPaper(); };
    root.querySelectorAll('[data-in]').forEach((el) => el.addEventListener('input', drawPaper));
    root.querySelectorAll('[data-in="mode"]').forEach((el) => el.addEventListener('change', drawPaper));
    root.querySelector('[data-act="print"]').onclick = () => printEl(root.querySelector('#inv-paper-wrap'));

    const msg = root.querySelector('[data-out="ubnMsg"]');
    root.querySelector('[data-act="lookup"]').onclick = async () => {
      const ubn = root.querySelector('[data-in="ubn"]').value.trim();
      const chk = checkUBN(ubn);
      if (!chk.ok) { msg.textContent = chk.reason; msg.className = 'hint bad'; return; }
      msg.textContent = '查詢中…'; msg.className = 'hint';
      try {
        const c = await window.CompanyAPI.show(ubn);
        if (!c) { msg.textContent = '查無此統編（格式正確）'; msg.className = 'hint bad'; return; }
        root.querySelector('[data-in="buyer"]').value = c.name;
        msg.textContent = `已帶入：${c.name}${c.status ? '（' + c.status + '）' : ''}`; msg.className = 'hint ok';
        drawPaper();
      } catch (err) {
        msg.textContent = '查詢服務暫時無法使用，請手動輸入名稱'; msg.className = 'hint bad';
      }
    };

    drawItems();
    setType('3');
  },
});
