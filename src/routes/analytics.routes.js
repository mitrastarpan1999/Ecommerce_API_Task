const express = require('express');
const router = express.Router();
const analyticsController = require('../controllers/analytics.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const authorizeRoles = require('../middlewares/role.middleware');

// Apply authentication & admin authorization to all analytics routes
router.use(authMiddleware, authorizeRoles('admin'));

// Assignment 1: Customer Order History using $lookup
router.get('/admin/customers/:id/orders', (req, res) =>
  analyticsController.getCustomerOrders(req, res)
);

// Assignment 2: Total Sales by Product using $group
router.get('/admin/reports/product-sales', (req, res) =>
  analyticsController.getProductSales(req, res)
);

// Assignment 3: Category-Wise Sales Report
router.get('/admin/reports/category-sales', (req, res) =>
  analyticsController.getCategorySales(req, res)
);

// Assignment 4: Monthly Revenue Report
router.get('/admin/reports/monthly-revenue', (req, res) =>
  analyticsController.getMonthlyRevenue(req, res)
);

// Assignment 5: Top 10 Customers by Spending
router.get('/admin/reports/top-customers', (req, res) =>
  analyticsController.getTopCustomers(req, res)
);

// Assignment 6: Product Rating Analytics
router.get('/admin/reports/product-ratings', (req, res) =>
  analyticsController.getProductRatings(req, res)
);

// Assignment 7: Payment Method Analytics
router.get('/admin/reports/payment-methods', (req, res) =>
  analyticsController.getPaymentMethods(req, res)
);

// Assignment 8: Customer Purchase Analytics using $facet
router.get('/admin/reports/customer-analytics', (req, res) =>
  analyticsController.getCustomerAnalytics(req, res)
);

module.exports = router;