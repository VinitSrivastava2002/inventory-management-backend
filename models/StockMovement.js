const mongoose = require('mongoose');
const loc = { warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse' }, bin: mongoose.Schema.Types.ObjectId, label: String };
const schema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    type: { type: String, enum: ['RECEIVE', 'TRANSFER', 'ADJUST_IN', 'ADJUST_OUT'], required: true },
    quantity: { type: Number, required: true, min: 0 },
    from: loc,
    to: loc,
    reference: { type: String }, // PO number, etc.
    reason: { type: String },
  },
  { timestamps: true }
);
schema.index({ createdAt: -1 });
module.exports = mongoose.model('StockMovement', schema);
