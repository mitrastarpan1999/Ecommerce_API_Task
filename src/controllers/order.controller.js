const mongoose = require('mongoose');
const crypto = require('crypto');
const Order = require('../models/order.model');
const Product = require('../models/product.model');
const Payment = require('../models/payment.model');

class OrderController {
  // POST /api/orders (Customer)
  async placeOrder(req, res) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { items, paymentMethod = 'UPI' } = req.body;
      const userId = req.user.id;

      if (!Array.isArray(items) || items.length === 0) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({
          success: false,
          message: 'Order must contain at least one item',
        });
      }

      const allowedPaymentMethods = ['UPI', 'Card', 'Net Banking', 'Wallet', 'COD'];
      if (!allowedPaymentMethods.includes(paymentMethod)) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({
          success: false,
          message: `Invalid payment method. Allowed: ${allowedPaymentMethods.join(', ')}`,
        });
      }

      // Merge duplicate product entries in the cart if any
      const mergedItemsMap = new Map();
      for (const item of items) {
        if (!item.product || !mongoose.Types.ObjectId.isValid(item.product)) {
          await session.abortTransaction();
          session.endSession();
          return res.status(400).json({
            success: false,
            message: 'Invalid product ID in order items',
          });
        }

        const qty = Number(item.quantity);
        if (!Number.isInteger(qty) || qty < 1) {
          await session.abortTransaction();
          session.endSession();
          return res.status(400).json({
            success: false,
            message: 'Item quantity must be a positive integer',
          });
        }

        const prodIdStr = item.product.toString();
        mergedItemsMap.set(prodIdStr, (mergedItemsMap.get(prodIdStr) || 0) + qty);
      }

      const orderItems = [];
      let totalAmount = 0;

      // Fetch real prices from DB, validate stock, and deduct inventory atomically
      for (const [productId, quantity] of mergedItemsMap.entries()) {
        const product = await Product.findById(productId).session(session);

        if (!product || !product.isActive) {
          await session.abortTransaction();
          session.endSession();
          return res.status(404).json({
            success: false,
            message: `Product ${productId} not found or is currently unavailable`,
          });
        }

        if (product.stock < quantity) {
          await session.abortTransaction();
          session.endSession();
          return res.status(400).json({
            success: false,
            message: `Insufficient stock for "${product.name}". Available: ${product.stock}, Requested: ${quantity}`,
          });
        }

        // Deduct stock
        product.stock -= quantity;
        await product.save({ session });

        // Server-calculated price & subtotal (never trust client prices)
        const subtotal = product.price * quantity;
        totalAmount += subtotal;

        orderItems.push({
          product: product._id,
          quantity,
          price: product.price,
          subtotal,
        });
      }

      const orderNumber = `ORD-${Date.now()}-${crypto.randomInt(100, 999)}`;
      const isOnlinePayment = paymentMethod !== 'COD';

      const newOrder = new Order({
        user: userId,
        orderNumber,
        items: orderItems,
        totalAmount,
        paymentStatus: isOnlinePayment ? 'paid' : 'pending',
        orderStatus: isOnlinePayment ? 'confirmed' : 'pending',
      });

      const savedOrder = await newOrder.save({ session });

      // Record payment entry
      const transactionId = `TXN-${Date.now()}-${crypto.randomInt(1000, 9999)}`;
      const paymentRecord = new Payment({
        order: savedOrder._id,
        user: userId,
        transactionId,
        amount: totalAmount,
        paymentMethod,
        status: isOnlinePayment ? 'success' : 'pending',
        paidAt: isOnlinePayment ? new Date() : null,
      });

      await paymentRecord.save({ session });

      await session.commitTransaction();
      session.endSession();

      const populatedOrder = await Order.findById(savedOrder._id)
        .populate('user', 'name email phone')
        .populate('items.product', 'name sku price');

      return res.status(201).json({
        success: true,
        message: 'Order placed successfully',
        data: populatedOrder,
      });
    } catch (error) {
      await session.abortTransaction();
      session.endSession();
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // GET /api/orders/my-orders (Customer - own order history with pagination)
  async getMyOrders(req, res) {
    try {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
      const skip = (page - 1) * limit;

      const filter = { user: req.user.id };
      if (req.query.orderStatus) {
        filter.orderStatus = req.query.orderStatus;
      }

      const [orders, total] = await Promise.all([
        Order.find(filter)
          .populate('items.product', 'name sku price')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        Order.countDocuments(filter),
      ]);

      return res.status(200).json({
        success: true,
        message: 'Customer orders fetched successfully',
        data: orders,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // GET /api/orders/:id (Customer for own order, or Admin for any order)
  async getOrderById(req, res) {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid order ID',
        });
      }

      const order = await Order.findById(id)
        .populate('user', 'name email phone address')
        .populate('items.product', 'name sku price');

      if (!order) {
        return res.status(404).json({
          success: false,
          message: `No order found with id ${id}`,
        });
      }

      // Ensure customer can only access their own order
      if (req.user.role !== 'admin' && order.user._id.toString() !== req.user.id) {
        return res.status(403).json({
          success: false,
          message: 'Access denied: You can only view your own orders',
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Order details fetched successfully',
        data: order,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // GET /api/admin/orders (Admin - view all orders with filters & pagination)
  async getAllOrders(req, res) {
    try {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
      const skip = (page - 1) * limit;

      const filter = {};
      if (req.query.orderStatus) filter.orderStatus = req.query.orderStatus;
      if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
      if (req.query.orderNumber) {
        filter.orderNumber = { $regex: req.query.orderNumber.trim(), $options: 'i' };
      }

      const [orders, total] = await Promise.all([
        Order.find(filter)
          .populate('user', 'name email phone')
          .populate('items.product', 'name sku')
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limit),
        Order.countDocuments(filter),
      ]);

      return res.status(200).json({
        success: true,
        message: 'All orders fetched successfully',
        data: orders,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit),
        },
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // PATCH /api/admin/orders/:id/status (Admin - enforce valid order status transitions)
  async updateOrderStatus(req, res) {
    try {
      const { id } = req.params;
      const { orderStatus } = req.body;

      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid order ID',
        });
      }

      const allowedStatuses = ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'];
      if (!allowedStatuses.includes(orderStatus)) {
        return res.status(400).json({
          success: false,
          message: `Invalid orderStatus. Allowed: ${allowedStatuses.join(', ')}`,
        });
      }

      // Direct cancellation to cancelOrder so stock restoration & refund rules run atomically
      if (orderStatus === 'cancelled') {
        return this.cancelOrder(req, res);
      }

      const order = await Order.findById(id);
      if (!order) {
        return res.status(404).json({
          success: false,
          message: `No order found with id ${id}`,
        });
      }

      // Enforce valid forward status transitions
      const validTransitions = {
        pending: ['confirmed'],
        confirmed: ['shipped'],
        shipped: ['delivered'],
        delivered: [],
        cancelled: [],
      };

      if (!validTransitions[order.orderStatus].includes(orderStatus)) {
        return res.status(400).json({
          success: false,
          message: `Cannot transition order from "${order.orderStatus}" to "${orderStatus}"`,
        });
      }

      order.orderStatus = orderStatus;

      // Mark COD orders as paid upon delivery
      if (orderStatus === 'delivered' && order.paymentStatus === 'pending') {
        order.paymentStatus = 'paid';
        await Payment.findOneAndUpdate(
          { order: order._id },
          { status: 'success', paidAt: new Date() }
        );
      }

      const updatedOrder = await order.save();

      return res.status(200).json({
        success: true,
        message: `Order status updated to "${orderStatus}"`,
        data: updatedOrder,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // PATCH /api/orders/:id/cancel (Customer or Admin - atomic stock restoration & refund)
  async cancelOrder(req, res) {
    const session = await mongoose.startSession();
    session.startTransaction();

    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({
          success: false,
          message: 'Invalid order ID',
        });
      }

      const order = await Order.findById(id).session(session);
      if (!order) {
        await session.abortTransaction();
        session.endSession();
        return res.status(404).json({
          success: false,
          message: `No order found with id ${id}`,
        });
      }

      // Ownership check for non-admin users
      if (req.user.role !== 'admin' && order.user.toString() !== req.user.id) {
        await session.abortTransaction();
        session.endSession();
        return res.status(403).json({
          success: false,
          message: 'Access denied: You can only cancel your own orders',
        });
      }

      // Business rules for cancellation eligibility
      if (order.orderStatus === 'cancelled') {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({
          success: false,
          message: 'Order is already cancelled',
        });
      }

      if (order.orderStatus === 'delivered') {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({
          success: false,
          message: 'Delivered orders cannot be cancelled',
        });
      }

      if (req.user.role !== 'admin' && order.orderStatus === 'shipped') {
        await session.abortTransaction();
        session.endSession();
        return res.status(400).json({
          success: false,
          message: 'Shipped orders can only be cancelled by an administrator',
        });
      }

      // Restore inventory for each item in the cancelled order
      for (const item of order.items) {
        await Product.findByIdAndUpdate(
          item.product,
          { $inc: { stock: item.quantity } },
          { session }
        );
      }

      order.orderStatus = 'cancelled';

      if (order.paymentStatus === 'paid') {
        order.paymentStatus = 'refunded';
        await Payment.findOneAndUpdate(
          { order: order._id },
          { status: 'refunded' },
          { session }
        );
      } else if (order.paymentStatus === 'pending') {
        order.paymentStatus = 'failed';
        await Payment.findOneAndUpdate(
          { order: order._id },
          { status: 'failed' },
          { session }
        );
      }

      const cancelledOrder = await order.save({ session });

      await session.commitTransaction();
      session.endSession();

      return res.status(200).json({
        success: true,
        message: 'Order cancelled and inventory restored successfully',
        data: cancelledOrder,
      });
    } catch (error) {
      await session.abortTransaction();
      session.endSession();
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
}

module.exports = new OrderController();