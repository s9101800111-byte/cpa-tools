/* 主題：把工具的 emoji 換成幾何線稿圖示（需在 app.js 之前執行）
   風格：單色黑線、粗細固定（non-scaling-stroke）、抽象幾何，參考使用者提供的線稿圖。 */
(function () {
  const svg = (d) => '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + d.replace(/<(path|circle|ellipse|line)/g, '<$1 vector-effect="non-scaling-stroke"') + '</svg>';

  // 放射線（營所稅：結果）
  let burst = '<circle cx="32" cy="32" r="3" fill="currentColor"/>';
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12, c = Math.cos(a), s = Math.sin(a);
    burst += '<line x1="' + (32 + 4 * c).toFixed(1) + '" y1="' + (32 + 4 * s).toFixed(1) + '" x2="' + (32 + 27 * c).toFixed(1) + '" y2="' + (32 + 27 * s).toFixed(1) + '"/>';
  }

  // 四角閃光（執行業務：專業）
  const star = '<path d="M32 15C33 27 37 31 49 32C37 33 33 37 32 49C31 37 27 33 15 32C27 31 31 27 32 15Z"/>'
    + '<line x1="32" y1="3" x2="32" y2="9"/><line x1="32" y1="55" x2="32" y2="61"/><line x1="3" y1="32" x2="9" y2="32"/><line x1="55" y1="32" x2="61" y2="32"/>'
    + '<line x1="12" y1="12" x2="15" y2="15"/><line x1="52" y1="12" x2="49" y2="15"/><line x1="12" y1="52" x2="15" y2="49"/><line x1="52" y1="52" x2="49" y2="49"/>';

  const ICONS = {
    // 層層拱門：打地基、設立
    setup_budget: '<path d="M6 50A26 26 0 0 1 58 50"/><path d="M14 50A18 18 0 0 1 50 50"/><path d="M22 50A10 10 0 0 1 42 50"/>',
    // 疊起來的橢圓：一聯一聯的發票
    invoice: '<ellipse cx="32" cy="21" rx="24" ry="8"/><ellipse cx="32" cy="32" rx="24" ry="8"/><ellipse cx="32" cy="43" rx="24" ry="8"/>',
    // 四個框角：一個空間（租賃標的）
    rent: '<path d="M10 24V10H24"/><path d="M40 10H54V24"/><path d="M54 40V54H40"/><path d="M24 54H10V40"/>',
    professional: star,
    corporate: burst,
    // 一排相連的圓：一群人
    labor: '<circle cx="14" cy="32" r="11"/><circle cx="26" cy="32" r="11"/><circle cx="38" cy="32" r="11"/><circle cx="50" cy="32" r="11"/>',
    // 圓中兩環相扣：給付與領取
    payment_slip: '<circle cx="32" cy="32" r="24"/><circle cx="26" cy="32" r="11"/><circle cx="38" cy="32" r="11"/>',
    // 帶環的星球：在整個資料庫裡找
    company_lookup: '<circle cx="32" cy="32" r="15"/><ellipse cx="32" cy="32" rx="29" ry="8" transform="rotate(-22 32 32)"/>',
    // 四個圓：小工具組合
    utils: '<circle cx="21" cy="21" r="10"/><circle cx="43" cy="21" r="10"/><circle cx="21" cy="43" r="10"/><circle cx="43" cy="43" r="10"/>',
  };
  window.Core.tools.forEach((t) => { if (ICONS[t.id]) t.icon = svg(ICONS[t.id]); });
})();
