const express = require('express');
const noteController = require('../controllers/noteController');
const authMiddleware = require('../middleware/authMiddleware');

/** @type {import('express').Router} */
const router = express.Router();

// Protect all note routes
router.use(authMiddleware);

// Notes CRUD routes
router.post('/', noteController.createNote);
router.get('/', noteController.getAllNotes);
router.get('/:id', noteController.getSingleNote);
router.put('/:id', noteController.editNote);
router.patch('/:id/pin', noteController.setNotePinned);
router.patch('/:id/organization', noteController.setNoteOrganization);
router.delete('/:id', noteController.removeNote);

module.exports = router;
