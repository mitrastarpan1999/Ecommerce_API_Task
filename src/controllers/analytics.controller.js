const analyticsService = require('../services/analytics.service');

class AnalyticsController {
  // Assignment 1: GET /api/admin/customers/:id/orders
  async getCustomerOrders(req, res) {
    try {
      const data = await analyticsService.fetchCustomerOrderHistory(req.params.id);
      return res.status(200).json({
        success: true,
        message: 'Customer order history fetched successfully',
        data,
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // Assignment 2: GET /api/admin/reports/product-sales
  async getProductSales(req, res) {
    try {
      const data = await analyticsService.fetchProductSales(req.query.limit);
      return res.status(200).json({
        success: true,
        message: 'Product sales report fetched successfully',
        data,
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // Assignment 3: GET /api/admin/reports/category-sales
  async getCategorySales(req, res) {
    try {
      const data = await analyticsService.fetchCategorySales();
      return res.status(200).json({
        success: true,
        message: 'Category sales report fetched successfully',
        data,
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // Assignment 4: GET /api/admin/reports/monthly-revenue?year=2026
  async getMonthlyRevenue(req, res) {
    try {
      const data = await analyticsService.fetchMonthlyRevenue(req.query.year);
      return res.status(200).json({
        success: true,
        message: 'Monthly revenue report fetched successfully',
        data,
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // Assignment 5: GET /api/admin/reports/top-customers
  async getTopCustomers(req, res) {
    try {
      const data = await analyticsService.fetchTopCustomers();
      return res.status(200).json({
        success: true,
        message: 'Top 10 customers report fetched successfully',
        data,
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // Assignment 6: GET /api/admin/reports/product-ratings
  async getProductRatings(req, res) {
    try {
      const data = await analyticsService.fetchProductRatings(req.query.minRating);
      return res.status(200).json({
        success: true,
        message: 'Product rating analytics fetched successfully',
        data,
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // Assignment 7: GET /api/admin/reports/payment-methods
  async getPaymentMethods(req, res) {
    try {
      const data = await analyticsService.fetchPaymentMethods();
      return res.status(200).json({
        success: true,
        message: 'Payment method analytics fetched successfully',
        data,
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // Assignment 8: GET /api/admin/reports/customer-analytics
  async getCustomerAnalytics(req, res) {
    try {
      const data = await analyticsService.fetchCustomerAnalytics();
      return res.status(200).json({
        success: true,
        message: 'Customer purchase analytics fetched successfully',
        data,
      });
    } catch (error) {
      return res.status(error.statusCode || 500).json({
        success: false,
        message: error.message,
      });
    }
  }
}

module.exports = new AnalyticsController();