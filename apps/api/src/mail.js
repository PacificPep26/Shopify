// Email thông báo. Nhà cung cấp mặc định: Resend qua HTTP (RESEND_API_KEY + MAIL_FROM); thiếu khóa thì chỉ ghi log.
// Gửi email KHÔNG bao giờ được làm hỏng hay chậm đơn hàng: lỗi chỉ ghi log.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vnd = (n) => `${Number(n || 0).toLocaleString('vi-VN')} ₫`;

async function defaultSend(msg) {
  if (!process.env.RESEND_API_KEY || !process.env.MAIL_FROM) { console.log('[mail:log]', msg.to, msg.subject); return; }
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'content-type': 'application/json' }, body: JSON.stringify({ from: process.env.MAIL_FROM, to: msg.to, subject: msg.subject, html: msg.html }), signal: AbortSignal.timeout(15_000) });
  if (!r.ok) throw new Error(`mail ${r.status}`);
}
let sender = defaultSend;
export const setMailer = (fn) => { sender = fn || defaultSend; };

const lines = (o) => o.items.map((i) => `<tr><td>${esc(i.title)}${i.variantTitle ? ` (${esc(i.variantTitle)})` : ''} × ${i.qty}</td><td style="text-align:right">${vnd(i.price * i.qty)}</td></tr>`).join('');
const shell = (store, title, body) => `<div style="font-family:system-ui,sans-serif;max-width:560px;margin:auto"><h2>${esc(store.name)}</h2><h3>${esc(title)}</h3>${body}</div>`;
const totals = (o) => `<table width="100%">${lines(o)}<tr><td>Tạm tính</td><td style="text-align:right">${vnd(o.subtotal)}</td></tr>${o.discountTotal ? `<tr><td>Giảm giá</td><td style="text-align:right">-${vnd(o.discountTotal)}</td></tr>` : ''}<tr><td>Vận chuyển</td><td style="text-align:right">${o.shippingTotal ? vnd(o.shippingTotal) : 'Miễn phí'}</td></tr><tr><td><b>Tổng</b></td><td style="text-align:right"><b>${vnd(o.total)}</b></td></tr></table>`;

const TEMPLATES = {
  order_confirmation: (s, o) => ({ subject: `Xác nhận đơn hàng #${o.number}`, html: shell(s, `Cảm ơn bạn đã đặt hàng #${o.number}`, `<p>Chào ${esc(o.customer?.name)}, chúng tôi đã nhận đơn của bạn.</p>${totals(o)}`) }),
  shipping_confirmation: (s, o, x) => ({ subject: `Đơn hàng #${o.number} đã được giao đi`, html: shell(s, `Đơn #${o.number} đang trên đường đến bạn`, `<p>${x?.trackingNumber ? `Mã vận đơn: <b>${esc(x.trackingNumber)}</b>${x.trackingCompany ? ` (${esc(x.trackingCompany)})` : ''}` : 'Đơn hàng đã được bàn giao cho đơn vị vận chuyển.'}</p>`) }),
  refund: (s, o, x) => ({ subject: `Hoàn tiền đơn hàng #${o.number}`, html: shell(s, `Đã hoàn ${vnd(x?.amount)} cho đơn #${o.number}`, x?.reason ? `<p>Lý do: ${esc(x.reason)}</p>` : '') }),
  cancel: (s, o) => ({ subject: `Đơn hàng #${o.number} đã bị hủy`, html: shell(s, `Đơn #${o.number} đã bị hủy`, o.cancelReason ? `<p>Lý do: ${esc(o.cancelReason)}</p>` : '') }),
  password_reset: (s, o, x) => ({ subject: 'Đặt lại mật khẩu', html: shell(s, 'Đặt lại mật khẩu', `<p><a href="${esc(x.link)}">Đặt mật khẩu mới</a> (hết hạn sau 1 giờ). Nếu không phải bạn yêu cầu, hãy bỏ qua email này.</p>`) }),
  abandoned_cart: (s, o, x) => ({ subject: `Bạn còn sản phẩm trong giỏ tại ${s.name}`, html: shell(s, 'Bạn quên một thứ trong giỏ hàng', `<ul>${x.titles.map((t) => `<li>${esc(t)}</li>`).join('')}</ul><p><a href="${esc(x.link)}">Quay lại giỏ hàng</a></p>`) }),
  staff_invite: (s, o, x) => ({ subject: `Lời mời tham gia ${s.name}`, html: shell(s, 'Bạn được mời quản lý cửa hàng', `<p><a href="${esc(x.link)}">Chấp nhận lời mời</a> (hết hạn sau 7 ngày).</p>`) }),
};

// notify('shipping_confirmation', { store, order, extra, to }). Không ném lỗi, không chờ.
export function notify(type, { store, order, extra, to }) {
  const email = to || order?.customer?.email;
  if (!email || !TEMPLATES[type]) return;
  const { subject, html } = TEMPLATES[type](store, order, extra);
  Promise.resolve().then(() => sender({ to: email, subject, html, type })).catch((e) => console.error('[mail:error]', type, e.message));
}
