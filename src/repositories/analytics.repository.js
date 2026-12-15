const mongoose = require('mongoose');
const User = require('../models/user.model');
const Order = require('../models/order.model');
const Product = require('../models/product.model');
const Payment = require('../models/payment.model');

class AnalyticsRepository {
  // Assignment 1: Customer Order History using $lookup
  // Starts from User so an existing customer with 0 orders still returns customer details + empty orders []
  async getCustomerOrderHistory(customerId) {
    const objectId = new mongoose.Types.ObjectId(customerId);

    const result = await User.aggregate([
      { $match: { _id: objectId } },
      {
        $lookup: {
          from: 'orders',
          let: { userId: '$_id' },
          pipeline: [
            { $match: { $expr: { $eq: ['$user', '$$userId'] } } },
            { $sort: { createdAt: -1 } },
            {
              $project: {
                _id: 1,
                orderNumber: 1,
                totalAmount: 1,
                orderStatus: 1,
                paymentStatus: 1,
                createdAt: 1,
              },
            },
          ],
          as: 'orders',
        },
      },
      {
        $project: {
          _id: 1,
          name: 1,
          email: 1,
          phone: 1,
          address: 1,
          isActive: 1,
          orders: 1,
        },
      },
    ]);

    return result[0] || null;
  }

  // Assignment 2: Total Sales by Product using $group
  async getProductSales(limit = 10) {
    return Order.aggregate([
      // Exclude cancelled orders from sales metrics
      { $match: { orderStatus: { $ne: 'cancelled' } } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          totalQuantitySold: { $sum: '$items.quantity' },
          totalRevenue: { $sum: '$items.subtotal' },
          orderCount: { $sum: 1 },
        },
      },
      {
        $lookup: {
          from: 'products',
          localField: '_id',
          foreignField: '_id',
          as: 'productDetails',
        },
      },
      { $unwind: '$productDetails' },
      {
        $project: {
          _id: 0,
          productId: '$_id',
          productName: '$productDetails.name',
          sku: '$productDetails.sku',
          totalQuantitySold: 1,
          totalRevenue: 1,
          orderCount: 1,
        },
      },
      { $sort: { totalRevenue: -1 } },
      { $limit: limit },
    ]);
  }

  // Assignment 3: Category-Wise Sales Report
  async getCategorySales() {
    return Order.aggregate([
      { $match: { orderStatus: { $ne: 'cancelled' } } },
      { $unwind: '$items' },
      {
        $lookup: {
          from: 'products',
          localField: 'items.product',
          foreignField: '_id',
          as: 'product',
        },
      },
      { $unwind: '$product' },
      {
        $lookup: {
          from: 'categories',
          localField: 'product.category',
          foreignField: '_id',
          as: 'category',
        },
      },
      { $unwind: '$category' },
      {
        $group: {
          _id: '$category._id',
          categoryName: { $first: '$category.name' },
          slug: { $first: '$category.slug' },
          totalQuantitySold: { $sum: '$items.quantity' },
          totalSales: { $sum: '$items.subtotal' },
        },
      },
      {
        $project: {
          _id: 0,
          categoryId: '$_id',
          categoryName: 1,
          slug: 1,
          totalQuantitySold: 1,
          totalSales: 1,
        },
      },
      { $sort: { totalSales: -1 } },
    ]);
  }

  // Assignment 4: Monthly Revenue Report
  // Rule: Revenue is calculated strictly from paid, non-cancelled orders (paymentStatus: 'paid')
  async getMonthlyRevenue(year) {
    const startOfYear = new Date(`${year}-01-01T00:00:00.000Z`);
    const endOfYear = new Date(`${year + 1}-01-01T00:00:00.000Z`);

    return Order.aggregate([
      {
        $match: {
          paymentStatus: 'paid',
          orderStatus: { $ne: 'cancelled' },
          createdAt: { $gte: startOfYear, $lt: endOfYear },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          monthlyRevenue: { $sum: '$totalAmount' },
          orderCount: { $sum: 1 },
        },
      },
      { $sort: { '_id.month': 1 } },
      {
        $project: {
          _id: 0,
          year: '$_id.year',
          monthNumber: '$_id.month',
          month: {
            $arrayElemAt: [
              [
                '',
                'January',
                'February',
                'March',
                'April',
                'May',
                'June',
                'July',
                'August',
                'September',
                'October',
                'November',
                'December',
              ],
              '$_id.month',
            ],
          },
          monthlyRevenue: 1,
          orderCount: 1,
        },
      },
    ]);
  }

  // Assignment 5: Top 10 Customers by Spending
  async getTopCustomers(limit = 10) {
    return Order.aggregate([
      {
        $match: {
          paymentStatus: 'paid',
          orderStatus: { $ne: 'cancelled' },
        },
      },
      {
        $group: {
          _id: '$user',
          totalSpending: { $sum: '$totalAmount' },
          orderCount: { $sum: 1 },
        },
      },
      { $sort: { totalSpending: -1 } },
      { $limit: limit },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'customer',
        },
      },
      { $unwind: '$customer' },
      {
        $project: {
          _id: 0,
          customerId: '$_id',
          name: '$customer.name',
          email: '$customer.email',
          totalSpending: 1,
          orderCount: 1,
        },
      },
    ]);
  }

  // Assignment 6: Product Rating Analytics
  // Uses preserveNullAndEmptyArrays: true so products with 0 reviews are intentionally handled before filtering
  async getProductRatings(minRating = 4) {
    return Product.aggregate([
      {
        $lookup: {
          from: 'reviews',
          localField: '_id',
          foreignField: 'product',
          as: 'reviews',
        },
      },
      {
        $unwind: {
          path: '$reviews',
          preserveNullAndEmptyArrays: true,
        },
      },
      {
        $group: {
          _id: '$_id',
          productName: { $first: '$name' },
          sku: { $first: '$sku' },
          averageRating: { $avg: '$reviews.rating' },
          totalReviews: {
            $sum: {
              $cond: [{ $ifNull: ['$reviews._id', false] }, 1, 0],
            },
          },
        },
      },
      {
        $addFields: {
          averageRating: { $ifNull: [{ $round: ['$averageRating', 2] }, 0] },
        },
      },
      {
        $match: {
          totalReviews: { $gt: 0 },
          averageRating: { $gt: minRating },
        },
      },
      { $sort: { averageRating: -1, totalReviews: -1 } },
      {
        $project: {
          _id: 0,
          productId: '$_id',
          productName: 1,
          sku: 1,
          averageRating: 1,
          totalReviews: 1,
        },
      },
    ]);
  }

  // Assignment 7: Payment Method Analytics
  async getPaymentMethodAnalytics() {
    return Payment.aggregate([
      { $match: { status: 'success' } },
      {
        $group: {
          _id: '$paymentMethod',
          transactionCount: { $count: {} },
          totalAmountCollected: { $sum: '$amount' },
        },
      },
      { $sort: { totalAmountCollected: -1 } },
      {
        $project: {
          _id: 0,
          paymentMethod: '$_id',
          transactionCount: 1,
          totalAmountCollected: 1,
        },
      },
    ]);
  }

  // Assignment 8: Customer Purchase Analytics using $facet
  // Input collection: Orders (with a sub-lookup on Users for total customer count & top customer profiles)
  async getCustomerPurchaseAnalytics() {
    const [analytics] = await Order.aggregate([
      {
        $facet: {
          // Facet 1: Overall Order & Revenue Summary (non-cancelled orders)
          orderSummary: [
            { $match: { orderStatus: { $ne: 'cancelled' } } },
            {
              $group: {
                _id: null,
                totalOrders: { $sum: 1 },
                totalRevenue: {
                  $sum: {
                    $cond: [{ $eq: ['$paymentStatus', 'paid'] }, '$totalAmount', 0],
                  },
                },
              },
            },
            { $project: { _id: 0, totalOrders: 1, totalRevenue: 1 } },
          ],

          // Facet 2: Top 5 Customers by Paid Spending
          topFiveCustomers: [
            {
              $match: {
                paymentStatus: 'paid',
                orderStatus: { $ne: 'cancelled' },
              },
            },
            {
              $group: {
                _id: '$user',
                totalSpent: { $sum: '$totalAmount' },
                orderCount: { $sum: 1 },
              },
            },
            { $sort: { totalSpent: -1 } },
            { $limit: 5 },
            {
              $lookup: {
                from: 'users',
                localField: '_id',
                foreignField: '_id',
                as: 'customer',
              },
            },
            { $unwind: '$customer' },
            {
              $project: {
                _id: 0,
                customerId: '$_id',
                name: '$customer.name',
                email: '$customer.email',
                totalSpent: 1,
                orderCount: 1,
              },
            },
          ],

          // Facet 3: 5 Most Recent Orders across all statuses
          recentOrders: [
            { $sort: { createdAt: -1 } },
            { $limit: 5 },
            {
              $lookup: {
                from: 'users',
                localField: 'user',
                foreignField: '_id',
                as: 'customer',
              },
            },
            { $unwind: '$customer' },
            {
              $project: {
                _id: 1,
                orderNumber: 1,
                totalAmount: 1,
                orderStatus: 1,
                paymentStatus: 1,
                createdAt: 1,
                customerName: '$customer.name',
              },
            },
          ],

          // Facet 4: Order-Status Breakdown across all orders
          orderStatusSummary: [
            {
              $group: {
                _id: '$orderStatus',
                count: { $sum: 1 },
                totalValue: { $sum: '$totalAmount' },
              },
            },
            {
              $project: {
                _id: 0,
                status: '$_id',
                count: 1,
                totalValue: 1,
              },
            },
            { $sort: { count: -1 } },
          ],
        },
      },
    ]);

    // Total registered customers from Users collection
    const totalCustomers = await User.countDocuments({ role: 'customer' });

    return {
      overview: {
        totalCustomers,
        totalOrders: analytics.orderSummary[0]?.totalOrders || 0,
        totalRevenue: analytics.orderSummary[0]?.totalRevenue || 0,
      },
      topFiveCustomers: analytics.topFiveCustomers,
      recentOrders: analytics.recentOrders,
      orderStatusSummary: analytics.orderStatusSummary,
    };
  }
}

module.exports = new AnalyticsRepository();