// 公司設立預算：政府規費（依費率檔）＋ 代辦／簽證服務費（依自訂報價）
Core.register({
  id: 'setup_budget',
  icon: '🏢',
  title: '公司設立預算',
  kicker: 'PLANNING',
  desc: '試算設立規費與簽證、代辦費用',
  subtitle: '估算開公司要付的政府規費、會計師資本額簽證與代辦費用',
  explain() {
    const { R, fmt } = Core;
    const S = R.setup, P = R.pricing;
    return {
      steps: [
        ['名稱預查費', `線上 ${fmt(S.namePrecheck.online)} 元；紙本 ${fmt(S.namePrecheck.paper)} 元`],
        ['設立登記費：有限公司、股份有限公司',
          `登記費 = max(${fmt(S.regMin)}, ${S.regRemainder === 'ceil' ? '無條件進位' : '無條件捨去'}(資本額 ÷ ${fmt(S.regPerUnit)}))\n線上申請再減 ${fmt(S.onlineRegDiscount)}\n股份有限公司用「實收資本額」`],
        ['設立登記費：分公司', `定額 ${fmt(S.branchFee)} 元，線上申請減 ${fmt(S.onlineRegDiscount)}`],
        ['設立登記費：行號（獨資、合夥）', `每件 ${fmt(S.soleFee)} 元，線上申請 × ${S.soleOnlineFactor}（減徵二成）`],
        ['代辦費（自訂報價）', `依公司型態取基本價；資本額超過門檻再加價\n${P.agentCapitalSurcharge.map((s) => `資本額 > ${fmt(s.over)}：+${fmt(s.add)}`).join('\n')}`],
        ['資本額簽證費（自訂報價）', `依資本額找第一個「≤ 上限」的級距\n${P.verifyTiers.map((t) => `≤ ${t.upTo === Infinity ? '以上' : fmt(t.upTo)}：${fmt(t.fee)}`).join('\n')}\n分公司不適用`],
        ['合計', '預查費 + 登記費 + 代辦費 + 簽證費 + 刻章費'],
      ],
      params: [
        ['預查費（線上／紙本）', `${fmt(S.namePrecheck.online)}／${fmt(S.namePrecheck.paper)}`, 'setup.namePrecheck'],
        ['登記費計算單位', `每 ${fmt(S.regPerUnit)} 元收 1 元`, 'setup.regPerUnit'],
        ['登記費最低額', fmt(S.regMin), 'setup.regMin'],
        ['零頭處理', S.regRemainder === 'ceil' ? '無條件進位' : '無條件捨去', "setup.regRemainder（'floor' 或 'ceil'）"],
        ['線上申請減收', fmt(S.onlineRegDiscount), 'setup.onlineRegDiscount'],
        ['分公司登記費', fmt(S.branchFee), 'setup.branchFee'],
        ['行號登記費／線上折數', `${fmt(S.soleFee)}／× ${S.soleOnlineFactor}`, 'setup.soleFee / soleOnlineFactor'],
        ['代辦基本價（有限／股份／分公司／行號）', ['ltd', 'corp', 'branch', 'sole'].map((k) => fmt(P.agentBase[k])).join('／'), 'pricing.agentBase'],
        ['代辦加價門檻', P.agentCapitalSurcharge.map((s) => `>${fmt(s.over)} +${fmt(s.add)}`).join('、'), 'pricing.agentCapitalSurcharge'],
        ['簽證費級距', `${P.verifyTiers.length} 級`, 'pricing.verifyTiers'],
        ['刻章費', fmt(P.seals), 'pricing.seals'],
      ],
      code: [['tools/setup_budget.js', 'calc()：所有金額在這個函式算出']],
      notes: [
        `法源：${S.source}、第 6 條（線上減收）；商業登記規費收費準則（行號）。`,
        '「每 4,000 元收 1 元」的零頭處理方式法規未明定，本試算預設捨去；兩種做法最多差 1 元，資本額 400 萬以下都落在最低 1,000 元。',
        '線上申請 1,000 元的案件為 700 元，由規費準則第 3、6 條相減推得。',
        '代辦、簽證、刻章是事務所報價，不是法定費用，請改成實際報價。',
      ],
    };
  },
  render(root) {
    const { R, num, fmt, money, options, setOut, readForm, onInput, printEl } = Core;
    const S = R.setup;
    const P = R.pricing;

    root.innerHTML = `
      <div class="cols">
        <div class="card no-print">
          <h2>基本資料</h2>
          <label class="field"><span>公司型態</span>
            <select data-in="type">${options([
              ['ltd', '有限公司'], ['corp', '股份有限公司'], ['branch', '分公司（本公司已設立）'], ['sole', '行號（獨資、合夥）'],
            ], 'ltd')}</select></label>
          <label class="field"><span data-out="capLabel">資本額（元）</span>
            <input type="number" data-in="capital" value="500000" min="0" step="10000">
            <small class="hint" data-out="capitalHint"></small></label>
          <label class="field"><span>申請方式</span>
            <select data-in="online">${options([
              ['1', '線上申請（規費較低）'], ['0', '紙本申請'],
            ], '1')}</select></label>
          <h2 style="margin-top:16px">委託項目</h2>
          <label class="check"><input type="checkbox" data-in="agent" checked> 設立登記代辦（含稅籍登記）</label>
          <label class="check"><input type="checkbox" data-in="verify" checked> 資本額簽證</label>
          <label class="check"><input type="checkbox" data-in="misc" checked> 刻印章（大小章、發票章）</label>
        </div>
        <div class="card" id="sb-result">
          <div class="total"><div class="label">預估開辦總費用</div><div class="value" data-out="total">—</div></div>
          <table class="lines">
            <tr class="group"><td colspan="2">政府規費</td></tr>
            <tr><td>名稱及所營事業預查</td><td class="n" data-out="feeName"></td></tr>
            <tr><td data-out="regLabel">設立登記費</td><td class="n" data-out="feeReg"></td></tr>
            <tr class="group"><td colspan="2">專業服務費（依報價）</td></tr>
            <tr><td>設立登記代辦</td><td class="n" data-out="feeAgent"></td></tr>
            <tr><td>資本額簽證</td><td class="n" data-out="feeVerify"></td></tr>
            <tr class="group"><td colspan="2">其他</td></tr>
            <tr><td>刻印章</td><td class="n" data-out="feeMisc"></td></tr>
            <tr class="sum"><td>合計</td><td class="n" data-out="total2"></td></tr>
          </table>
          <ul class="note">
            <li>公司設立登記費為資本額每 ${fmt(S.regPerUnit)} 元收 1 元（不足 ${fmt(S.regPerUnit)} 的零頭不計，法規未明定），未滿 ${fmt(S.regMin)} 元以 ${fmt(S.regMin)} 元計；線上申請每件減收 ${fmt(S.onlineRegDiscount)} 元（${S.source}、第 6 條）。實際金額以一站式線上申請系統計算為準。</li>
            <li>名稱預查線上 ${fmt(S.namePrecheck.online)} 元、紙本 ${fmt(S.namePrecheck.paper)} 元。分公司設立登記費定額 ${fmt(S.branchFee)} 元；行號設立每件 ${fmt(S.soleFee)} 元，線上申請減徵二成。</li>
            <li>專業服務費與刻章費為本站預設報價（data/rates.js 的 pricing 區），可依實際報價修改。</li>
          </ul>
          <p class="no-print" style="margin-top:12px"><button class="btn ghost small" data-act="print">列印試算明細</button></p>
        </div>
      </div>`;

    const verifyRow = root.querySelector('[data-in="verify"]');

    function calc() {
      const f = readForm(root);
      const cap = Math.max(0, num(f.capital));
      const isBranch = f.type === 'branch';
      const isSole = f.type === 'sole';
      const online = f.online === '1';
      verifyRow.disabled = isBranch;

      const feeName = online ? S.namePrecheck.online : S.namePrecheck.paper;
      let feeReg;
      if (isSole) feeReg = Math.round(S.soleFee * (online ? S.soleOnlineFactor : 1));
      else if (isBranch) feeReg = S.branchFee - (online ? S.onlineRegDiscount : 0);
      else {
        const units = S.regRemainder === 'ceil' ? Math.ceil(cap / S.regPerUnit) : Math.floor(cap / S.regPerUnit);
        feeReg = Math.max(S.regMin, units) - (online ? S.onlineRegDiscount : 0);
      }

      let feeAgent = 0;
      if (f.agent) {
        feeAgent = P.agentBase[f.type];
        for (const step of P.agentCapitalSurcharge) if (!isBranch && cap > step.over) feeAgent += step.add;
      }
      let feeVerify = 0;
      if (f.verify && !isBranch) {
        const tier = P.verifyTiers.find((t) => cap <= t.upTo);
        feeVerify = tier ? tier.fee : P.verifyTiers[P.verifyTiers.length - 1].fee;
      }
      const feeMisc = f.misc ? P.seals : 0;
      const total = feeName + feeReg + feeAgent + feeVerify + feeMisc;

      setOut(root, {
        capLabel: f.type === 'corp' ? '實收資本額（元）' : '資本額（元）',
        capitalHint: cap ? `約 ${(cap / 10000).toLocaleString('zh-TW')} 萬元` : '',
        feeName: fmt(feeName),
        regLabel: (isSole ? '商業設立登記費（每件）' : isBranch ? '分公司設立登記費（定額）' : `設立登記費（資本額 ÷ ${fmt(S.regPerUnit)}）`) + (online ? '・線上' : ''),
        feeReg: fmt(feeReg),
        feeAgent: fmt(feeAgent),
        feeVerify: isBranch ? '不適用' : fmt(feeVerify),
        feeMisc: fmt(feeMisc),
        total: money(total),
        total2: fmt(total),
      });
    }

    onInput(root, calc);
    root.querySelector('[data-act="print"]').onclick = () => printEl(root.querySelector('#sb-result'));
    calc();
  },
});
