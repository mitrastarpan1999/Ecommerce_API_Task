const express = require('express');
const router = express.Router();
const productController = require('../controllers/product.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const authorizeRoles = require('../middlewares/role.middleware');

// ==========================================
// CATEGORY ROUTES
// ==========================================
router.get('/categories', (req, res) => productController.getAllCategories(req, res));

router.post('/categories', authMiddleware, authorizeRoles('admin'), (req, res) =>
  productController.createCategory(req, res)
);
router.put('/categories/:id', authMiddleware, authorizeRoles('admin'), (req, res) =>
  productController.updateCategory(req, res)
);
router.delete('/categories/:id', authMiddleware, authorizeRoles('admin'), (req, res) =>
  productController.deleteCategory(req, res)
);

// ==========================================
// PRODUCT ROUTES
// ==========================================
// Must come before /products/:id
router.get('/products/low-stock', authMiddleware, authorizeRoles('admin'), (req, res) =>
  productController.getLowStockProducts(req, res)
);

router.get('/products', (req, res) => productController.getAllProducts(req, res));
router.get('/products/:id', (req, res) => productController.getSingleProduct(req, res));

router.post('/products', authMiddleware, authorizeRoles('admin'), (req, res) =>
  productController.createProduct(req, res)
);
router.put('/products/:id', authMiddleware, authorizeRoles('admin'), (req, res) =>
  productController.updateProduct(req, res)
);
router.delete('/products/:id', authMiddleware, authorizeRoles('admin'), (req, res) =>
  productController.deleteProduct(req, res)
);

module.exports = router;