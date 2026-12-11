import mongoose from 'mongoose';
const { Schema, model } = mongoose;
const tenant = { storeId: { type: Schema.Types.ObjectId, ref: 'Store', required: true, index: true } };

export const Store = model('Store', new Schema({
  orgId: { type: Schema.Types.ObjectId, index: true },
  name: String,
  slug: { type: String, unique: true },
  nextOrderNumber: { type: Number, default: 1001 },
  passwordHash: String, passwordEnabled: { type: Boolean, default: false }, // khóa storefront bằng mật khẩu
  menus: { type: Schema.Types.Mixed, default: { header: [], footer: [] } },
  settings: { type: Schema.Types.Mixed, default: { taxRate: 0, taxesIncluded: false, shipping: { flatRate: 0, freeOver: null, zones: [] }, payments: { cod: { enabled: true }, bankTransfer: { enabled: false } } } },
  theme: { type: Schema.Types.Mixed, default: { tokens: {}, hero: { title: 'Sản phẩm mới', subtitle: '', image: '' } } },
}));
export const User = model('User', new Schema({ email: { type: String, unique: true }, name: String, passwordHash: String, tokenVersion: { type: Number, default: 0 }, isPlatformAdmin: { type: Boolean, default: false }, failedLogins: { type: Number, default: 0 }, lockedUntil: Date,
  totpEnabled: { type: Boolean, default: false }, totpSecretEnc: String, totpPendingEnc: String, lastTotpStep: { type: Number, default: 0 }, recoveryCodes: [String], failed2fa: { type: Number, default: 0 }, locked2faUntil: Date }));
export const Organization = model('Organization', new Schema({ name: String, ownerId: Schema.Types.ObjectId, suspendedAt: Date, suspendReason: String, require2fa: { type: Boolean, default: false } }));
// storeIds rỗng = mọi cửa hàng của tổ chức. permissions chỉ dùng cho role staff.
export const Membership = model('Membership', new Schema({ userId: Schema.Types.ObjectId, orgId: Schema.Types.ObjectId, role: { type: String, enum: ['owner', 'admin', 'staff'] }, storeIds: [Schema.Types.ObjectId], permissions: [String] }).index({ userId: 1, orgId: 1 }, { unique: true }));
export const Invite = model('Invite', new Schema({ orgId: Schema.Types.ObjectId, email: String, role: String, storeIds: [Schema.Types.ObjectId], permissions: [String], tokenHash: String, expiresAt: Date, acceptedAt: Date }));
export const Subscription = model('Subscription', new Schema({ orgId: { type: Schema.Types.ObjectId, unique: true }, planKey: String, status: String, trialEndsAt: Date, currentPeriodEnd: Date, stripeCustomerId: String, stripeSubscriptionId: String }));
export const Product = model('Product', new Schema({ ...tenant, title: String, description: String, price: Number, images: [String], variants: [{ title: String, sku: String, barcode: String, weight: Number, allowOversell: { type: Boolean, default: false }, price: Number, inventoryQty: { type: Number, default: null } }], handle: String, vendor: String, productType: String, tags: [String], seo: { title: String, description: String }, status: { type: String, default: 'draft' }, collectionIds: [Schema.Types.ObjectId] }).index({ storeId: 1, status: 1 }));
export const Collection = model('Collection', new Schema({ ...tenant, title: String, imageUrl: String }));
export const Customer = model('Customer', new Schema({ ...tenant, name: String, email: String }).index({ storeId: 1, email: 1 }));
export const Order = model('Order', new Schema({
  ...tenant,
  number: Number, platformFee: { type: Number, default: 0 },
  items: [{ productId: Schema.Types.ObjectId, variantId: Schema.Types.ObjectId, variantTitle: String, title: String, price: Number, qty: Number, fulfilledQty: { type: Number, default: 0 }, refundedQty: { type: Number, default: 0 }, restockedQty: { type: Number, default: 0 } }],
  subtotal: Number, discountCode: String, discountTotal: { type: Number, default: 0 },
  shippingTotal: { type: Number, default: 0 }, taxTotal: { type: Number, default: 0 }, total: Number,
  totalPaid: { type: Number, default: 0 }, totalRefunded: { type: Number, default: 0 },
  status: { type: String, default: 'pending' }, // legacy, UI mới dùng financialStatus/fulfillmentStatus
  financialStatus: { type: String, default: 'pending' }, // pending|paid|partially_refunded|refunded
  fulfillmentStatus: { type: String, default: 'unfulfilled' }, // unfulfilled|partially_fulfilled|fulfilled
  cancelledAt: Date, cancelReason: String, closedAt: Date, idempotencyKey: String,
  note: String, tags: [String],
  customer: { name: String, email: String, phone: String, address: String, province: String },
  payment: { method: String, reference: String },
  fulfillments: [{ items: [{ itemId: Schema.Types.ObjectId, qty: Number }], trackingNumber: String, trackingCompany: String, trackingUrl: String, at: { type: Date, default: Date.now } }],
  refunds: [{ amount: Number, reason: String, restock: Boolean, items: [{ itemId: Schema.Types.ObjectId, qty: Number }], at: { type: Date, default: Date.now } }],
  events: [{ type: { type: String }, message: String, at: { type: Date, default: Date.now } }], // timeline: system + comment
}, { optimisticConcurrency: true, timestamps: true }).index({ storeId: 1, number: 1 }, { unique: true }).index({ storeId: 1, idempotencyKey: 1 }, { unique: true, partialFilterExpression: { idempotencyKey: { $type: 'string' } } })); // số đơn và khóa chống trùng là duy nhất mỗi cửa hàng; lưu đồng thời hai thao tác trên cùng đơn -> VersionError -> 409

export const Discount = model('Discount', new Schema({ ...tenant, code: String, type: { type: String, enum: ['percentage', 'fixed'] }, value: Number, minSubtotal: { type: Number, default: 0 }, usageLimit: Number, usedCount: { type: Number, default: 0 }, active: { type: Boolean, default: true } }).index({ storeId: 1, code: 1 }, { unique: true }));

const lineItems = [{ productId: Schema.Types.ObjectId, variantId: Schema.Types.ObjectId, qty: Number, price: Number }]; // price: giá riêng (chỉ đơn nháp)
export const DraftOrder = model('DraftOrder', new Schema({ ...tenant, items: lineItems, customer: { name: String, email: String, phone: String, address: String, province: String }, note: String, discountCode: String, status: { type: String, default: 'open' }, orderId: Schema.Types.ObjectId }, { timestamps: true }));
export const Checkout = model('Checkout', new Schema({ ...tenant, token: String, email: String, items: lineItems, customer: { name: String, email: String, phone: String, address: String, province: String }, recoveredOrderId: Schema.Types.ObjectId, reminderSentAt: Date }, { timestamps: true }).index({ storeId: 1, token: 1 }, { unique: true }));
export const AiDraft = model('AiDraft', new Schema({ ...tenant, brief: String, spec: Schema.Types.Mixed, status: { type: String, default: 'preview' } }, { timestamps: true }));
export const Upload = model('Upload', new Schema({ ...tenant, contentType: String, data: Buffer }, { timestamps: true }));
export const PasswordReset = model('PasswordReset', new Schema({ userId: Schema.Types.ObjectId, tokenHash: String, expiresAt: Date, usedAt: Date }));
export const Page = model('Page', new Schema({ ...tenant, title: String, handle: String, body: String, published: { type: Boolean, default: true } }, { timestamps: true }).index({ storeId: 1, handle: 1 }, { unique: true }));
export const PlatformAudit = model('PlatformAudit', new Schema({ adminId: Schema.Types.ObjectId, adminEmail: String, action: String, orgId: Schema.Types.ObjectId, detail: Schema.Types.Mixed, at: { type: Date, default: Date.now } }).index({ at: -1 }));
// Giữ chỗ khóa chống đặt trùng: yêu cầu đầu tiên chiếm khóa TRƯỚC khi động vào kho, các yêu cầu trùng chờ rồi nhận lại đơn đã tạo. Tự xóa sau 24 giờ.
export const IdempotencyClaim = model('IdempotencyClaim', new Schema({ storeId: Schema.Types.ObjectId, key: String, createdAt: { type: Date, default: Date.now, expires: 86400 } }).index({ storeId: 1, key: 1 }, { unique: true }));
