// 公司統編查詢：直接呼叫 g0v 公司資料 API（允許跨網域），不需自建後端
(function () {
  const BASE = window.RATES.companyApi;

  const clean = (s) => String(s ?? '').split(/[\r\n\t]+/).map((x) => x.trim()).filter(Boolean).join(' ');
  const ymd = (d) => (d && d.year > 1911 ? `${d.year - 1911}/${String(d.month).padStart(2, '0')}/${String(d.day).padStart(2, '0')}` : '');

  // 把公司、商業兩種格式整理成同一種
  function normalize(raw, ubn) {
    if (!raw) return null;
    const tax = raw['財政部'] || {};
    const name = raw['公司名稱'] || raw['商業名稱'] || tax['營業人名稱'];
    if (!name) return null;
    let biz = raw['所營事業資料'] || raw['營業項目'] || [];
    if (typeof biz === 'string') biz = biz.split(/\r?\n/).map((s) => s.trim()).filter(Boolean).map((s) => ['', s]);
    return {
      ubn: raw['統一編號'] || ubn || '',
      name: clean(name),
      kind: raw['商業名稱'] ? '商業（行號）' : (raw['公司名稱'] ? '公司' : '營業人'),
      status: clean(raw['登記現況'] || raw['公司狀況'] || raw['現況'] || '').replace(/\s*\(.*$/, ''),
      statusFull: clean(raw['公司狀況'] || raw['登記現況'] || raw['現況'] || ''),
      capital: raw['資本總額(元)'] || raw['資本額(元)'] || '',
      paidIn: raw['實收資本額(元)'] || '',
      rep: raw['代表人姓名'] || raw['負責人姓名'] || '',
      addr: clean(raw['公司所在地'] || raw['地址'] || tax['營業地址'] || ''),
      authority: raw['登記機關'] || '',
      founded: ymd(raw['核准設立日期']),
      changed: ymd(raw['最後核准變更日期']),
      biz: Array.isArray(biz) ? biz : [],
      directors: Array.isArray(raw['董監事名單']) ? raw['董監事名單'] : [],
      invoice: tax['使用統一發票'] === 'Y' ? '使用' : (tax['使用統一發票'] === 'N' ? '不使用' : ''),
      industry: Array.isArray(tax['行業']) ? tax['行業'].map((x) => x[1]).join('、') : '',
    };
  }

  async function getJSON(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }

  // 建築師、地政士事務所屬執行業務者，不在公司／商業登記裡，g0v 查不到；改查內政部開業登記（第一次搜尋才載入）
  // 每個檔都是 window[key] = { source, fetched, rows: [[開業證號, 事務所名稱, 所在地, 姓名], ...] }
  const PRO_SOURCES = [
    { key: 'ARCHITECTS', file: 'data/architects.js', label: '建築師', org: '內政部國土管理署' },
    { key: 'LAND_AGENTS', file: 'data/land_agents.js', label: '地政士', org: '內政部地政司' },
  ];
  const loading = {};
  function loadSource(src) {
    if (window[src.key]) return Promise.resolve(window[src.key]);
    if (!loading[src.key]) loading[src.key] = new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = src.file;
      s.onload = () => ok(window[src.key]);
      s.onerror = () => { delete loading[src.key]; fail(new Error(src.file + ' 載入失敗')); };
      document.head.appendChild(s);
    });
    return loading[src.key];
  }
  const norm = (s) => String(s).replace(/\s+/g, '').replace(/臺/g, '台');

  window.CompanyAPI = {
    PRO_SOURCES,
    // 回傳 [{ src, data, list }]，載入失敗的來源略過
    async searchPros(q) {
      const k = norm(q);
      if (!k) return [];
      const got = await Promise.allSettled(PRO_SOURCES.map(loadSource));
      return PRO_SOURCES.map((src, i) => {
        if (got[i].status !== 'fulfilled') return null;
        const data = got[i].value;
        const list = data.rows.filter((r) => norm(r[1]).includes(k) || norm(r[3]) === k)
          .map(([no, name, addr, person]) => ({ no, name, addr, person }));
        return { src, data, list };
      }).filter((x) => x && x.list.length);
    },
    async show(ubn) {
      const j = await getJSON(`${BASE}/show/${encodeURIComponent(ubn)}`);
      return normalize(j.data, ubn);
    },
    async search(q, page = 1) {
      const j = await getJSON(`${BASE}/search?q=${encodeURIComponent(q)}&page=${page}`);
      return { found: j.found || 0, items: (j.data || []).map((d) => normalize(d)).filter(Boolean) };
    },
  };
})();

Core.register({
  id: 'company_lookup',
  icon: '🔎',
  title: '公司統編查詢',
  kicker: 'DATABASE',
  desc: '依統編或名稱查公司登記資料',
  subtitle: '輸入 8 位統一編號或公司名稱關鍵字，查詢登記現況、資本額、負責人與營業項目',
  explain() {
    const R = window.RATES;
    return {
      steps: [
        ['判斷輸入', '剛好 8 位數字 → 當統編查詢；其他 → 當名稱關鍵字搜尋'],
        ['統編查詢', `GET ${R.companyApi}/show/{統編}\n查無資料時，再用統編檢核公式判斷是不是輸入錯誤`],
        ['關鍵字搜尋', `GET ${R.companyApi}/search?q={關鍵字}&page={頁數}\n每頁 10 筆，「載入更多」取下一頁`],
        ['建築師、地政士事務所', '名稱搜尋時同時比對內政部「建築師開業登記資訊」（data/architects.js）與「地政士開業資料」（data/land_agents.js），第一次搜尋才載入\n比對事務所名稱（含）或本人姓名（完全相同）；這類事務所屬執行業務者，沒有統編，也不在公司／商業登記內\n律師、會計師、技師沒有可下載的全國開業名冊，未收錄'],
        ['資料整理', '公司與行號欄位名稱不同（公司名稱／商業名稱、代表人／負責人），統一成同一種格式再顯示\n狀態含「解散、撤銷、廢止、歇業、停業」時以灰色標籤顯示'],
      ],
      params: [
        ['公司資料 API', R.companyApi, 'companyApi'],
        ['建築師開業登記', 'https://data.gov.tw/dataset/9517（更新：node scripts/update-architects.js）', 'data/architects.js'],
        ['地政士開業資料', 'https://data.gov.tw/dataset/25111（更新：node scripts/update-land-agents.js）', 'data/land_agents.js'],
        ['官方查詢連結', R.officialCompanySearch, 'officialCompanySearch'],
      ],
      code: [
        ['tools/company_lookup.js', 'CompanyAPI.show() / search()：呼叫 API；normalize()：整理欄位；card()：顯示卡片'],
        ['assets/core.js', 'checkUBN()：統編檢核'],
      ],
      notes: [
        'g0v API 允許瀏覽器直接呼叫，不需自建後端；經濟部 GCIS API 不允許跨網域呼叫，若要改用需自建轉接 API。',
        '資料可能有數日落差，正式用途請至官方網站核對。',
        '查無結果時列出官方查詢網站（經濟部、財政部稅籍、法務部律師、會計師全聯會、工程會技師），網址在 company_lookup.js 的 OFFICIAL。',
      ],
    };
  },
  render(root) {
    const { esc, checkUBN } = Core;
    const API = window.CompanyAPI;
    let q = '', page = 1, shown = 0, found = 0;

    root.innerHTML = `
      <div class="card">
        <div class="row" style="flex-wrap:nowrap">
          <input type="text" data-in="q" placeholder="統一編號或公司名稱，例如 22099131 或 早餐店">
          <button class="btn" data-act="go" style="white-space:nowrap">查詢</button>
        </div>
        <p class="hint" data-status style="margin:8px 0 0">資料來源：g0v 台灣公司資料（彙整自經濟部商工登記公示資料與財政部營業稅籍資料），可能有數日落差，正式用途請至
          <a href="${esc(window.RATES.officialCompanySearch)}" target="_blank" rel="noopener">經濟部商工登記公示資料查詢</a> 核對。
          建築師、地政士事務所另查內政部<a href="https://data.gov.tw/dataset/9517" target="_blank" rel="noopener">建築師開業登記資訊</a>、<a href="https://data.gov.tw/dataset/25111" target="_blank" rel="noopener">地政士開業資料</a>。</p>
      </div>
      <div data-results style="margin-top:14px"></div>
      <p class="hidden" data-more-wrap><button class="btn ghost" data-act="more">載入更多</button></p>`;

    const input = root.querySelector('[data-in="q"]');
    const results = root.querySelector('[data-results]');
    const moreWrap = root.querySelector('[data-more-wrap]');

    function card(c) {
      const off = /解散|撤銷|廢止|歇業|停業/.test(c.statusFull);
      const kv = [
        ['統一編號', c.ubn], ['類型', c.kind], ['代表人', c.rep], ['資本總額', c.capital && c.capital + ' 元'],
        ['實收資本額', c.paidIn && c.paidIn + ' 元'], ['所在地', c.addr], ['登記機關', c.authority],
        ['核准設立', c.founded], ['最後變更', c.changed], ['統一發票', c.invoice], ['稅籍行業', c.industry],
        ['狀況說明', c.statusFull !== c.status ? c.statusFull : ''],
      ].filter(([, v]) => v);
      return `
        <div class="result-card">
          <h3><span>${esc(c.name)}</span>${c.status ? `<span class="tag${off ? ' off' : ''}">${esc(c.status)}</span>` : ''}</h3>
          <dl class="kv">${kv.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
          ${c.biz.length ? `<details><summary>所營事業（${c.biz.length} 項）</summary>
            <ul class="note">${c.biz.map((b) => `<li>${esc(b[0])} ${esc(b[1])}</li>`).join('')}</ul></details>` : ''}
          ${c.directors.length ? `<details><summary>董監事（${c.directors.length} 位）</summary>
            <ul class="note">${c.directors.map((d) => `<li>${esc(d['職稱'])}：${esc(d['姓名'])}${d['所代表法人'] ? '（' + esc(d['所代表法人']) + '）' : ''}</li>`).join('')}</ul></details>` : ''}
        </div>`;
    }

    const PRO_MAX = 20;
    function proCard(a, label) {
      const kv = [[label, a.person], ['開業證號', a.no], ['所在地', a.addr], ['統一編號', '無（執行業務者不辦公司／商業登記）']];
      return `
        <div class="result-card">
          <h3><span>${esc(a.name)}</span><span class="tag">${esc(label)}開業</span></h3>
          <dl class="kv">${kv.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
        </div>`;
    }
    function proBlock({ src, data, list }) {
      return `<p class="hint">${esc(src.label)}開業登記 ${list.length.toLocaleString()} 筆（${esc(src.org)}開放資料，${esc(data.fetched || '')} 下載）${list.length > PRO_MAX ? `，只列前 ${PRO_MAX} 筆，請輸入更完整的名稱` : ''}</p>
        ${list.slice(0, PRO_MAX).map((a) => proCard(a, src.label)).join('')}`;
    }

    function status(msg, bad) {
      results.innerHTML = `<p class="${bad ? 'bad' : 'hint'}">${esc(msg)}</p>`;
    }

    // 律師、會計師、技師沒有可下載的全國名冊，查無時指向官方查詢網站
    const OFFICIAL = [
      ['公司、商業行號', '經濟部商工登記公示資料查詢', window.RATES.officialCompanySearch],
      ['營業人稅籍（用統編查）', '財政部稅務入口網', 'https://www.etax.nat.gov.tw/etwmain/etw113w1/ban/query'],
      ['律師、律師事務所', '法務部律師查詢系統', 'https://lawyerbc.moj.gov.tw/'],
      ['會計師、會計師事務所', '會計師公會全國聯合會 執業入會查詢', 'https://www.roccpa.org.tw/member_search/'],
      ['技師、技師事務所', '公共工程委員會 技師執業資訊查詢', 'https://www.pcc.gov.tw/content/list?eid=1155'],
    ];
    function notFound(msg) {
      results.innerHTML = `<p class="bad">${esc(msg)}</p>
        <div class="card"><p class="hint" style="margin:0 0 6px">可以到官方網站再查一次：</p>
          <ul class="note">${OFFICIAL.map(([who, name, url]) => `<li>${esc(who)}：<a href="${esc(url)}" target="_blank" rel="noopener">${esc(name)}</a></li>`).join('')}</ul></div>`;
    }

    async function go(more) {
      const btns = root.querySelectorAll('button');
      if (!more) {
        q = input.value.trim();
        page = 1; shown = 0;
        if (!q) return status('請輸入統一編號或名稱關鍵字');
      }
      btns.forEach((b) => { b.disabled = true; });
      if (!more) status('查詢中…');
      try {
        if (/^\d{8}$/.test(q)) {
          const chk = checkUBN(q);
          const c = await API.show(q);
          moreWrap.classList.add('hidden');
          if (!c) return chk.ok ? notFound('查無此統一編號的登記資料。') : status(`查無資料，且此統編${chk.reason}，請確認是否輸入錯誤。`, true);
          results.innerHTML = card(c);
          return;
        }
        if (!more) {
          const [g, p] = await Promise.allSettled([API.search(q, page), API.searchPros(q)]);
          const pros = p.status === 'fulfilled' ? p.value : [];
          if (g.status === 'rejected' && !pros.length) throw g.reason;
          const r = g.status === 'fulfilled' ? g.value : { found: 0, items: [] };
          found = r.found;
          results.innerHTML = pros.map(proBlock).join('') + (found ? `<p class="hint">公司／商業登記共找到 ${found.toLocaleString()} 筆</p>` : '');
          if (!r.items.length && !pros.length) return notFound('查無符合的公司、行號、建築師或地政士事務所。');
          results.insertAdjacentHTML('beforeend', r.items.map(card).join(''));
          shown = r.items.length;
          moreWrap.classList.toggle('hidden', shown >= found || !r.items.length);
          return;
        }
        const r = await API.search(q, page);
        found = r.found;
        results.insertAdjacentHTML('beforeend', r.items.map(card).join(''));
        shown += r.items.length;
        moreWrap.classList.toggle('hidden', shown >= found || !r.items.length);
      } catch (e) {
        status('查詢服務暫時無法使用，請稍後再試。', true);
      } finally {
        btns.forEach((b) => { b.disabled = false; });
      }
    }

    root.querySelector('[data-act="go"]').onclick = () => go(false);
    root.querySelector('[data-act="more"]').onclick = () => { page++; go(true); };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(false); });
  },
});
