// 執行業務所得（9A）與稿費演講（9B）：扣繳、補充保費、實付金額與預估所得額
Core.register({
  id: 'professional',
  icon: '💼',
  title: '執行業務所得',
  kicker: 'CALCULATOR',
  desc: '9A／9B 扣繳稅額與二代健保',
  subtitle: '支付律師、設計師、講師、作者等報酬時，應扣稅額、補充保費與對方的所得額估算',
  explain() {
    const { R, fmt } = Core;
    const t = window.TaxRules.explainParts(['9A', '9B']);
    return {
      steps: [
        ['決定所得類別與費用率', '依業別帶出 9A 或 9B 與費用率；選「自訂」時自行指定'],
        ...t.steps,
        ['實際支付對方', '給付總額 − 代扣所得稅 − 代扣補充保費\n輸入「對方實拿」時，以同樣方式反推給付總額'],
        ['所得人端：預估所得額', `必要費用 = 給付總額 × 費用率\n所得額 = 給付總額 − 必要費用\n9B 稿費演講：全年 ${fmt(R.manuscriptAnnualExempt)} 元內免稅，超過部分才減除費用（此處未計入）`],
      ],
      params: [
        ...t.params,
        ['稿費演講全年免稅額', fmt(R.manuscriptAnnualExempt), 'manuscriptAnnualExempt'],
        ['各業別費用率', R.professionExpense.map((x) => `${x.label} ${Math.round(x.rate * 100)}%`).join('、'), 'professionExpense（可增刪業別）'],
      ],
      code: [
        ['tools/professional.js', 'calc()'],
        ['assets/taxrules.js', 'withholding()、nhi2()'],
        ['assets/core.js', 'solveGross()：由實拿反推總額'],
      ],
      notes: [`費用率出處：${R.professionExpenseSource}（115 年度版尚未公告）。`],
    };
  },
  render(root) {
    const { R, num, fmt, money, options, setOut, readForm, onInput, solveGross } = Core;
    const T = window.TaxRules;
    const list = R.professionExpense;

    root.innerHTML = `
      <div class="cols">
        <div class="card">
          <h2>給付條件</h2>
          <label class="field"><span>所得人身分</span>
            <select data-in="resident">${options([['1', '境內居住者'], ['0', '非居住者']], '1')}</select></label>
          <label class="field"><span>業別（決定所得類別與費用率）</span>
            <select data-in="job">${options(list.map((x, i) => [i, `${x.label}（${x.code}・費用率 ${Math.round(x.rate * 100)}%）`]), 0)}
              <option value="custom">自訂費用率</option></select></label>
          <div class="row custom-only hidden">
            <label class="field"><span>所得類別</span><select data-in="customCode">${options([['9A', '9A 執行業務'], ['9B', '9B 稿費演講']], '9A')}</select></label>
            <label class="field"><span>費用率（%）</span><input type="number" data-in="customRate" value="30" min="0" max="100"></label>
          </div>
          <label class="field"><span>輸入的金額是</span>
            <select data-in="mode">${options([['gross', '給付總額'], ['net', '對方實拿金額']], 'gross')}</select></label>
          <label class="field"><span>金額（元，每次給付）</span>
            <input type="number" data-in="amount" value="50000" min="0" step="1000"></label>
          <label class="check"><input type="checkbox" data-in="nhi" checked> 需扣二代健保補充保費</label>
          <small class="hint">所得人已在職業工會加保（以執行業務收入投保）或為第五類被保險人等情形免扣，請取消勾選。</small>
        </div>
        <div class="card">
          <div class="total"><div class="label" data-out="bigLabel"></div><div class="value" data-out="big"></div></div>
          <table class="lines" data-out-table></table>
          <ul class="note" data-out-notes></ul>
        </div>
      </div>`;

    const table = root.querySelector('[data-out-table]');
    const notes = root.querySelector('[data-out-notes]');

    function calc() {
      const f = readForm(root);
      const custom = f.job === 'custom';
      root.querySelector('.custom-only').classList.toggle('hidden', !custom);
      const job = custom
        ? { label: '自訂', code: f.customCode, rate: Math.min(100, Math.max(0, num(f.customRate))) / 100 }
        : list[+f.job];
      const resident = f.resident === '1';
      const insured = f.nhi && resident;
      const fwd = (g) => {
        const w = T.withholding(job.code, g, resident);
        const n = T.nhi2(job.code, g, insured);
        return { gross: g, w, n, net: g - w.tax - n.fee };
      };
      const amt = Math.max(0, Math.round(num(f.amount)));
      const gross = f.mode === 'net' ? solveGross(amt, fwd, 0.2 + R.nhi2.rate) : amt;
      const r = fwd(gross);
      const income = Math.round(gross * (1 - job.rate));

      table.innerHTML = `
        <tr><td>給付總額（${job.code}）</td><td class="n">${fmt(r.gross)}</td></tr>
        <tr><td>代扣所得稅</td><td class="n">− ${fmt(r.w.tax)}</td></tr>
        <tr class="sub"><td colspan="2">${r.w.rule}</td></tr>
        <tr><td>代扣二代健保補充保費</td><td class="n">− ${fmt(r.n.fee)}</td></tr>
        <tr class="sub"><td colspan="2">${resident ? r.n.rule : '非居住者通常未具健保身分，不扣補充保費'}</td></tr>
        <tr class="sum"><td>實際支付對方</td><td class="n">${fmt(r.net)}</td></tr>
        <tr class="group"><td colspan="2">所得人端（申報綜所稅時）</td></tr>
        <tr><td>必要費用（${Math.round(job.rate * 100)}%）</td><td class="n">${fmt(gross - income)}</td></tr>
        <tr><td>預估所得額</td><td class="n">${fmt(income)}</td></tr>`;
      notes.innerHTML = `
        <li>費用率依財政部公告之執行業務者費用標準（${R.professionExpenseSource}），所得人若有帳簿可核實減除。</li>
        ${job.code === '9B' && resident ? `<li>稿費、版稅、講演鐘點費等全年合計 ${fmt(R.manuscriptAnnualExempt)} 元內免稅，超過部分才減除費用；扣繳仍照上表。</li>` : ''}
        ${f.mode === 'net' && r.net !== amt ? '<li class="bad">四捨五入尾差：無法剛好得到輸入的實拿金額，已取最接近且不低於的總額。</li>' : ''}`;
      setOut(root, f.mode === 'net'
        ? { bigLabel: '應付給付總額', big: money(r.gross) }
        : { bigLabel: '實際支付對方', big: money(r.net) });
    }

    onInput(root, calc);
    calc();
  },
});
