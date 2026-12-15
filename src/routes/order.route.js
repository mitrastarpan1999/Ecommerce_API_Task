const express = require('express');
const router = express.Router();
const orderController = require('../controllers/order.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const authorizeRoles = require('../middlewares/role.middleware');

// Customer & Shared Order Routes
router.post('/orders', authMiddleware, authorizeRoles('customer', 'admin'), (req, res) =>
  orderController.placeOrder(req, res)
);

// Must come before /orders/:id
router.get('/orders/my-orders', authMiddleware, (req, res) =>
  orderController.getMyOrders(req, res)
);

router.get('/orders/:id', authMiddleware, (req, res) =>
  orderController.getOrderById(req, res)
);

router.patch('/orders/:id/cancel', authMiddleware, (req, res) =>
  orderController.cancelOrder(req, res)
);

// Admin Order Management Routes
router.get('/admin/orders', authMiddleware, authorizeRoles('admin'), (req, res) =>
  orderController.getAllOrders(req, res)
);

router.patch('/admin/orders/:id/status', authMiddleware, authorizeRoles('admin'), (req, res) =>
  orderController.updateOrderStatus(req, res)
);

module.exports = router;