// 實用工具箱：常用小計算，各自獨立即時計算
Core.register({
  id: 'utils',
  icon: '🧰',
  title: '實用工具箱',
  kicker: 'UTILITIES',
  desc: '大寫金額、統編檢核、日期與貸款等',
  subtitle: '數字轉大寫、營業稅換算、統編檢核、民國西元、工作日、日期加減、貸款月付金、直線法折舊',
  explain() {
    const { R } = Core;
    return {
      steps: [
        ['數字轉中文大寫', '每 4 位一組（個、萬、億、兆），組內用拾佰仟；組內或組間有空位時補一個「零」；結尾加「元整」'],
        ['營業稅換算', `未稅 → 稅額 = 四捨五入(金額 × ${R.vat.rate})，含稅 = 金額 + 稅額\n含稅 → 未稅 = 四捨五入(金額 ÷ ${1 + R.vat.rate})，稅額 = 金額 − 未稅`],
        ['統一編號檢核（112 年新制）', '8 位數字依序乘以權數 1,2,1,2,1,2,4,1\n每個乘積的十位數 + 個位數相加，全部加總\n總和可被 5 整除 → 正確\n第 7 位是 7 時，總和 + 1 可被 5 整除也算正確'],
        ['民國／西元', '西元 = 民國 + 1911'],
        ['工作日', '含頭尾逐日計算，扣除週六、週日與自行列出的假日'],
        ['日期加減', '起始日加上天數（可為負數），同時顯示民國日期與星期'],
        ['貸款月付金（本息平均攤還）', '月利率 r = 年利率 ÷ 12，期數 n\n月付金 = 本金 × r ÷ (1 − (1 + r)^−n)；利率 0 時 = 本金 ÷ n\n總利息 = 月付金 × n − 本金'],
        ['直線法折舊', '每年折舊 = (取得成本 − 殘值) ÷ 耐用年數；每月 = 每年 ÷ 12'],
      ],
      params: [['營業稅率', `${R.vat.rate * 100}%`, 'vat.rate']],
      code: [
        ['tools/utils.js', 'fns 物件：每個小工具一個函式'],
        ['assets/core.js', 'chineseUpper()、checkUBN()'],
      ],
      notes: ['國定假日與補班日每年不同，工作日計算不內建，請自行填入。'],
    };
  },
  render(root) {
    const { R, num, fmt, chineseUpper, checkUBN } = Core;
    const today = new Date().toISOString().slice(0, 10);

    root.innerHTML = `
      <div class="util-grid">
        <div class="card" data-u="upper"><h2>數字轉中文大寫</h2>
          <input type="number" data-i="n" value="12345" min="0"><div class="util-out" data-o></div></div>

        <div class="card" data-u="vat"><h2>營業稅換算（${R.vat.rate * 100}%）</h2>
          <div class="row">
            <label class="field"><span>金額</span><input type="number" data-i="n" value="10000" min="0"></label>
            <label class="field"><span>輸入的是</span><select data-i="m"><option value="ex">未稅</option><option value="in">含稅</option></select></label>
          </div><div class="util-out" data-o></div></div>

        <div class="card" data-u="ubn"><h2>統一編號檢核</h2>
          <input type="text" data-i="n" maxlength="8" placeholder="8 位數字" inputmode="numeric"><div class="util-out" data-o></div>
          <p class="hint">依財政部 112 年起新制（可被 5 整除）檢核，只驗格式，不代表此統編已登記。</p></div>

        <div class="card" data-u="roc"><h2>民國／西元換算</h2>
          <div class="row">
            <label class="field"><span>年份</span><input type="number" data-i="n" value="${new Date().getFullYear() - 1911}"></label>
            <label class="field"><span>輸入的是</span><select data-i="m"><option value="roc">民國</option><option value="ad">西元</option></select></label>
          </div><div class="util-out" data-o></div></div>

        <div class="card" data-u="workday"><h2>工作日計算</h2>
          <div class="row">
            <label class="field"><span>開始</span><input type="date" data-i="s" value="${today}"></label>
            <label class="field"><span>結束</span><input type="date" data-i="e" value="${today}"></label>
          </div>
          <label class="field"><span>另外排除的假日（每行一個日期，例 2026-10-10）</span><textarea data-i="h" rows="2"></textarea></label>
          <div class="util-out" data-o></div><p class="hint">含頭尾，扣除週六日與上方列出的日期；國定假日與補班日請自行填入。</p></div>

        <div class="card" data-u="dateadd"><h2>日期加減</h2>
          <div class="row">
            <label class="field"><span>起始日</span><input type="date" data-i="d" value="${today}"></label>
            <label class="field"><span>加減天數</span><input type="number" data-i="n" value="30"></label>
          </div><div class="util-out" data-o></div></div>

        <div class="card" data-u="loan"><h2>貸款月付金（本息平均攤還）</h2>
          <div class="row">
            <label class="field"><span>貸款金額</span><input type="number" data-i="p" value="1000000" min="0"></label>
            <label class="field"><span>年利率（%）</span><input type="number" data-i="r" value="2.5" step="0.01" min="0"></label>
            <label class="field"><span>期數（月）</span><input type="number" data-i="n" value="240" min="1"></label>
          </div><div class="util-out" data-o></div></div>

        <div class="card" data-u="dep"><h2>直線法（平均法）折舊</h2>
          <div class="row">
            <label class="field"><span>取得成本</span><input type="number" data-i="c" value="300000" min="0"></label>
            <label class="field"><span>殘值</span><input type="number" data-i="s" value="0" min="0"></label>
            <label class="field"><span>耐用年數</span><input type="number" data-i="y" value="5" min="1"></label>
          </div><div class="util-out" data-o></div></div>
      </div>`;

    const fns = {
      upper: (v) => chineseUpper(v.n),
      vat: (v) => {
        const a = num(v.n), r = R.vat.rate;
        if (v.m === 'ex') { const t = Math.round(a * r); return `稅額 ${fmt(t)}，含稅 ${fmt(a + t)}`; }
        const ex = Math.round(a / (1 + r)); return `未稅 ${fmt(ex)}，稅額 ${fmt(a - ex)}`;
      },
      ubn: (v) => {
        if (!v.n) return '';
        const c = checkUBN(v.n);
        return c.ok ? '✅ 檢查碼正確' : `❌ ${c.reason}`;
      },
      roc: (v) => {
        const y = Math.round(num(v.n));
        return v.m === 'roc' ? `西元 ${y + 1911} 年` : `民國 ${y - 1911} 年`;
      },
      workday: (v) => {
        const s = new Date(v.s), e = new Date(v.e);
        if (isNaN(s) || isNaN(e)) return '';
        const hol = new Set(String(v.h || '').split(/[\s,，]+/).filter(Boolean));
        const [a, b] = s <= e ? [s, e] : [e, s];
        let n = 0, cal = 0;
        for (let d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
          cal++;
          const key = d.toISOString().slice(0, 10);
          if (d.getDay() !== 0 && d.getDay() !== 6 && !hol.has(key)) n++;
        }
        return `${n} 個工作日（日曆天 ${cal} 天）`;
      },
      dateadd: (v) => {
        const d = new Date(v.d);
        if (isNaN(d)) return '';
        d.setDate(d.getDate() + Math.round(num(v.n)));
        const w = '日一二三四五六'[d.getDay()];
        return `${d.toISOString().slice(0, 10)}（民國 ${d.getFullYear() - 1911} 年 ${d.getMonth() + 1} 月 ${d.getDate()} 日，星期${w}）`;
      },
      loan: (v) => {
        const p = num(v.p), n = Math.max(1, Math.round(num(v.n))), r = num(v.r) / 100 / 12;
        const m = r === 0 ? p / n : (p * r) / (1 - Math.pow(1 + r, -n));
        return `每月 ${fmt(m)} 元，總利息 ${fmt(m * n - p)} 元`;
      },
      dep: (v) => {
        const y = Math.max(1, num(v.y));
        const yr = (num(v.c) - num(v.s)) / y;
        return `每年 ${fmt(yr)} 元，每月 ${fmt(yr / 12)} 元`;
      },
    };

    function run(card) {
      const v = {};
      card.querySelectorAll('[data-i]').forEach((el) => { v[el.dataset.i] = el.value; });
      card.querySelector('[data-o]').textContent = fns[card.dataset.u](v);
    }
    root.querySelectorAll('[data-u]').forEach((card) => {
      card.addEventListener('input', () => run(card));
      card.addEventListener('change', () => run(card));
      run(card);
    });
  },
});
