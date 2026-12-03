require('dotenv').config();
const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const { errorHandler, notFound } = require('./middleware/error');
const { default: connectDB } = require('./db');

const app = express();
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));
require('dns').setServers(['8.8.8.8', '1.1.1.1']);

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/products', require('./routes/products'));
app.use('/api/suppliers', require('./routes/suppliers'));
app.use('/api/warehouses', require('./routes/warehouses'));
app.use('/api/purchase-orders', require('./routes/purchaseOrders'));
app.use('/api/inventory', require('./routes/inventory'));
app.use('/api/reports', require('./routes/reports'));

app.use(notFound);
app.use(errorHandler);

const PORT = process.env.PORT || 5000;
connectDB()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`Server is running at port : ${PORT}`);
    });
  })
  .catch((err) => {
    console.log("mongoDB connection failed", err);
  });
