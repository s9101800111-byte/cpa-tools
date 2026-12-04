// 租金扣繳：個人房東扣繳＋補充保費，公司房東改算營業稅
Core.register({
  id: 'rent',
  icon: '🏠',
  title: '租金扣繳',
  kicker: 'CALCULATOR',
  desc: '租金扣繳稅款與二代健保試算',
  subtitle: '公司付租金給房東時，要先扣多少稅與補充保費、房東實拿多少',
  explain() {
    const { R } = Core;
    const t = window.TaxRules.explainParts(['51']);
    return {
      steps: [
        ['房東為個人：先決定給付總額', '輸入「應付租金」→ 直接當給付總額\n輸入「房東實拿」→ 由實拿反推給付總額（見下方反推說明）'],
        ...t.steps,
        ['房東實拿', '給付總額 − 扣繳稅額 − 補充保費'],
        ['由實拿反推總額', '先試「總額 = 實拿」（未達門檻時不扣任何費用）\n不成立時，以 實拿 ÷ (1 − 總扣率) 估算，在附近逐一試算，取實拿剛好相等的最小總額；因四捨五入跳號找不到時，取第一個超過的總額'],
        ['房東為小規模營業人（免用統一發票）', '不適用免扣，扣繳同個人居住者（10%，單次應扣 ≤ 2,000 免扣）；本試算不扣補充保費'],
        ['房東為開立統一發票的公司／行號', `免予扣繳（所得稅法施行細則第 83 條第 2 項），也不扣補充保費\n未稅：營業稅 = 四捨五入(租金 × ${R.vat.rate})\n含稅：未稅 = 四捨五入(含稅 ÷ ${1 + R.vat.rate})，稅額 = 含稅 − 未稅`],
      ],
      params: [...t.params, ['營業稅率', `${R.vat.rate * 100}%`, 'vat.rate']],
      code: [
        ['tools/rent.js', 'calc()、personForward()'],
        ['assets/taxrules.js', 'withholding()、nhi2()：扣繳與補充保費規則（三個工具共用）'],
        ['assets/core.js', 'solveGross()：由實拿反推總額'],
      ],
      notes: [
        '法源：各類所得扣繳率標準第 2、3、13 條；所得稅法第 92 條、施行細則第 83 條；健保法第 31 條。',
        '小規模營業人仍須扣繳是依條文推導；其補充保費處理未確認。',
      ],
    };
  },
  render(root) {
    const { R, num, fmt, money, options, setOut, readForm, onInput, solveGross } = Core;
    const T = window.TaxRules;

    root.innerHTML = `
      <div class="cols">
        <div class="card">
          <h2>租賃條件</h2>
          <label class="field"><span>房東身分</span>
            <select data-in="landlord">${options([
              ['person', '個人（境內居住者）'],
              ['foreign', '個人（非居住者）'],
              ['company', '公司／行號（開立統一發票）'],
              ['small', '小規模營業人（免用統一發票）'],
            ], 'person')}</select></label>
          <label class="field"><span>輸入的金額是</span>
            <select data-in="mode"></select></label>
          <label class="field"><span>金額（元，每次給付）</span>
            <input type="number" data-in="amount" value="30000" min="0" step="1000"></label>
          <label class="check person-only"><input type="checkbox" data-in="nhi" checked> 房東需扣二代健保補充保費</label>
          <small class="hint person-only">房東為中低收入戶、未具健保投保資格等情形可免扣，請取消勾選。</small>
        </div>
        <div class="card">
          <div class="total"><div class="label" data-out="bigLabel"></div><div class="value" data-out="big"></div></div>
          <table class="lines" data-out-table></table>
          <ul class="note" data-out-notes></ul>
        </div>
      </div>`;

    const modeSel = root.querySelector('[data-in="mode"]');
    const table = root.querySelector('[data-out-table]');
    const notes = root.querySelector('[data-out-notes]');
    let lastLandlord = '';

    function personForward(gross, f) {
      const resident = f.landlord !== 'foreign';
      const w = T.withholding('51', gross, resident);
      const n = f.landlord === 'small'
        ? { fee: 0, rule: '小規模營業人：本試算不扣補充保費（未確認，請洽健保署）' }
        : T.nhi2('51', gross, resident && f.nhi);
      return { gross, w, n, net: gross - w.tax - n.fee };
    }

    function calc() {
      const f = readForm(root);
      const isCo = f.landlord === 'company';
      if (f.landlord !== lastLandlord) {
        modeSel.innerHTML = isCo
          ? options([['ex', '未稅租金'], ['in', '含稅租金（發票總額）']], 'ex')
          : options([['gross', '應付租金（給付總額）'], ['net', '房東實拿（給付淨額）']], 'gross');
        lastLandlord = f.landlord;
        f.mode = modeSel.value;
      }
      root.querySelectorAll('.person-only').forEach((el) => el.classList.toggle('hidden', f.landlord !== 'person'));      const amt = Math.max(0, Math.round(num(f.amount)));

      if (isCo) {
        const rate = R.vat.rate;
        const sales = f.mode === 'ex' ? amt : Math.round(amt / (1 + rate));
        const tax = f.mode === 'ex' ? Math.round(amt * rate) : amt - sales;
        table.innerHTML = `
          <tr><td>租金（未稅）</td><td class="n">${fmt(sales)}</td></tr>
          <tr><td>營業稅 ${rate * 100}%</td><td class="n">${fmt(tax)}</td></tr>
          <tr class="sum"><td>應付總額（含稅）</td><td class="n">${fmt(sales + tax)}</td></tr>`;
        notes.innerHTML = `<li>營利事業依法開立統一發票的租賃收入免予扣繳（所得稅法施行細則第 83 條第 2 項），也不扣補充保費。</li>
          <li>房東若為免用統一發票的小規模營業人，不適用免扣，請改選該選項。</li>`;
        setOut(root, { bigLabel: '應付總額（含稅）', big: money(sales + tax) });
        return;
      }

      const fwd = (g) => personForward(g, f);
      const gross = f.mode === 'net'
        ? solveGross(amt, fwd, R.withholding.resident.rate['51'] + R.nhi2.rate + (f.landlord === 'foreign' ? 0.1 : 0))
        : amt;
      const r = fwd(gross);
      table.innerHTML = `
        <tr><td>應付租金（給付總額）</td><td class="n">${fmt(r.gross)}</td></tr>
        <tr><td>扣繳稅額 ${r.w.rate ? (r.w.rate * 100) + '%' : ''}</td><td class="n">− ${fmt(r.w.tax)}</td></tr>
        <tr class="sub"><td colspan="2">${r.w.rule}</td></tr>
        <tr><td>二代健保補充保費</td><td class="n">− ${fmt(r.n.fee)}</td></tr>
        <tr class="sub"><td colspan="2">${r.n.rule}</td></tr>
        <tr class="sum"><td>房東實拿</td><td class="n">${fmt(r.net)}</td></tr>`;
      notes.innerHTML = `
        ${f.landlord === 'foreign'
          ? '<li>非居住者：扣繳稅款自代扣之日起 10 日內繳清，並開具扣繳憑單申報。</li>'
          : '<li>扣繳稅款於次月 10 日前繳納；次年 1 月底前申報、2 月 10 日前填發扣繳憑單（所得稅法第 92 條）。</li>'}
        ${f.landlord === 'small' ? '<li>小規模營業人不開統一發票，不適用施行細則第 83 條免扣規定，仍按 10% 扣繳（依條文推導）。</li>' : ''}
        <li>補充保費由扣費義務人（承租方）於給付時扣取，給付日次月底前繳納（健保法第 31 條）。</li>
        ${f.mode === 'net' && r.net !== amt ? '<li class="bad">四捨五入尾差：無法剛好得到輸入的實拿金額，已取最接近且不低於的總額。</li>' : ''}`;
      setOut(root, f.mode === 'net'
        ? { bigLabel: '應付租金（給付總額）', big: money(r.gross) }
        : { bigLabel: '房東實拿', big: money(r.net) });
    }

    onInput(root, calc);
    calc();
  },
});
