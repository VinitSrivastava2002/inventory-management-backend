const Product = require('../models/Product');
const Stock = require('../models/Stock');

// Product list with total stock + low-stock flag
exports.productSummary = async ({ search, category } = {}) => {
  const q = {};
  if (category) q.category = category;
  if (search) q.$or = [{ name: new RegExp(search, 'i') }, { sku: new RegExp(search, 'i') }];
  const [products, totals] = await Promise.all([
    Product.find(q).sort({ name: 1 }).lean(),
    Stock.aggregate([{ $group: { _id: '$product', total: { $sum: '$quantity' } } }]),
  ]);
  const map = new Map(totals.map((t) => [String(t._id), t.total]));
  return products.map((p) => {
    const available = map.get(String(p._id)) || 0;
    return { ...p, available, isLow: available <= p.minStock };
  });
};

exports.movementFilter = ({ product, type, from, to }) => {
  const q = {};
  if (product) q.product = product;
  if (type) q.type = type;
  if (from || to) {
    q.createdAt = {};
    if (from) q.createdAt.$gte = new Date(from);
    if (to) q.createdAt.$lte = new Date(new Date(to).setHours(23, 59, 59, 999));
  }
  return q;
};
