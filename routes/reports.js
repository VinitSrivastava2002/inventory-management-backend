const router = require('express').Router();
const PurchaseOrder = require('../models/PurchaseOrder');
const Stock = require('../models/Stock');
const StockMovement = require('../models/StockMovement');
const { asyncHandler } = require('../utils/helpers');
const { productSummary, movementFilter } = require('../utils/queries');

// 1. Current stock report
router.get('/current-stock', asyncHandler(async (req, res) => {
  const rows = await productSummary(req.query);
  res.json(rows.map((p) => ({
    sku: p.sku, name: p.name, category: p.category, unit: p.unit,
    available: p.available, minStock: p.minStock, status: p.isLow ? 'Low stock' : 'OK',
  })));
}));

// 2. Purchase report (filters: from, to, supplier, status)
router.get('/purchases', asyncHandler(async (req, res) => {
  const { from, to, supplier, status } = req.query;
  const q = {};
  if (supplier) q.supplier = supplier;
  if (status) q.status = status;
  if (from || to) {
    q.createdAt = {};
    if (from) q.createdAt.$gte = new Date(from);
    if (to) q.createdAt.$lte = new Date(new Date(to).setHours(23, 59, 59, 999));
  }
  const pos = await PurchaseOrder.find(q).populate('supplier', 'name').sort({ createdAt: -1 });
  res.json(pos.map((p) => ({
    poNumber: p.poNumber,
    date: p.createdAt,
    supplier: p.supplier?.name,
    status: p.status,
    items: p.items.length,
    orderedQty: p.items.reduce((s, i) => s + i.quantity, 0),
    receivedQty: p.items.reduce((s, i) => s + i.receivedQty, 0),
    total: p.total,
  })));
}));

// 3. Stock movement report
router.get('/movements', asyncHandler(async (req, res) => {
  const rows = await StockMovement.find(movementFilter(req.query)).populate('product', 'name sku').sort({ createdAt: -1 });
  res.json(rows.map((m) => ({
    date: m.createdAt, sku: m.product?.sku, product: m.product?.name, type: m.type, quantity: m.quantity,
    from: m.from?.label || '', to: m.to?.label || '', reference: m.reference || '', reason: m.reason || '',
  })));
}));

// 4. Warehouse & bin-wise stock
router.get('/warehouse-stock', asyncHandler(async (req, res) => {
  const q = { quantity: { $gt: 0 } };
  if (req.query.warehouse) q.warehouse = req.query.warehouse;
  const rows = await Stock.find(q).populate('product', 'name sku unit').populate('warehouse', 'name');
  res.json(
    rows
      .map((s) => ({
        warehouse: s.warehouse?.name, bin: s.binLabel, sku: s.product?.sku,
        product: s.product?.name, unit: s.product?.unit, quantity: s.quantity,
      }))
      .sort((a, b) => `${a.warehouse}${a.bin}`.localeCompare(`${b.warehouse}${b.bin}`))
  );
}));

module.exports = router;
