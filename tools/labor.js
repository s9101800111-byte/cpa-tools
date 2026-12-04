// 勞健保計算：依月薪查各保險級距，算員工自付與公司負擔（多人清單）
Core.register({
  id: 'labor',
  icon: '👥',
  title: '勞健保計算',
  kicker: 'CALCULATOR',
  desc: '勞保、健保、勞退、職災保費試算',
  subtitle: '依月薪查投保級距，算出每位員工自付額與公司負擔，可多人加總',
  explain() {
    const { R, fmt, bracketSummary } = Core;
    const L = R.labor, H = R.health, PN = R.pension, O = R.occupational;
    const p = (r) => `${+(r * 100).toFixed(2)}%`;
    return {
      steps: [
        ['查級距（共通規則）', '在級距表找第一個「≥ 計算基礎」的級距；超過最高級取最高級'],
        ['勞保＋就保（全時員工）', `投保薪資 = 查表(max(月薪, 最低工資 ${fmt(R.basicWage.monthly)}), 勞保級距)\n員工 = 四捨五入(投保薪資 × ${p(L.rateOrdinary)} × ${L.share.employee}) + 四捨五入(投保薪資 × ${p(L.rateEmployment)} × ${L.share.employee})\n公司 = 四捨五入(投保薪資 × ${p(L.rateOrdinary)} × ${L.share.employer}) + 四捨五入(投保薪資 × ${p(L.rateEmployment)} × ${L.share.employer})\n勞保費與就保費要分開四捨五入，合併用 12.5% 一次算會在部分級距差 1 元`],
        ['勞保（部分工時）', '級距表改用「部分工時較低級距 ＋ 一般級距」，計算基礎直接用月薪'],
        ['勞保（負責人，有勾選才計）', `投保薪資固定 ${fmt(L.ownerInsured)}；費率只算普通事故 ${p(L.rateOrdinary)}，不含就保`],
        ['職災保險（公司全額）', `投保薪資 = 查表(max(月薪, ${fmt(O.brackets[0])}), 職災級距)；部分工時也不得低於 ${fmt(O.brackets[0])}\n公司 = 四捨五入(投保薪資 × (行業別費率 + 上下班 ${p(O.commuteRate)}))，費率先合併、只四捨五入一次\n負責人：未舉證按 ${fmt(O.ownerDefault)}；舉證時查表(max(月薪, 本人勞保投保薪資))`],
        ['健保（員工）', `投保金額 = 查表(max(月薪, ${fmt(H.brackets[0])}), 健保級距)\n員工 = 四捨五入(投保金額 × ${p(H.rate)} × ${H.share.employee}) × (1 + 眷屬數，最多 ${H.maxDependents})\n公司 = 四捨五入(投保金額 × ${p(H.rate)} × ${H.share.employer} × ${1 + H.avgDependents})`],
        ['健保（負責人）', '投保金額 = 查表(max(月薪, 所選下限), 健保級距)\n本人 = 四捨五入(投保金額 × 費率 × 100%) × (1 + 眷屬數)；公司 0'],
        ['勞退', `提繳工資 = 查表(月薪, 勞退級距)\n公司 = 四捨五入(提繳工資 × ${p(PN.employerRate)})（負責人不提繳）\n自提 = 四捨五入(提繳工資 × 自提%)`],
        ['合計', '個人負擔 = 勞保員工 + 健保員工 + 勞退自提\n公司負擔 = 勞保公司 + 職災 + 健保公司 + 勞退公司\n人事成本 = 薪資合計 + 公司負擔合計'],
      ],
      params: [
        ['最低工資（月）', fmt(R.basicWage.monthly), 'basicWage.monthly'],
        ['勞保普通事故（參加就保者）', p(L.rateOrdinary), 'labor.rateOrdinary'],
        ['就業保險', p(L.rateEmployment), 'labor.rateEmployment'],
        ['勞保負擔（員工／公司）', `${L.share.employee}／${L.share.employer}`, 'labor.share'],
        ['負責人勞保投保薪資', fmt(L.ownerInsured), 'labor.ownerInsured'],
        ['勞保級距', bracketSummary(L.brackets), 'labor.brackets'],
        ['部分工時較低級距', bracketSummary(L.partTimeBrackets), 'labor.partTimeBrackets'],
        ['職災上下班費率', p(O.commuteRate), 'occupational.commuteRate'],
        ['職災行業別費率', O.industries.map((x) => `${x.label} ${p(x.rate)}`).join('<br>'), 'occupational.industries'],
        ['職災級距', bracketSummary(O.brackets), 'occupational.brackets'],
        ['健保費率', p(H.rate), 'health.rate'],
        ['平均眷口數', H.avgDependents, 'health.avgDependents'],
        ['健保負擔（員工／公司／負責人）', `${H.share.employee}／${H.share.employer}／${H.share.owner}`, 'health.share'],
        ['負責人健保下限', H.ownerFloors.map((x) => `${x.label}`).join('<br>'), 'health.ownerFloors'],
        ['健保級距', bracketSummary(H.brackets), 'health.brackets'],
        ['勞退公司提繳率', p(PN.employerRate), 'pension.employerRate'],
        ['勞退級距', bracketSummary(PN.brackets), 'pension.brackets'],
      ],
      code: [['tools/labor.js', 'calcPerson()：單人計算；draw()：清單與合計'], ['assets/core.js', 'bracket()：查級距']],
      notes: [
        '每一項保費各自四捨五入後再加總，與勞保局、健保署分擔金額表的做法相同。',
        '健保、職災沒有部分工時級距，部分工時員工也按最低一級（健保署、勞保局加保申報表說明）。',
        '已用勞保局官方試算核對：29,500 級勞就保 738／2,582、12,540 級 313／1,097、職災 0.15% 為 44。',
      ],
    };
  },
  render(root) {
    const { R, num, fmt, money, esc, bracket, options, readForm, printEl } = Core;
    const L = R.labor, H = R.health, PN = R.pension, O = R.occupational;
    const list = [];
    const pctStr = (r) => (r * 100).toFixed(2).replace(/\.?0+$/, '') + '%';

    root.innerHTML = `
      <div class="cols">
        <div class="no-print">
          <div class="card">
            <h2>公司設定</h2>
            <label class="field"><span>職災保險行業別</span>
              <select data-in="occ">${options(O.industries.map((x, i) => [i, `${x.label}（${pctStr(x.rate + O.commuteRate)}）`]), 0)}</select>
              <small class="hint">費率＝行業別費率＋上下班災害 ${pctStr(O.commuteRate)}，全額由公司負擔。</small></label>
          </div>
          <div class="card" data-form>
            <h2>新增人員</h2>
            <label class="field"><span>姓名（可留空）</span><input type="text" data-in="name"></label>
            <label class="field"><span>身分</span>
              <select data-in="role">${options([
                ['full', '一般員工（全時）'], ['part', '部分工時員工'], ['owner', '負責人（雇主本人）'],
              ], 'full')}</select></label>
            <label class="field"><span>月薪（元）</span><input type="number" data-in="salary" value="${R.basicWage.monthly}" min="0" step="100">
              <small class="hint" data-hint="salary"></small></label>
            <div class="owner-only hidden">
              <label class="field"><span>負責人健保投保條件</span>
                <select data-in="ownerFloor">${options(H.ownerFloors.map((x, i) => [i, x.label]), 0)}</select>
                <small class="hint">舉證時以月薪與下限取高者查級距；也不得低於所屬員工的最高投保金額。</small></label>
              <label class="check"><input type="checkbox" data-in="ownerLabor"> 負責人參加勞保（實際從事勞動者，不含就保）</label>
            </div>
            <div class="row">
              <label class="field"><span>健保眷屬人數</span><input type="number" data-in="deps" value="0" min="0" max="10">
                <small class="hint">自付額最多計 ${H.maxDependents} 口</small></label>
              <label class="field"><span>勞退自提（%）</span><input type="number" data-in="vol" value="0" min="0" max="6" step="1"></label>
            </div>
            <button class="btn" data-act="add">＋ 加入清單</button>
            <ul class="note">
              <li>勞保：參加就保者 ${pctStr(L.rateOrdinary)}＋就保 ${pctStr(L.rateEmployment)}（合計 ${pctStr(L.rateOrdinary + L.rateEmployment)}），員工 ${L.share.employee * 100}%／公司 ${L.share.employer * 100}%。</li>
              <li>健保：${pctStr(H.rate)}，員工 ${H.share.employee * 100}%／公司 ${H.share.employer * 100}%，公司負擔以平均眷口數 ${H.avgDependents} 計。</li>
              <li>勞退：公司提繳 ${PN.employerRate * 100}%，員工可自願提繳 0–6%。</li>
              <li>負責人：健保全額自付；參加勞保時按 ${fmt(L.ownerInsured)} 申報、不含就保。</li>
              <li>部分工時員工：勞保依薪資適用較低級距；健保、職災沒有部分工時級距，以最低一級 ${fmt(H.brackets[0])} 計。</li>
              <li>年滿 65 歲、外籍人士等特殊身分未分別處理。</li>
            </ul>
          </div>
        </div>
        <div class="card" id="lh-result">
          <div class="row" style="justify-content:space-between;align-items:center">
            <h2 style="margin:0">試算清單</h2>
            <span class="no-print"><button class="btn ghost small" data-act="print">列印</button>
            <button class="btn ghost small" data-act="clear">清空</button></span>
          </div>
          <div style="overflow-x:auto"><table class="lines" style="margin-top:8px">
            <thead><tr><th>姓名</th><th class="n">月薪</th><th class="n">個人負擔</th><th class="n">公司負擔</th><th class="no-print"></th></tr></thead>
            <tbody data-tbody></tbody>
            <tfoot data-tfoot></tfoot>
          </table></div>
          <p class="hint" data-empty>尚未加入人員。</p>
        </div>
      </div>`;

    const tbody = root.querySelector('[data-tbody]');
    const tfoot = root.querySelector('[data-tfoot]');
    const occSel = root.querySelector('[data-in="occ"]');

    function calcPerson(p) {
      const sal = p.salary;
      const isOwner = p.role === 'owner';
      const occ = O.industries[+occSel.value];
      const occRate = occ.rate + O.commuteRate;
      const r = { ...p };

      // 勞保（＋就保）與職災
      r.lIns = r.lEmp = r.lCo = r.oIns = r.oCo = 0;
      if (!isOwner) {
        const table = p.role === 'part' ? L.partTimeBrackets.concat(L.brackets) : L.brackets;
        r.lIns = bracket(p.role === 'part' ? sal : Math.max(sal, R.basicWage.monthly), table);
        // 勞保費、就保費各自四捨五入再相加（與勞保局分擔金額表一致）
        const part = (share) => Math.round(r.lIns * L.rateOrdinary * share) + Math.round(r.lIns * L.rateEmployment * share);
        r.lEmp = part(L.share.employee);
        r.lCo = part(L.share.employer);
        r.oIns = bracket(Math.max(sal, O.brackets[0]), O.brackets);
      } else if (p.ownerLabor) {
        r.lIns = L.ownerInsured;
        r.lEmp = Math.round(r.lIns * L.rateOrdinary * L.share.employee);
        r.lCo = Math.round(r.lIns * L.rateOrdinary * L.share.employer);
        // 未舉證按災保最高級；舉證時以月薪查級距，但不得低於本人勞保投保薪資
        r.oIns = p.ownerFloor === 0 ? O.ownerDefault : bracket(Math.max(sal, r.lIns), O.brackets);
      }
      r.oCo = Math.round(r.oIns * occRate);

      // 健保
      const deps = Math.min(Math.max(0, p.deps), H.maxDependents);
      const floor = isOwner ? H.ownerFloors[p.ownerFloor].floor : H.brackets[0];
      r.hIns = bracket(Math.max(sal, floor), H.brackets);
      r.hEmp = Math.round(r.hIns * H.rate * (isOwner ? H.share.owner : H.share.employee)) * (1 + deps);
      r.hCo = isOwner ? 0 : Math.round(r.hIns * H.rate * H.share.employer * (1 + H.avgDependents));

      // 勞退
      r.pIns = bracket(sal, PN.brackets);
      r.pCo = isOwner ? 0 : Math.round(r.pIns * PN.employerRate);
      r.pEmp = Math.round(r.pIns * Math.min(6, Math.max(0, p.vol)) / 100);

      r.emp = r.lEmp + r.hEmp + r.pEmp;
      r.co = r.lCo + r.oCo + r.hCo + r.pCo;
      return r;
    }

    function draw() {
      const rows = list.map(calcPerson);
      root.querySelector('[data-empty]').classList.toggle('hidden', rows.length > 0);
      tbody.innerHTML = rows.map((r, i) => `
        <tr><td>${esc(r.name) || '人員 ' + (i + 1)}<br><small class="hint">${{ full: '全時', part: '部分工時', owner: '負責人' }[r.role]}</small></td>
          <td class="n">${fmt(r.salary)}</td><td class="n">${fmt(r.emp)}</td><td class="n">${fmt(r.co)}</td>
          <td class="no-print"><button class="btn ghost small" data-del="${i}">×</button></td></tr>
        <tr class="sub"><td colspan="5">
          勞保 ${r.lIns ? fmt(r.lIns) + '（個人 ' + fmt(r.lEmp) + '／公司 ' + fmt(r.lCo) + '）' : '未投保'}・
          職災 ${r.oIns ? fmt(r.oIns) + '（公司 ' + fmt(r.oCo) + '）' : '—'}・
          健保 ${fmt(r.hIns)}（個人 ${fmt(r.hEmp)}${r.hCo ? '／公司 ' + fmt(r.hCo) : ''}）・
          勞退 ${fmt(r.pIns)}（${r.pCo ? '公司 ' + fmt(r.pCo) : '未提繳'}${r.pEmp ? '／自提 ' + fmt(r.pEmp) : ''}）
        </td></tr>`).join('');
      const tSal = rows.reduce((s, r) => s + r.salary, 0);
      const tEmp = rows.reduce((s, r) => s + r.emp, 0);
      const tCo = rows.reduce((s, r) => s + r.co, 0);
      tfoot.innerHTML = rows.length ? `
        <tr class="sum"><td>合計</td><td class="n">${fmt(tSal)}</td><td class="n">${fmt(tEmp)}</td><td class="n">${fmt(tCo)}</td><td></td></tr>
        <tr class="sub"><td colspan="5">公司每月人事成本（薪資＋公司負擔）：${money(tSal + tCo)}</td></tr>` : '';
    }

    const form = root.querySelector('[data-form]');
    const hint = root.querySelector('[data-hint="salary"]');
    form.addEventListener('input', () => {
      const f = readForm(root);
      root.querySelector('.owner-only').classList.toggle('hidden', f.role !== 'owner');
      const s = num(f.salary);
      hint.textContent = f.role === 'full' && s > 0 && s < R.basicWage.monthly
        ? `低於 ${R.year} 年最低工資 ${fmt(R.basicWage.monthly)} 元，全時員工不得低於此數` : '';
    });
    form.addEventListener('change', () => form.dispatchEvent(new Event('input')));
    occSel.addEventListener('change', draw);

    root.querySelector('[data-act="add"]').onclick = () => {
      const f = readForm(root);
      list.push({
        name: f.name.trim(), role: f.role, salary: Math.max(0, Math.round(num(f.salary))),
        deps: Math.round(num(f.deps)), vol: num(f.vol), ownerFloor: +f.ownerFloor, ownerLabor: f.ownerLabor,
      });
      root.querySelector('[data-in="name"]').value = '';
      draw();
    };
    root.querySelector('[data-act="clear"]').onclick = () => { list.length = 0; draw(); };
    root.querySelector('[data-act="print"]').onclick = () => printEl(root.querySelector('#lh-result'));
    tbody.addEventListener('click', (e) => {
      if (e.target.dataset.del !== undefined) { list.splice(+e.target.dataset.del, 1); draw(); }
    });
    draw();
  },
});
