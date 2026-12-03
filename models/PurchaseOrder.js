const mongoose = require('mongoose');
const STATUSES = ['Draft', 'Pending', 'Partially Received', 'Received', 'Cancelled'];

const itemSchema = new mongoose.Schema({
  product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  quantity: { type: Number, required: true, min: [1, 'Quantity must be at least 1'] },
  price: { type: Number, required: true, min: [0, 'Price cannot be negative'] },
  receivedQty: { type: Number, default: 0 },
});

const receiptSchema = new mongoose.Schema(
  {
    items: [{ product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product' }, quantity: Number, location: String }],
    note: String,
  },
  { timestamps: true }
);

const schema = new mongoose.Schema(
  {
    poNumber: { type: String, unique: true },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', required: [true, 'Supplier is required'] },
    items: {
      type: [itemSchema],
      validate: [(v) => v.length > 0, 'Add at least one product'],
    },
    status: { type: String, enum: STATUSES, default: 'Draft' },
    expectedDate: Date,
    notes: String,
    statusHistory: [{ status: String, at: { type: Date, default: Date.now }, note: String }],
    receipts: [receiptSchema],
  },
  { timestamps: true }
);

schema.virtual('total').get(function () {
  return this.items.reduce((s, i) => s + i.quantity * i.price, 0);
});
schema.set('toJSON', { virtuals: true });
schema.set('toObject', { virtuals: true });

module.exports = mongoose.model('PurchaseOrder', schema);
module.exports.STATUSES = STATUSES;
