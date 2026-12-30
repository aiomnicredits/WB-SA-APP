/**
 * Generates crisp procedural selfie verification thumbnails as inline SVG data URLs
 * so logs always look authentic, fast, and work completely offline.
 */
export function generateSelfieSvg(
  initials: string,
  color: string,
  label: string,
  timestamp: string,
  officeName: string,
  variant: 'in' | 'out' = 'in'
): string {
  const badgeColor = variant === 'in' ? '#10b981' : '#3b82f6';
  const badgeText = variant === 'in' ? 'CHECK-IN' : 'CHECK-OUT';
  const escapeXml = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const safeOffice = escapeXml(officeName.slice(0, 22));
  const safeLabel = escapeXml(label.slice(0, 20));
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0d0d10"/>
      <stop offset="100%" stop-color="${color}"/>
    </linearGradient>
    <radialGradient id="glow" cx="50%" cy="38%" r="50%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="240" height="240" fill="url(#bg)"/>
  <rect width="240" height="240" fill="url(#glow)"/>
  <circle cx="120" cy="86" r="40" fill="rgba(255,255,255,0.22)" stroke="rgba(255,255,255,0.55)" stroke-width="2.5"/>
  <path d="M54 196 C54 150, 186 150, 186 196" fill="rgba(255,255,255,0.18)" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>
  <text x="120" y="96" font-family="Inter,Arial,sans-serif" font-size="28" font-weight="800" fill="#ffffff" text-anchor="middle">${initials}</text>
  <rect x="14" y="14" width="84" height="24" rx="12" fill="${badgeColor}"/>
  <text x="56" y="30" font-family="Inter,Arial,sans-serif" font-size="10" font-weight="700" fill="#ffffff" text-anchor="middle" letter-spacing="0.6">${badgeText}</text>
  <circle cx="212" cy="26" r="10" fill="none" stroke="rgba(255,255,255,0.85)" stroke-width="2"/>
  <path d="M207 26 L210.5 29.5 L217 22.5" fill="none" stroke="#6ee7b7" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>
  <rect x="0" y="182" width="240" height="58" fill="rgba(7,20,38,0.82)"/>
  <text x="14" y="203" font-family="Inter,Arial,sans-serif" font-size="12" font-weight="700" fill="#ffffff">${safeLabel}</text>
  <text x="14" y="220" font-family="Inter,Arial,sans-serif" font-size="10" fill="#93c5fd">${safeOffice}  •  ${timestamp}</text>
  <text x="14" y="233" font-family="Inter,Arial,sans-serif" font-size="9" fill="#6ee7b7">FACE VERIFIED  •  GPS LOCKED</text>
</svg>`.trim();
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/**
 * Generates a realistic mock bill/receipt image for seeded expense claims.
 */
export function generateReceiptSvg(merchant: string, amount: number, category: string, date: string): string {
  const safeMerchant = merchant.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const safeCategory = category.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="320" height="420" viewBox="0 0 320 420">
  <rect width="320" height="420" fill="#f8fafc"/>
  <rect x="20" y="18" width="280" height="384" rx="8" fill="#ffffff" stroke="#cbd5e1" stroke-width="1.5"/>
  <rect x="20" y="18" width="280" height="54" rx="8" fill="#0d0d10"/>
  <text x="160" y="42" font-family="Inter,Arial,sans-serif" font-size="14" font-weight="800" fill="#ffffff" text-anchor="middle">${safeMerchant}</text>
  <text x="160" y="60" font-family="Inter,Arial,sans-serif" font-size="10" fill="#f0c040" text-anchor="middle">TAX INVOICE / RECEIPT</text>
  <line x1="40" y1="100" x2="280" y2="100" stroke="#e2e8f0" stroke-dasharray="4 4"/>
  <text x="40" y="124" font-family="Inter,Arial,sans-serif" font-size="11" fill="#64748b">Date</text>
  <text x="280" y="124" font-family="Inter,Arial,sans-serif" font-size="11" font-weight="600" fill="#0f172a" text-anchor="end">${date}</text>
  <text x="40" y="150" font-family="Inter,Arial,sans-serif" font-size="11" fill="#64748b">Category</text>
  <text x="280" y="150" font-family="Inter,Arial,sans-serif" font-size="11" font-weight="600" fill="#0f172a" text-anchor="end">${safeCategory}</text>
  <text x="40" y="176" font-family="Inter,Arial,sans-serif" font-size="11" fill="#64748b">Bill Ref</text>
  <text x="280" y="176" font-family="Inter,Arial,sans-serif" font-size="11" font-weight="600" fill="#0f172a" text-anchor="end">#WB-${String(Math.round(amount * 13) % 9000 + 1000)}</text>
  <line x1="40" y1="204" x2="280" y2="204" stroke="#cbd5e1"/>
  <text x="40" y="232" font-family="Inter,Arial,sans-serif" font-size="11" fill="#334155">Itemized Charge (Incl. GST)</text>
  <text x="280" y="232" font-family="Inter,Arial,sans-serif" font-size="11" font-weight="600" fill="#0f172a" text-anchor="end">Rs. ${amount.toLocaleString('en-IN')}</text>
  <rect x="40" y="262" width="240" height="44" rx="6" fill="#fef9e7"/>
  <text x="56" y="289" font-family="Inter,Arial,sans-serif" font-size="13" font-weight="700" fill="#111114">TOTAL PAID</text>
  <text x="264" y="289" font-family="Inter,Arial,sans-serif" font-size="15" font-weight="800" fill="#1d4ed8" text-anchor="end">Rs. ${amount.toLocaleString('en-IN')}</text>
  <rect x="86" y="328" width="148" height="32" rx="16" fill="#ecfdf5" stroke="#10b981"/>
  <text x="160" y="348" font-family="Inter,Arial,sans-serif" font-size="11" font-weight="700" fill="#047857" text-anchor="middle">PAID • VERIFIED</text>
  <text x="160" y="384" font-family="Inter,Arial,sans-serif" font-size="9" fill="#94a3b8" text-anchor="middle">Uploaded for World Building Reimbursement</text>
</svg>`.trim();
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
