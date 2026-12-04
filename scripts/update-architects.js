// 下載內政部國土管理署「建築師開業登記資訊」（data.gov.tw/dataset/9517），轉成 data/architects.js
// 用法：node scripts/update-architects.js   （Node 18+；來源 CSV 是 Big5）
const fs = require('fs');
const path = require('path');

const URL = 'https://opdadm.moi.gov.tw/api/v1/no-auth/resource/api/dataset/6B5F6233-BF03-496C-8F9A-4C6E5C5DA9DC/resource/730A1DE8-94E1-4B45-8DD1-65B73B5EC09A/download';
const OUT = path.join(__dirname, '..', 'data', 'architects.js');

(async () => {
  const r = await fetch(URL);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  const text = new TextDecoder('big5').decode(await r.arrayBuffer());
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines[0].trim() !== '開業證號,事務所名稱,事務所所在地,建築師姓名') throw new Error('欄位變了：' + lines[0]);
  const rows = lines.slice(1).map((l) => l.split(',').map((s) => s.trim()))
    .filter((c) => c.length === 4 && c[1]);
  if (rows.length < 1000) throw new Error('筆數異常：' + rows.length);
  const today = new Date().toISOString().slice(0, 10);
  const js = `// 自動產生，勿手改：node scripts/update-architects.js
// 來源：內政部國土管理署「建築師開業登記資訊」https://data.gov.tw/dataset/9517 （政府資料開放授權條款第1版）
// 欄位：[開業證號, 事務所名稱, 事務所所在地, 建築師姓名]
window.ARCHITECTS = {
  source: 'https://data.gov.tw/dataset/9517',
  fetched: '${today}',
  rows: [
${rows.map((c) => '    ' + JSON.stringify(c)).join(',\n')},
  ],
};
`;
  fs.writeFileSync(OUT, js);
  console.log(`已寫入 ${OUT}：${rows.length} 筆，${(Buffer.byteLength(js) / 1024).toFixed(0)} KB`);
})().catch((e) => { console.error(e.message); process.exit(1); });
