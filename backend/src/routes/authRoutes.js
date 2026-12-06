
const express = require('express');
const authController = require('../controllers/authController');

/** @type {import('express').Router} */
const router = express.Router();

// Authentication routes
router.post('/register', authController.registerUser);
router.post('/login', authController.loginUser);

module.exports = router;
