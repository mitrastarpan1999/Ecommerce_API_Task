const mongoose = require('mongoose');
const Product = require('../models/product.model');
const Category = require('../models/category.model');

class ProductController {
  // ==========================================
  // CATEGORY MANAGEMENT (Module 2)
  // ==========================================

  // POST /api/categories (Admin)
  async createCategory(req, res) {
    try {
      const { name, description } = req.body;

      if (!name) {
        return res.status(400).json({
          success: false,
          message: 'Category name is required',
        });
      }

      const slug = name
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '');

      const existingCategory = await Category.findOne({
        $or: [{ name: name.trim() }, { slug }],
      });

      if (existingCategory) {
        return res.status(409).json({
          success: false,
          message: 'Category with this name or slug already exists',
        });
      }

      const newCategory = new Category({
        name: name.trim(),
        slug,
        description,
      });

      const savedCategory = await newCategory.save();

      return res.status(201).json({
        success: true,
        message: 'Category created successfully',
        data: savedCategory,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // GET /api/categories (Public)
  async getAllCategories(req, res) {
    try {
      const filter = {};
      if (req.query.isActive !== undefined) {
        filter.isActive = req.query.isActive === 'true';
      }

      const categories = await Category.find(filter).sort({ name: 1 });

      return res.status(200).json({
        success: true,
        message: 'Categories fetched successfully',
        data: categories,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // PUT /api/categories/:id (Admin)
  async updateCategory(req, res) {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category ID',
        });
      }

      const { name, description, isActive } = req.body;
      const updateData = {};

      if (name) {
        updateData.name = name.trim();
        updateData.slug = name
          .toLowerCase()
          .trim()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/(^-|-$)/g, '');
      }
      if (description !== undefined) updateData.description = description;
      if (typeof isActive === 'boolean') updateData.isActive = isActive;

      const updatedCategory = await Category.findByIdAndUpdate(id, updateData, {
        new: true,
        runValidators: true,
      });

      if (!updatedCategory) {
        return res.status(404).json({
          success: false,
          message: `No category found with id ${id}`,
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Category updated successfully',
        data: updatedCategory,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // DELETE /api/categories/:id (Admin)
  async deleteCategory(req, res) {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category ID',
        });
      }

      // Prevent deleting a category that still has active products
      const productCount = await Product.countDocuments({ category: id, isActive: true });
      if (productCount > 0) {
        return res.status(400).json({
          success: false,
          message: `Cannot delete category: ${productCount} active product(s) are still linked to it`,
        });
      }

      const deletedCategory = await Category.findByIdAndDelete(id);
      if (!deletedCategory) {
        return res.status(404).json({
          success: false,
          message: `No category found with id ${id}`,
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Category deleted successfully',
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // ==========================================
  // PRODUCT MANAGEMENT (Module 2)
  // ==========================================

  // POST /api/products (Admin)
  async createProduct(req, res) {
    try {
      const { name, sku, category, price, stock } = req.body;

      if (!name || !sku || !category || price === undefined || stock === undefined) {
        return res.status(400).json({
          success: false,
          message: 'Name, SKU, category, price, and stock are required',
        });
      }

      if (!mongoose.Types.ObjectId.isValid(category)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid category ObjectId',
        });
      }

      // Validate category reference exists and is active
      const categoryExists = await Category.findById(category);
      if (!categoryExists || !categoryExists.isActive) {
        return res.status(404).json({
          success: false,
          message: 'Referenced category does not exist or is inactive',
        });
      }

      // Check duplicate SKU
      const existingSku = await Product.findOne({ sku: sku.toUpperCase().trim() });
      if (existingSku) {
        return res.status(409).json({
          success: false,
          message: `Product with SKU ${sku.toUpperCase()} already exists`,
        });
      }

      const newProduct = new Product({
        name: name.trim(),
        sku: sku.toUpperCase().trim(),
        category,
        price,
        stock,
      });

      const savedProduct = await newProduct.save();

      return res.status(201).json({
        success: true,
        message: 'Product created successfully',
        data: savedProduct,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // GET /api/products (Public - search by name/SKU, filter by category & price range, pagination & sorting)
  async getAllProducts(req, res) {
    try {
      const page = Math.max(1, parseInt(req.query.page, 10) || 1);
      const limit = Math.max(1, parseInt(req.query.limit, 10) || 10);
      const skip = (page - 1) * limit;

      const filter = {};

      // Default to active products unless admin explicitly queries isActive=false or all
      if (req.query.isActive !== undefined) {
        filter.isActive = req.query.isActive === 'true';
      } else {
        filter.isActive = true;
      }

      // Search by name or SKU
      if (req.query.search) {
        filter.$or = [
          { name: { $regex: req.query.search.trim(), $options: 'i' } },
          { sku: { $regex: req.query.search.trim(), $options: 'i' } },
        ];
      }

      // Filter by category ObjectId
      if (req.query.category) {
        if (!mongoose.Types.ObjectId.isValid(req.query.category)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid category ID in filter',
          });
        }
        filter.category = req.query.category;
      }

      // Filter by price range (minPrice / maxPrice)
      if (req.query.minPrice !== undefined || req.query.maxPrice !== undefined) {
        filter.price = {};
        if (req.query.minPrice !== undefined) {
          filter.price.$gte = Number(req.query.minPrice);
        }
        if (req.query.maxPrice !== undefined) {
          filter.price.$lte = Number(req.query.maxPrice);
        }
      }

      // Sorting (e.g., ?sortBy=price&order=asc or ?sortBy=createdAt&order=desc)
      const allowedSortFields = ['price', 'createdAt', 'name', 'stock'];
      const sortBy = allowedSortFields.includes(req.query.sortBy)
        ? req.query.sortBy
        : 'createdAt';
      const sortOrder = req.query.order === 'asc' ? 1 : -1;

      const [products, total] = await Promise.all([
        Product.find(filter)
          .populate('category', 'name slug')
          .sort({ [sortBy]: sortOrder })
          .skip(skip)
          .limit(limit),
        Product.countDocuments(filter),
      ]);

      return res.status(200).json({
        success: true,
        message: 'Products fetched successfully',
        data: products,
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

  // GET /api/products/:id (Public)
  async getSingleProduct(req, res) {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid product ID',
        });
      }

      const product = await Product.findById(id).populate('category', 'name slug description');
      if (!product) {
        return res.status(404).json({
          success: false,
          message: `No product found with id ${id}`,
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Product fetched successfully',
        data: product,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // PUT /api/products/:id (Admin)
  async updateProduct(req, res) {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid product ID',
        });
      }

      const existingProduct = await Product.findById(id);
      if (!existingProduct) {
        return res.status(404).json({
          success: false,
          message: `No product found with id ${id}`,
        });
      }

      const { name, sku, category, price, stock, isActive } = req.body;
      const updateData = {};

      if (name !== undefined) updateData.name = name.trim();
      if (sku !== undefined) updateData.sku = sku.toUpperCase().trim();
      if (price !== undefined) updateData.price = price;
      if (stock !== undefined) updateData.stock = stock;
      if (typeof isActive === 'boolean') updateData.isActive = isActive;

      if (category !== undefined) {
        if (!mongoose.Types.ObjectId.isValid(category)) {
          return res.status(400).json({
            success: false,
            message: 'Invalid category ObjectId',
          });
        }
        const categoryExists = await Category.findById(category);
        if (!categoryExists || !categoryExists.isActive) {
          return res.status(404).json({
            success: false,
            message: 'Referenced category does not exist or is inactive',
          });
        }
        updateData.category = category;
      }

      const updatedProduct = await Product.findByIdAndUpdate(id, updateData, {
        new: true,
        runValidators: true,
      }).populate('category', 'name slug');

      return res.status(200).json({
        success: true,
        message: 'Product updated successfully',
        data: updatedProduct,
      });
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({
          success: false,
          message: 'Duplicate SKU: another product already uses this SKU',
        });
      }
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // DELETE /api/products/:id (Admin - soft deactivate by default, or hard delete if ?hard=true)
  async deleteProduct(req, res) {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid product ID',
        });
      }

      if (req.query.hard === 'true') {
        const deleted = await Product.findByIdAndDelete(id);
        if (!deleted) {
          return res.status(404).json({
            success: false,
            message: `No product found with id ${id}`,
          });
        }
        return res.status(200).json({
          success: true,
          message: 'Product permanently deleted',
        });
      }

      // Soft delete/deactivate to preserve historical Order and Review references
      const deactivated = await Product.findByIdAndUpdate(
        id,
        { isActive: false },
        { new: true }
      );

      if (!deactivated) {
        return res.status(404).json({
          success: false,
          message: `No product found with id ${id}`,
        });
      }

      return res.status(200).json({
        success: true,
        message: 'Product deactivated successfully',
        data: deactivated,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  // GET /api/products/low-stock (Admin - low-stock product listings)
  async getLowStockProducts(req, res) {
    try {
      const threshold = Math.max(0, parseInt(req.query.threshold, 10) || 10);

      const products = await Product.find({
        isActive: true,
        stock: { $lte: threshold },
      })
        .populate('category', 'name slug')
        .sort({ stock: 1 });

      return res.status(200).json({
        success: true,
        message: `Products with stock at or below ${threshold} fetched successfully`,
        count: products.length,
        data: products,
      });
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
}

module.exports = new ProductController();