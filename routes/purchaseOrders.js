const router = require('express').Router();
const PurchaseOrder = require('../models/PurchaseOrder');
const StockMovement = require('../models/StockMovement');
const { asyncHandler, httpError, resolveLocation, changeStock } = require('../utils/helpers');

const populate = (q) =>
  q.populate('supplier', 'name email phone').populate('items.product', 'name sku unit').populate('receipts.items.product', 'name sku');

// Allowed manual status transitions. "Partially Received"/"Received" are set by receiving stock.
const TRANSITIONS = {
  Draft: ['Pending', 'Cancelled'],
  Pending: ['Cancelled'],
  'Partially Received': [],
  Received: [],
  Cancelled: [],
};

const nextNumber = async () => {
  const last = await PurchaseOrder.findOne().sort({ createdAt: -1 }).select('poNumber');
  const n = last ? parseInt(last.poNumber.split('-')[1], 10) + 1 : 1;
  return `PO-${String(n).padStart(5, '0')}`;
};

const cleanItems = (items = []) =>
  items.map((i) => ({ product: i.product, quantity: Number(i.quantity), price: Number(i.price) }));

router.get('/', asyncHandler(async (req, res) => {
  const q = {};
  if (req.query.status) q.status = req.query.status;
  if (req.query.supplier) q.supplier = req.query.supplier;
  res.json(await populate(PurchaseOrder.find(q).sort({ createdAt: -1 })));
}));

router.get('/:id', asyncHandler(async (req, res) => {
  const po = await populate(PurchaseOrder.findById(req.params.id));
  if (!po) throw httpError(404, 'Purchase order not found');
  res.json(po);
}));

router.post('/', asyncHandler(async (req, res) => {
  const { supplier, items, expectedDate, notes, submit } = req.body;
  const status = submit ? 'Pending' : 'Draft';
  const po = await PurchaseOrder.create({
    poNumber: await nextNumber(),
    supplier,
    items: cleanItems(items),
    expectedDate: expectedDate || undefined,
    notes,
    status,
    statusHistory: [{ status, note: 'Created' }],
  });
  res.status(201).json(await populate(PurchaseOrder.findById(po._id)));
}));

// Only drafts can be edited
router.put('/:id', asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw httpError(404, 'Purchase order not found');
  if (po.status !== 'Draft') throw httpError(400, 'Only Draft purchase orders can be edited');
  const { supplier, items, expectedDate, notes } = req.body;
  po.supplier = supplier;
  po.items = cleanItems(items);
  po.expectedDate = expectedDate || undefined;
  po.notes = notes;
  await po.save();
  res.json(await populate(PurchaseOrder.findById(po._id)));
}));

router.patch('/:id/status', asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw httpError(404, 'Purchase order not found');
  const { status, note } = req.body;
  if (!TRANSITIONS[po.status].includes(status))
    throw httpError(400, `Cannot change status from ${po.status} to ${status}`);
  po.status = status;
  po.statusHistory.push({ status, note });
  await po.save();
  res.json(await populate(PurchaseOrder.findById(po._id)));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw httpError(404, 'Purchase order not found');
  if (po.status !== 'Draft') throw httpError(400, 'Only Draft purchase orders can be deleted. Cancel it instead.');
  await po.deleteOne();
  res.json({ message: 'Deleted' });
}));

// Receive stock: body = { note, items: [{ itemId, quantity, warehouse, bin }] }
router.post('/:id/receive', asyncHandler(async (req, res) => {
  const po = await PurchaseOrder.findById(req.params.id);
  if (!po) throw httpError(404, 'Purchase order not found');
  if (!['Pending', 'Partially Received'].includes(po.status))
    throw httpError(400, `Cannot receive stock for a ${po.status} purchase order`);

  const lines = (req.body.items || []).filter((l) => Number(l.quantity) > 0);
  if (!lines.length) throw httpError(400, 'Enter a received quantity for at least one product');

  // 1) Validate everything first
  const prepared = [];
  const seen = new Set();
  for (const l of lines) {
    const item = po.items.id(l.itemId);
    if (!item) throw httpError(400, 'Invalid purchase order line');
    if (seen.has(String(l.itemId))) throw httpError(400, 'Duplicate line in receipt');
    seen.add(String(l.itemId));
    const qty = Number(l.quantity);
    const remaining = item.quantity - item.receivedQty;
    if (qty > remaining) throw httpError(400, `Received quantity exceeds remaining quantity (${remaining})`);
    if (!l.warehouse || !l.bin) throw httpError(400, 'Select a warehouse and bin for each received product');
    const loc = await resolveLocation(l.warehouse, l.bin);
    prepared.push({ item, qty, loc });
  }

  // 2) Apply
  const receiptItems = [];
  for (const { item, qty, loc } of prepared) {
    await changeStock({ product: item.product, warehouse: loc.warehouse, bin: loc.bin, label: loc.label }, qty);
    await StockMovement.create({
      product: item.product,
      type: 'RECEIVE',
      quantity: qty,
      to: { warehouse: loc.warehouse, bin: loc.bin, label: `${loc.warehouseName} / ${loc.label}` },
      reference: po.poNumber,
      reason: req.body.note || 'Goods received',
    });
    item.receivedQty += qty;
    receiptItems.push({ product: item.product, quantity: qty, location: `${loc.warehouseName} / ${loc.label}` });
  }

  po.receipts.push({ items: receiptItems, note: req.body.note });
  const done = po.items.every((i) => i.receivedQty >= i.quantity);
  po.status = done ? 'Received' : 'Partially Received';
  po.statusHistory.push({ status: po.status, note: 'Stock received' });
  await po.save();
  res.json(await populate(PurchaseOrder.findById(po._id)));
}));

module.exports = router;
