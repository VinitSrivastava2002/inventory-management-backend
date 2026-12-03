const router = require('express').Router();
const Supplier = require('../models/Supplier');
const PurchaseOrder = require('../models/PurchaseOrder');
const { asyncHandler, httpError } = require('../utils/helpers');

router.get('/', asyncHandler(async (req, res) => {
  const q = req.query.search ? { name: new RegExp(req.query.search, 'i') } : {};
  res.json(await Supplier.find(q).sort({ createdAt: -1 }));
}));
router.post('/', asyncHandler(async (req, res) => res.status(201).json(await Supplier.create(req.body))));
router.put('/:id', asyncHandler(async (req, res) => {
  const s = await Supplier.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!s) throw httpError(404, 'Supplier not found');
  res.json(s);
}));
router.delete('/:id', asyncHandler(async (req, res) => {
  if (await PurchaseOrder.exists({ supplier: req.params.id }))
    throw httpError(400, 'Cannot delete a supplier with purchase orders');
  await Supplier.findByIdAndDelete(req.params.id);
  res.json({ message: 'Deleted' });
}));
module.exports = router;
