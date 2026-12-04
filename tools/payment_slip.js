// 勞務報酬單：依所得類別算扣繳與補充保費，產生可列印的領款單
Core.register({
  id: 'payment_slip',
  icon: '📝',
  title: '勞務報酬單',
  kicker: 'GENERATOR',
  desc: '產生勞務報酬領款單並計算扣繳',
  subtitle: '支付兼職、講師、外包報酬時，算出扣繳與補充保費並列印領款單',
  explain() {
    const t = window.TaxRules.explainParts(['50', '9A', '9B', '92']);
    return {
      steps: [
        ...t.steps,
        ['實領金額', '給付總額 − 代扣所得稅 − 代扣補充保費'],
        ['實領金額大寫', '實領金額轉成財務大寫'],
      ],
      params: t.params,
      code: [
        ['tools/payment_slip.js', 'calc()：計算並填入領款單'],
        ['assets/taxrules.js', 'withholding()、nhi2()'],
      ],
      notes: [
        '非居住者 92 其他所得：給付人不扣繳，由所得人按 20% 自行申報（各類所得扣繳率標準第 11 條第 5 項）。',
        '兼職薪資補充保費只對「非所屬投保單位給付」的薪資扣取；本單位投保員工的獎金改依高額獎金規定（健保法第 31 條）。',
      ],
    };
  },
  render(root) {
    const { num, fmt, esc, chineseUpper, rocDate, options, readForm, onInput, printEl } = Core;
    const T = window.TaxRules;

    root.innerHTML = `
      <div class="cols">
        <div class="no-print">
          <div class="card">
            <h2>所得資料</h2>
            <label class="field"><span>所得類別</span>
              <select data-in="code">${options([
                ['50', '50 薪資所得（兼職）'], ['9A', '9A 執行業務所得'], ['9B', '9B 稿費、演講鐘點費'], ['92', '92 其他所得'],
              ], '9B')}</select></label>
            <label class="field"><span>所得人身分</span>
              <select data-in="resident">${options([['1', '境內居住者'], ['0', '非居住者']], '1')}</select></label>
            <label class="field"><span>給付總額（元）</span><input type="number" data-in="gross" value="25000" min="0"></label>
            <label class="check"><input type="checkbox" data-in="nhi" checked> 需扣二代健保補充保費</label>
            <small class="hint" data-hint="nhi"></small>
          </div>
          <div class="card">
            <h2>單據資料</h2>
            <div class="row">
              <label class="field"><span>給付單位</span><input type="text" data-in="payer"></label>
              <label class="field"><span>給付單位統編</span><input type="text" data-in="payerUbn" maxlength="8"></label>
            </div>
            <label class="field"><span>給付日期</span><input type="date" data-in="date"></label>
            <div class="row">
              <label class="field"><span>領款人</span><input type="text" data-in="payee"></label>
              <label class="field"><span>身分證／居留證號</span><input type="text" data-in="idno" maxlength="10"></label>
            </div>
            <label class="field"><span>戶籍地址</span><input type="text" data-in="addr"></label>
            <label class="field"><span>給付事由</span><input type="text" data-in="reason" placeholder="例：11 月份講座講師費"></label>
          </div>
        </div>
        <div>
          <div class="card" id="ps-paper-wrap">
            <div class="paper">
              <h3>勞務報酬領款單</h3>
              <div class="sub" data-o="date"></div>
              <table>
                <tr><th style="width:28%">給付單位</th><td colspan="3" data-o="payer"></td></tr>
                <tr><th>領款人</th><td data-o="payee"></td><th style="width:22%">身分證號</th><td data-o="idno"></td></tr>
                <tr><th>戶籍地址</th><td colspan="3" data-o="addr"></td></tr>
                <tr><th>所得類別</th><td colspan="3" data-o="type"></td></tr>
                <tr><th>給付事由</th><td colspan="3" data-o="reason"></td></tr>
                <tr><th>給付總額</th><td colspan="3" class="n" data-o="gross"></td></tr>
                <tr><th>代扣所得稅</th><td colspan="3" class="n" data-o="tax"></td></tr>
                <tr><th>代扣補充保費</th><td colspan="3" class="n" data-o="fee"></td></tr>
                <tr><th>實領金額</th><td colspan="3" class="n" data-o="net" style="font-weight:700"></td></tr>
                <tr><th>實領金額大寫</th><td colspan="3" data-o="upper"></td></tr>
              </table>
              <div class="sign"><div>領款人簽章</div><div>經辦人</div><div>核准</div></div>
            </div>
            <ul class="note no-print" data-notes></ul>
            <p class="no-print"><button class="btn ghost small" data-act="print">列印領款單</button></p>
          </div>
        </div>
      </div>`;

    root.querySelector('[data-in="date"]').valueAsDate = new Date();

    function out(k, v) { root.querySelectorAll(`[data-o="${k}"]`).forEach((el) => { el.textContent = v; }); }

    function calc() {
      const f = readForm(root);
      const resident = f.resident === '1';
      const gross = Math.max(0, Math.round(num(f.gross)));
      const w = T.withholding(f.code, gross, resident);
      const n = T.nhi2(f.code, gross, f.nhi && resident);
      const net = gross - w.tax - n.fee;
      out('date', rocDate(f.date));
      out('payer', [f.payer, f.payerUbn && `（統編 ${f.payerUbn}）`].filter(Boolean).join(''));
      out('payee', f.payee); out('idno', f.idno); out('addr', f.addr); out('reason', f.reason);
      out('type', `${f.code} ${T.TYPES[f.code]}${resident ? '' : '（非居住者）'}`);
      out('gross', fmt(gross)); out('tax', fmt(w.tax)); out('fee', fmt(n.fee)); out('net', fmt(net));
      out('upper', chineseUpper(net));
      root.querySelector('[data-hint="nhi"]').textContent = f.code === '50'
        ? '兼職薪資：所得人在本單位未投保健保時才扣；本單位的投保員工免扣。' : '';
      root.querySelector('[data-notes]').innerHTML = `
        <li>扣繳：${esc(w.rule || '—')}</li>
        <li>補充保費：${esc(resident ? (n.rule || '—') : '非居住者通常未具健保身分，不扣')}</li>
        <li>${resident ? '扣繳稅款於次月 10 日前繳納；次年 1 月底前申報、2 月 10 日前填發扣繳憑單' : '非居住者扣繳稅款自代扣之日起 10 日內繳清'}（所得稅法第 92 條）；補充保費於給付日次月底前繳納。</li>`;
    }

    onInput(root, calc);
    root.querySelector('[data-act="print"]').onclick = () => printEl(root.querySelector('#ps-paper-wrap'));
    calc();
  },
});
