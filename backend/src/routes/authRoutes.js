const express = require('express');
const authController = require('../controllers/authController');
const profileController = require('../controllers/profileController');
const authMiddleware = require('../middleware/authMiddleware');

/** @type {import('express').Router} */
const router = express.Router();

// Authentication routes
router.post('/register', authController.registerUser);
router.post('/login', authController.loginUser);

router.get('/profile', authMiddleware, profileController.getProfile);
router.patch('/profile', authMiddleware, profileController.updateProfile);
router.patch('/profile/password', authMiddleware, profileController.changePassword);

module.exports = router;
