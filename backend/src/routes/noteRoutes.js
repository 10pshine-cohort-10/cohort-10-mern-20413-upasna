
const express = require('express');
const router = express.Router();

const authMiddleware = require('../middleware/authMiddleware');

const {
    createNote,
    getAllNotes,
    getSingleNote,
    editNote,
    removeNote
} = require('../controllers/noteController');

// All routes below require login
router.use(authMiddleware);

// Create a note
router.post('/', createNote);

// Get all notes
router.get('/', getAllNotes);

// Get a single note
router.get('/:id', getSingleNote);

// Update a note
router.put('/:id', editNote);

// Delete a note
router.delete('/:id', removeNote);

module.exports = router;
