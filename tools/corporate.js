// 營利事業所得稅：擴大書審 vs 查帳申報 的稅額＋服務費比較
Core.register({
  id: 'corporate',
  icon: '📊',
  title: '營所稅試算',
  kicker: 'CALCULATOR',
  desc: '擴大書審 vs 查帳申報比較',
  subtitle: '依全年營收估算營利事業所得稅，比較擴大書審與會計師查帳簽證的總成本',
  explain() {
    const { R, fmt, pct } = Core;
    const C = R.cit, P = R.pricing;
    return {
      steps: [
        ['收入合計', '全年營業收入（或六期營業額加總）＋ 非營業收入'],
        ['擴大書審適用判斷', `收入合計 ≤ ${fmt(R.auditCap)}；標有較低上限的業別：${R.auditIndustries.filter((x) => x.cap).map((x) => `${x.label} ≤ ${fmt(x.cap)}`).join('；') || '無'}\n超過 → 不適用擴大書審`],
        ['擴大書審：課稅所得額', '四捨五入(收入合計 × 書審純益率)'],
        ['查帳：課稅所得額', '四捨五入(營業收入 × 實際純益率) ＋ 非營業收入'],
        ['營所稅（兩種方式相同公式）', `所得額 ≤ ${fmt(C.exempt)} → 0\n否則 稅額 = 四捨五入(min(所得額 × ${C.rate}, (所得額 − ${fmt(C.exempt)}) × ${C.halfRatio}))`],
        ['總成本與建議', '總成本 = 營所稅 + 服務費；兩者取低者標示為建議'],
      ],
      params: [
        ['營所稅率', pct(C.rate), 'cit.rate'],
        ['起徵額', fmt(C.exempt), 'cit.exempt'],
        ['超過起徵額半數限制', `× ${C.halfRatio}`, 'cit.halfRatio'],
        ['擴大書審收入上限', fmt(R.auditCap), 'auditCap'],
        ['各業別書審純益率', R.auditIndustries.map((x) => `${x.label} ${pct(x.rate)}${x.cap ? `（上限 ${fmt(x.cap)}）` : ''}`).join('<br>'), 'auditIndustries（label / rate / cap）'],
        ['書審記帳費預設', fmt(P.bookkeepingReview), 'pricing.bookkeepingReview'],
        ['查帳記帳＋簽證費預設', fmt(P.bookkeepingAudit), 'pricing.bookkeepingAudit'],
      ],
      code: [['tools/corporate.js', 'calc()、citTax()']],
      notes: [
        `法源：${C.source}；${R.auditIndustriesSource}。`,
        '擴大書審的非營業收入併入收入後乘純益率：臺北國稅局 115-04-20 新聞稿原文確認；土地、房屋、股份交易增益另計。',
        '查帳申報的非營業收入直接全額加入所得額；虧損扣除、免稅所得等調整未計入。',
      ],
    };
  },
  render(root) {
    const { R, num, fmt, money, pct, options, setOut, readForm, onInput } = Core;
    const C = R.cit;
    const inds = R.auditIndustries;
    const P = R.pricing;

    root.innerHTML = `
      <div class="card">
        <h2>步驟一：營業資料</h2>
        <div class="row">
          <label class="field"><span>行業</span>
            <select data-in="ind">${options(inds.map((x, i) => [i, `${x.label}（書審純益率 ${pct(x.rate)}）`]), 0)}</select></label>
          <label class="field"><span>營收輸入方式</span>
            <select data-in="revMode">${options([['year', '全年合計'], ['bi', '六期營業額（營業稅申報）']], 'year')}</select></label>
        </div>
        <div class="row rev-year">
          <label class="field"><span>全年營業收入（未稅，元）</span><input type="number" data-in="revYear" value="8000000" min="0" step="100000"></label>
          <label class="field"><span>非營業收入（利息、租金等，元）</span><input type="number" data-in="nonOp" value="0" min="0"></label>
        </div>
        <div class="row rev-bi hidden">
          ${[1, 2, 3, 4, 5, 6].map((i) => `<label class="field"><span>${i * 2 - 1}–${i * 2} 月</span><input type="number" data-in="p${i}" value="0" min="0"></label>`).join('')}
        </div>
        <p data-out="revTotal" style="margin:0;font-weight:700"></p>
        <div class="alert hidden" data-alert="cap"></div>
      </div>

      <div class="compare" style="margin-top:14px">
        <div class="card" data-card="review">
          <h2>擴大書審</h2>
          <p class="hint" style="margin-top:-8px">按財政部公告純益率核定所得，不需會計師簽證</p>
          <label class="field"><span>適用純益率（%）</span><input type="number" data-in="reviewRate" step="0.1" min="0"></label>
          <label class="field"><span>記帳及申報服務費（元／年）</span><input type="number" data-in="feeReview" value="${P.bookkeepingReview}" min="0"></label>
          <table class="lines">
            <tr><td>課稅所得額</td><td class="n" data-out="rInc"></td></tr>
            <tr><td>應納營所稅</td><td class="n" data-out="rTax"></td></tr>
            <tr><td>服務費</td><td class="n" data-out="rFee"></td></tr>
            <tr class="sum"><td>總成本</td><td class="n" data-out="rTotal"></td></tr>
          </table>
        </div>
        <div class="card" data-card="audit">
          <h2>查帳申報</h2>
          <p class="hint" style="margin-top:-8px">依實際帳載收支核實申報，由會計師查核簽證</p>
          <label class="field"><span>實際純益率（%）</span><input type="number" data-in="auditRate" value="5" step="0.1"></label>
          <label class="field"><span>記帳＋查帳簽證服務費（元／年）</span><input type="number" data-in="feeAudit" value="${P.bookkeepingAudit}" min="0"></label>
          <table class="lines">
            <tr><td>課稅所得額</td><td class="n" data-out="aInc"></td></tr>
            <tr><td>應納營所稅</td><td class="n" data-out="aTax"></td></tr>
            <tr><td>服務費</td><td class="n" data-out="aFee"></td></tr>
            <tr class="sum"><td>總成本</td><td class="n" data-out="aTotal"></td></tr>
          </table>
        </div>
      </div>

      <div class="card">
        <h2>比較結果</h2>
        <p data-out="rec" style="margin:0"></p>
        <ul class="note">
          <li>營所稅率 ${pct(C.rate)}；課稅所得額 ${fmt(C.exempt)} 元以下免稅，超過時稅額不超過「超過部分的一半」（${C.source}）。</li>
          <li>擴大書審適用於全年營業收入淨額＋非營業收入合計 ${fmt(R.auditCap)} 元以下；法律、管理顧問、建築工程技術顧問、不動產仲介代銷等業別上限為 1,000 萬元。純益率依${R.auditIndustriesSource}，實際以行業代號查表為準。</li>
          <li>擴大書審按「營業收入淨額與非營業收入之合計數」乘純益率（臺北國稅局 115-04-20 新聞稿）；出售土地、房屋、股份的增益不併入，須另依實際損益計算，請勿輸入在此。</li>
          <li>查帳申報可依法扣除前 10 年核定虧損，擴大書審不行；有虧損或利潤偏低時，查帳通常較有利。</li>
          <li>服務費為預估值，請依實際報價修改。</li>
        </ul>
      </div>`;

    const rr = root.querySelector('[data-in="reviewRate"]');
    let lastInd = null;

    const citTax = (inc) => (inc <= C.exempt ? 0 : Math.round(Math.min(inc * C.rate, (inc - C.exempt) * C.halfRatio)));

    function calc() {
      const f = readForm(root);
      if (f.ind !== lastInd) { rr.value = (inds[+f.ind].rate * 100).toFixed(1).replace(/\.0$/, ''); lastInd = f.ind; f.reviewRate = rr.value; }
      const bi = f.revMode === 'bi';
      root.querySelector('.rev-year').classList.toggle('hidden', bi);
      root.querySelector('.rev-bi').classList.toggle('hidden', !bi);

      const rev = bi ? [1, 2, 3, 4, 5, 6].reduce((s, i) => s + num(f['p' + i]), 0) : num(f.revYear);
      const nonOp = bi ? 0 : num(f.nonOp);
      const base = rev + nonOp;

      const cap = Math.min(R.auditCap, inds[+f.ind].cap || Infinity);
      const capAlert = root.querySelector('[data-alert="cap"]');
      capAlert.classList.toggle('hidden', base <= cap);
      capAlert.textContent = `收入合計超過 ${fmt(cap)} 元${cap < R.auditCap ? '（此業別上限較低）' : ''}，不適用擴大書審，只能查帳或一般書審申報。`;

      const rInc = Math.round(base * num(f.reviewRate) / 100);
      const rTax = citTax(rInc);
      const rFee = num(f.feeReview);
      const aInc = Math.round(rev * num(f.auditRate) / 100 + nonOp);
      const aTax = citTax(Math.max(0, aInc));
      const aFee = num(f.feeAudit);
      const rTotal = rTax + rFee;
      const aTotal = aTax + aFee;
      const reviewOk = base <= cap;

      setOut(root, {
        revTotal: `收入合計：${money(base)}`,
        rInc: fmt(rInc), rTax: fmt(rTax), rFee: fmt(rFee), rTotal: reviewOk ? fmt(rTotal) : '不適用',
        aInc: fmt(aInc), aTax: fmt(aTax), aFee: fmt(aFee), aTotal: fmt(aTotal),
      });
      root.querySelector('[data-card="review"]').classList.toggle('best', reviewOk && rTotal < aTotal);
      root.querySelector('[data-card="audit"]').classList.toggle('best', !reviewOk || aTotal < rTotal);

      let rec;
      if (base <= 0) rec = '請輸入營收。';
      else if (!reviewOk) rec = '收入已超過此業別的擴大書審上限，建議委託會計師查帳簽證申報。';
      else if (rTotal < aTotal) rec = `擴大書審總成本較低，約省 ${money(aTotal - rTotal)}。`;
      else if (aTotal < rTotal) rec = `查帳申報總成本較低，約省 ${money(rTotal - aTotal)}；實際純益率明顯低於書審純益率時，查帳較有利。`;
      else rec = '兩種方式總成本相同。';
      setOut(root, { rec });
    }

    onInput(root, calc);
    calc();
  },
});
