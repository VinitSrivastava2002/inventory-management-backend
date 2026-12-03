const router = require('express').Router();
const Product = require('../models/Product');
const Stock = require('../models/Stock');
const PurchaseOrder = require('../models/PurchaseOrder');
const { asyncHandler, httpError } = require('../utils/helpers');

router.get('/', asyncHandler(async (req, res) => {
  const { search, category } = req.query;
  const q = {};
  if (category) q.category = category;
  if (search) q.$or = [{ name: new RegExp(search, 'i') }, { sku: new RegExp(search, 'i') }];
  res.json(await Product.find(q).sort({ createdAt: -1 }));
}));

router.post('/', asyncHandler(async (req, res) => res.status(201).json(await Product.create(req.body))));

router.put('/:id', asyncHandler(async (req, res) => {
  const p = await Product.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!p) throw httpError(404, 'Product not found');
  res.json(p);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  const hasStock = await Stock.exists({ product: req.params.id, quantity: { $gt: 0 } });
  if (hasStock) throw httpError(400, 'Cannot delete a product that still has stock');
  const inPO = await PurchaseOrder.exists({ 'items.product': req.params.id });
  if (inPO) throw httpError(400, 'Cannot delete a product used in purchase orders');
  const p = await Product.findByIdAndDelete(req.params.id);
  if (!p) throw httpError(404, 'Product not found');
  await Stock.deleteMany({ product: req.params.id });
  res.json({ message: 'Deleted' });
}));

module.exports = router;
