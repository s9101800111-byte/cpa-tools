// 下載內政部地政司「地政士開業資料」（data.gov.tw/dataset/25111），轉成 data/land_agents.js
// 用法：node scripts/update-land-agents.js   （Node 18+；來源 CSV 是 UTF-8）
const fs = require('fs');
const path = require('path');

const URL = 'https://opdadm.moi.gov.tw/api/v1/no-auth/resource/api/dataset/862A6771-490E-43C1-BAF5-857E1E36D714/resource/B6125F28-4319-4716-9C49-501A32623BB7/download';
const OUT = path.join(__dirname, '..', 'data', 'land_agents.js');
const HEAD = 'Name,YYYMMDD_ROC_of_license,Validity_period_of_license,License_No,PractingCause,OfficeType,OfficeName,OfficeAddress,Fax,Name_of_Registration_with_the_guild,YYYMMDD_ROC_of_Registration_with_the_guild';

(async () => {
  const r = await fetch(URL);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const text = (await r.text()).replace(/^﻿/, '');
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines[0].trim() !== HEAD) throw new Error('欄位變了：' + lines[0]);
  const rows = lines.slice(1).map((l) => l.split(',').map((s) => s.trim()))
    .filter((c) => c.length === 11 && c[6])
    .map((c) => [c[3], c[6], c[7], c[0]]); // 與 architects.js 同格式
  if (rows.length < 3000) throw new Error('筆數異常：' + rows.length);
  const today = new Date().toISOString().slice(0, 10);
  const js = `// 自動產生，勿手改：node scripts/update-land-agents.js
// 來源：內政部地政司「地政士開業資料」https://data.gov.tw/dataset/25111 （政府資料開放授權條款第1版）
// 欄位：[開業證號, 事務所名稱, 事務所所在地, 地政士姓名]
window.LAND_AGENTS = {
  source: 'https://data.gov.tw/dataset/25111',
  fetched: '${today}',
  rows: [
${rows.map((c) => '    ' + JSON.stringify(c)).join(',\n')},
  ],
};
`;
  fs.writeFileSync(OUT, js);
  console.log(`已寫入 ${OUT}：${rows.length} 筆，${(Buffer.byteLength(js) / 1024).toFixed(0)} KB`);
})().catch((e) => { console.error(e.message); process.exit(1); });
