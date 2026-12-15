const mongoose = require('mongoose');
const analyticsRepository = require('../repositories/analytics.repository');

class AnalyticsService {
  async fetchCustomerOrderHistory(customerId) {
    if (!mongoose.Types.ObjectId.isValid(customerId)) {
      const err = new Error('Invalid customer ID format');
      err.statusCode = 400;
      throw err;
    }

    const data = await analyticsRepository.getCustomerOrderHistory(customerId);
    if (!data) {
      const err = new Error(`No customer found with id ${customerId}`);
      err.statusCode = 404;
      throw err;
    }

    return data;
  }

  async fetchProductSales(limitParam) {
    const limit = Math.min(100, Math.max(1, parseInt(limitParam, 10) || 10));
    return analyticsRepository.getProductSales(limit);
  }

  async fetchCategorySales() {
    return analyticsRepository.getCategorySales();
  }

  async fetchMonthlyRevenue(yearParam) {
    const currentYear = new Date().getFullYear();
    const year = yearParam ? parseInt(yearParam, 10) : currentYear;

    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      const err = new Error('Invalid year query parameter. Provide a valid 4-digit year (e.g., 2026).');
      err.statusCode = 400;
      throw err;
    }

    const breakdown = await analyticsRepository.getMonthlyRevenue(year);

    return {
      year,
      revenueRule: 'Includes only orders with paymentStatus = "paid" and orderStatus != "cancelled"',
      months: breakdown,
    };
  }

  async fetchTopCustomers() {
    return analyticsRepository.getTopCustomers(10);
  }

  async fetchProductRatings(minRatingParam) {
    const minRating = minRatingParam !== undefined ? Number(minRatingParam) : 4;
    if (Number.isNaN(minRating) || minRating < 0 || minRating > 5) {
      const err = new Error('minRating must be a number between 0 and 5');
      err.statusCode = 400;
      throw err;
    }

    return analyticsRepository.getProductRatings(minRating);
  }

  async fetchPaymentMethods() {
    return analyticsRepository.getPaymentMethodAnalytics();
  }

  async fetchCustomerAnalytics() {
    return analyticsRepository.getCustomerPurchaseAnalytics();
  }
}

module.exports = new AnalyticsService();