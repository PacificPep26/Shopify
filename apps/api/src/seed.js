import bcrypt from 'bcryptjs';
import { Store, User, Organization, Membership, Subscription, Product, Collection, Discount } from './models.js';

// Tạo cửa hàng mắt kính mẫu: demo@shoptify.dev / demo1234, slug "kinh-demo". Chạy lại thì bỏ qua.
export async function seed() {
  if (await Store.findOne({ slug: 'kinh-demo' })) return;
  const user = await User.create({ email: 'demo@shoptify.dev', name: 'Demo', passwordHash: await bcrypt.hash('demo1234', 10) });
  const org = await Organization.create({ name: 'Kính Demo', ownerId: user._id });
  await Membership.create({ userId: user._id, orgId: org._id, role: 'owner', storeIds: [] });
  await Subscription.create({ orgId: org._id, planKey: 'pro', status: 'active', currentPeriodEnd: new Date(Date.now() + 365 * 864e5) });
  const store = await Store.create({
    orgId: org._id,
    name: 'Kính Demo', slug: 'kinh-demo',
    theme: { tokens: {}, hero: { title: 'Bộ sưu tập mắt kính mới', subtitle: 'Thiết kế hiện đại, dễ phối đồ', image: 'https://images.unsplash.com/photo-1511499767150-a48a237f0083?w=1200' } },
  });
  const storeId = store._id;
  const [sun, optical] = await Collection.create([
    { storeId, title: 'Kính râm', imageUrl: 'https://images.unsplash.com/photo-1572635196237-14b3f281503f?w=600' },
    { storeId, title: 'Gọng kính cận', imageUrl: 'https://images.unsplash.com/photo-1574258495973-f010dfbb5371?w=600' },
  ]);
  const img = (id) => [`https://images.unsplash.com/${id}?w=800`];
  await Product.create([
    { storeId, title: 'Aviator Classic', description: 'Kính râm phi công, gọng kim loại.', price: 1290000, variants: [{ title: 'Đen', sku: 'SKU-D', price: 1290000, inventoryQty: 20 }, { title: 'Nâu', sku: 'SKU-N', price: 1290000, inventoryQty: 10 }], images: img('photo-1511499767150-a48a237f0083'), status: 'active', collectionIds: [sun._id] },
    { storeId, title: 'Wayfarer Đen', description: 'Gọng nhựa dày, phù hợp mọi khuôn mặt.', price: 990000, variants: [{ title: 'Đen', sku: 'SKU-D', price: 990000, inventoryQty: 20 }, { title: 'Nâu', sku: 'SKU-N', price: 990000, inventoryQty: 10 }], images: img('photo-1572635196237-14b3f281503f'), status: 'active', collectionIds: [sun._id] },
    { storeId, title: 'Round Titan', description: 'Gọng tròn titan siêu nhẹ.', price: 1850000, variants: [{ title: 'Đen', sku: 'SKU-D', price: 1850000, inventoryQty: 20 }, { title: 'Nâu', sku: 'SKU-N', price: 1850000, inventoryQty: 10 }], images: img('photo-1574258495973-f010dfbb5371'), status: 'active', collectionIds: [optical._id] },
    { storeId, title: 'Gọng Nhẹ Trong Suốt', description: 'Gọng trong suốt, hợp công sở.', price: 750000, variants: [{ title: 'Đen', sku: 'SKU-D', price: 750000, inventoryQty: 20 }, { title: 'Nâu', sku: 'SKU-N', price: 750000, inventoryQty: 10 }], images: img('photo-1591076482161-42ce6da69f67'), status: 'active', collectionIds: [optical._id] },
  ]);
  await Discount.create({ storeId, code: 'WELCOME10', type: 'percentage', value: 10, minSubtotal: 500000 });
}
