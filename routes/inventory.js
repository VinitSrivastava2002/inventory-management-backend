const router = require('express').Router();
const Product = require('../models/Product');
const Stock = require('../models/Stock');
const StockMovement = require('../models/StockMovement');
const { asyncHandler, httpError, resolveLocation, changeStock } = require('../utils/helpers');
const { productSummary, movementFilter } = require('../utils/queries');

// Product-wise available stock (with low stock flag)
router.get('/summary', asyncHandler(async (req, res) => res.json(await productSummary(req.query))));

router.get('/low-stock', asyncHandler(async (req, res) => {
  const rows = await productSummary({});
  res.json(rows.filter((r) => r.isLow));
}));

// Warehouse / bin level stock. Filters: product, warehouse
router.get('/stock', asyncHandler(async (req, res) => {
  const q = { quantity: { $gt: 0 } };
  if (req.query.product) q.product = req.query.product;
  if (req.query.warehouse) q.warehouse = req.query.warehouse;
  res.json(
    await Stock.find(q).populate('product', 'name sku unit').populate('warehouse', 'name').sort({ warehouse: 1, binLabel: 1 })
  );
}));

// Transfer between bins / warehouses
router.post('/transfer', asyncHandler(async (req, res) => {
  const { product, fromWarehouse, fromBin, toWarehouse, toBin, quantity, reason } = req.body;
  const qty = Number(quantity);
  if (!(qty > 0)) throw httpError(400, 'Quantity must be greater than 0');
  if (String(fromBin) === String(toBin)) throw httpError(400, 'Source and destination bins must be different');
  const from = await resolveLocation(fromWarehouse, fromBin);
  const to = await resolveLocation(toWarehouse, toBin);

  await changeStock({ product, warehouse: from.warehouse, bin: from.bin, label: from.label }, -qty);
  try {
    await changeStock({ product, warehouse: to.warehouse, bin: to.bin, label: to.label }, qty);
  } catch (e) {
    await changeStock({ product, warehouse: from.warehouse, bin: from.bin, label: from.label }, qty); // roll back
    throw e;
  }
  const mv = await StockMovement.create({
    product,
    type: 'TRANSFER',
    quantity: qty,
    from: { warehouse: from.warehouse, bin: from.bin, label: `${from.warehouseName} / ${from.label}` },
    to: { warehouse: to.warehouse, bin: to.bin, label: `${to.warehouseName} / ${to.label}` },
    reason,
  });
  res.status(201).json(mv);
}));

// Adjustment: type = 'increase' | 'decrease'
router.post('/adjust', asyncHandler(async (req, res) => {
  const { product, warehouse, bin, quantity, type, reason } = req.body;
  const qty = Number(quantity);
  if (!(qty > 0)) throw httpError(400, 'Quantity must be greater than 0');
  if (!['increase', 'decrease'].includes(type)) throw httpError(400, 'Type must be increase or decrease');
  if (!reason) throw httpError(400, 'Please give a reason for the adjustment');
  if (!(await Product.exists({ _id: product }))) throw httpError(400, 'Product not found');
  const loc = await resolveLocation(warehouse, bin);

  await changeStock({ product, warehouse: loc.warehouse, bin: loc.bin, label: loc.label }, type === 'increase' ? qty : -qty);
  const where = { warehouse: loc.warehouse, bin: loc.bin, label: `${loc.warehouseName} / ${loc.label}` };
  const mv = await StockMovement.create({
    product,
    type: type === 'increase' ? 'ADJUST_IN' : 'ADJUST_OUT',
    quantity: qty,
    [type === 'increase' ? 'to' : 'from']: where,
    reason,
  });
  res.status(201).json(mv);
}));

// Movement history
router.get('/movements', asyncHandler(async (req, res) => {
  const rows = await StockMovement.find(movementFilter(req.query))
    .populate('product', 'name sku unit')
    .sort({ createdAt: -1 })
    .limit(Number(req.query.limit) || 500);
  res.json(rows);
}));

module.exports = router;
