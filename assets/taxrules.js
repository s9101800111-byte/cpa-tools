// 扣繳與二代健保補充保費規則：租金、執行業務、勞務報酬單共用，數字一律讀 RATES
(function () {
  const R = window.RATES;
  const W = R.withholding;
  const N = R.nhi2;

  // 所得類別代號與名稱
  const TYPES = {
    '50': '薪資所得（兼職）',
    '9A': '執行業務所得',
    '9B': '稿費、演講鐘點費',
    '51': '租賃所得',
    '92': '其他所得',
  };

  // 扣繳稅額。resident: true＝境內居住者
  function withholding(code, gross, resident) {
    gross = Math.round(gross);
    if (gross <= 0) return { tax: 0, rate: 0, rule: '' };
    if (resident) {
      if (code === '50') {
        if (gross < W.resident.salaryThreshold) {
          return { tax: 0, rate: 0, rule: `兼職所得每次給付未達起扣標準 ${W.resident.salaryThreshold.toLocaleString()} 元，免扣繳` };
        }
        return { tax: Math.round(gross * W.resident.salaryRate), rate: W.resident.salaryRate, rule: `兼職所得按給付額 ${W.resident.salaryRate * 100}% 扣繳` };
      }
      if (code === '92') return { tax: 0, rate: 0, rule: '居住者其他所得免扣繳，僅需申報免扣繳憑單' };
      const rate = W.resident.rate[code];
      const tax = Math.round(gross * rate);
      if (tax <= W.resident.exemptTaxMax) {
        return { tax: 0, rate: 0, rule: `單次應扣稅額未超過 ${W.resident.exemptTaxMax.toLocaleString()} 元，免扣繳` };
      }
      return { tax, rate, rule: `按給付額 ${rate * 100}% 扣繳` };
    }
    // 非居住者
    if (code === '50') {
      const cap = R.basicWage.monthly * W.nonResident.salaryLowMultiple;
      const rate = gross <= cap ? W.nonResident.salaryLowRate : W.nonResident.salaryRate;
      return { tax: Math.round(gross * rate), rate, rule: gross <= cap
        ? `全月薪資未超過基本工資 ${W.nonResident.salaryLowMultiple} 倍（${cap.toLocaleString()} 元），按 ${rate * 100}%`
        : `非居住者薪資按 ${rate * 100}%` };
    }
    if (code === '92') {
      return { tax: 0, rate: 0, rule: `非居住者其他所得不扣繳，由所得人按 ${W.nonResident.otherSelfFileRate * 100}% 自行申報納稅（扣繳率標準第 11 條第 5 項）` };
    }
    if (code === '9B' && gross <= W.nonResident.manuscriptExempt) {
      return { tax: 0, rate: 0, rule: `非居住者稿費等單次未超過 ${W.nonResident.manuscriptExempt.toLocaleString()} 元免扣繳` };
    }
    const rate = W.nonResident.rate[code];
    return { tax: Math.round(gross * rate), rate, rule: `非居住者按給付額 ${rate * 100}% 扣繳` };
  }

  // 二代健保補充保費。insured: 所得人要不要扣（有健保身分、且非免扣對象）
  function nhi2(code, gross, insured) {
    gross = Math.round(gross);
    if (!insured || gross <= 0) return { fee: 0, rule: insured ? '' : '不扣取補充保費' };
    if (code === '92') return { fee: 0, rule: '其他所得不屬補充保費扣費項目' };
    const thr = code === '50' ? R.basicWage.monthly : N.threshold;
    if (gross < thr) return { fee: 0, rule: `單次給付未達 ${thr.toLocaleString()} 元，不扣補充保費` };
    const base = Math.min(gross, N.maxBase);
    return { fee: Math.round(base * N.rate), rule: `單次給付達 ${thr.toLocaleString()} 元，按 ${(N.rate * 100).toFixed(2)}% 扣取` };
  }

  // 計算說明共用段落：codes 指定要列出哪些所得類別
  function explainParts(codes) {
    const f = (n) => n.toLocaleString('zh-TW');
    const p = (r) => `${+(r * 100).toFixed(2)}%`;
    const has = (c) => codes.includes(c);
    const steps = [];
    const params = [];
    const resRates = codes.filter((c) => W.resident.rate[c]);
    if (resRates.length) {
      steps.push(['扣繳（居住者）：' + resRates.join('、'),
        `應扣稅額 = 四捨五入(給付總額 × 扣繳率)\n若應扣稅額 ≤ ${f(W.resident.exemptTaxMax)} → 免扣繳（10% 的項目等於單次給付 ≤ ${f(W.resident.exemptTaxMax / 0.1)}）`]);
      resRates.forEach((c) => params.push([`居住者 ${c} 扣繳率`, p(W.resident.rate[c]), `withholding.resident.rate['${c}']`]));
      params.push(['免扣繳稅額上限', f(W.resident.exemptTaxMax), 'withholding.resident.exemptTaxMax']);
    }
    if (has('50')) {
      steps.push(['扣繳（居住者）：50 兼職薪資', `給付額 ≥ ${f(W.resident.salaryThreshold)} → 扣 ${p(W.resident.salaryRate)}；未達免扣`]);
      params.push(['兼職所得扣繳率', p(W.resident.salaryRate), 'withholding.resident.salaryRate']);
      params.push(['兼職所得起扣金額', f(W.resident.salaryThreshold), 'withholding.resident.salaryThreshold']);
    }
    if (has('92')) steps.push(['扣繳（居住者）：92 其他所得', '不扣繳，只申報免扣繳憑單']);
    const nrLines = [];
    if (has('50')) nrLines.push(`50 薪資：全月 ≤ 最低工資 × ${W.nonResident.salaryLowMultiple}（${f(R.basicWage.monthly * W.nonResident.salaryLowMultiple)}）→ ${p(W.nonResident.salaryLowRate)}，否則 ${p(W.nonResident.salaryRate)}`);
    codes.filter((c) => W.nonResident.rate[c]).forEach((c) => nrLines.push(`${c}：${p(W.nonResident.rate[c])}，沒有免扣門檻`));
    if (has('9B')) nrLines.push(`9B 稿費演講：單次 ≤ ${f(W.nonResident.manuscriptExempt)} 免扣`);
    if (has('92')) nrLines.push(`92 其他所得：給付人不扣繳，所得人按 ${p(W.nonResident.otherSelfFileRate)} 自行申報`);
    if (nrLines.length) nrLines.push('非居住者扣繳稅款：自代扣之日起 10 日內繳清');
    if (nrLines.length) {
      steps.push(['扣繳（非居住者）', nrLines.join('\n')]);
      codes.filter((c) => W.nonResident.rate[c]).forEach((c) => params.push([`非居住者 ${c} 扣繳率`, p(W.nonResident.rate[c]), `withholding.nonResident.rate['${c}']`]));
      if (has('50')) params.push(['非居住者薪資 18%／6%／倍數', `${p(W.nonResident.salaryRate)}／${p(W.nonResident.salaryLowRate)}／${W.nonResident.salaryLowMultiple}`, 'withholding.nonResident.salaryRate / salaryLowRate / salaryLowMultiple']);
      if (has('92')) params.push(['非居住者其他所得自行申報稅率', p(W.nonResident.otherSelfFileRate), 'withholding.nonResident.otherSelfFileRate']);
      if (has('9B')) params.push(['非居住者稿費免扣上限', f(W.nonResident.manuscriptExempt), 'withholding.nonResident.manuscriptExempt']);
    }
    steps.push(['二代健保補充保費',
      `門檻：${has('50') ? `兼職薪資 ≥ 最低工資 ${f(R.basicWage.monthly)}；` : ''}其他項目單次給付 ≥ ${f(N.threshold)}\n補充保費 = 四捨五入(min(給付總額, ${f(N.maxBase)}) × ${p(N.rate)})\n非居住者、免扣對象（已在職業工會投保等）不扣${has('92') ? '\n92 其他所得不屬扣費項目' : ''}`]);
    params.push(['補充保費費率', p(N.rate), 'nhi2.rate']);
    params.push(['補充保費單次門檻', f(N.threshold), 'nhi2.threshold']);
    params.push(['補充保費單次上限', f(N.maxBase), 'nhi2.maxBase']);
    if (has('50')) params.push(['最低工資（月）', f(R.basicWage.monthly), 'basicWage.monthly']);
    return { steps, params };
  }

  window.TaxRules = { TYPES, withholding, nhi2, explainParts };
})();
