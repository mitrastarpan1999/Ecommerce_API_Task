const express = require('express');
const router = express.Router();
const userController = require('../controllers/user.controller');
const authMiddleware = require('../middlewares/auth.middleware');
const authorizeRoles = require('../middlewares/role.middleware');

// Public Auth Routes
router.post('/auth/register', (req, res) => userController.register(req, res));
router.post('/auth/login', (req, res) => userController.login(req, res));

// Authenticated User Profile Routes
router.get('/users/profile', authMiddleware, (req, res) => userController.getProfile(req, res));
router.put('/users/profile', authMiddleware, (req, res) => userController.updateProfile(req, res));

// Admin User Management Routes
router.get('/admin/users', authMiddleware, authorizeRoles('admin'), (req, res) =>
  userController.getAllUsers(req, res)
);
router.patch('/admin/users/:id/status', authMiddleware, authorizeRoles('admin'), (req, res) =>
  userController.toggleUserStatus(req, res)
);

module.exports = router;