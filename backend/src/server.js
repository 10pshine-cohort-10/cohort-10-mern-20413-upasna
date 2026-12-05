const authRoutes = require('./routes/authRoutes'); 
const noteRoutes = require('./routes/noteRoutes'); 
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const pino = require('pino');
const pinoHttp = require('pino-http');

// Load environment variables
dotenv.config();

// Create Express application
const app = express();

// Create Pino logger
const logger = pino({
    level: process.env.LOG_LEVEL || 'info'
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(pinoHttp({ logger }));
// Authentication routes
app.use('/api/auth', authRoutes); 
// Notes routes
app.use('/api/notes', noteRoutes); 

// Test route
app.get('/api/health', (req, res) => {
    res.status(200).json({
        success: true,
        message: 'Notes App Backend is running!'
    });
});

// Global error handling
app.use((err, req, res, next) => {
    req.log.error(err);

    res.status(err.status || 500).json({
        success: false,
        message: 'Something went wrong!'
    });
});

// Start server
const PORT = process.env.PORT || 5000;

if (require.main === module) {
    app.listen(PORT, () => {
        logger.info(`Server running on port ${PORT}`);
    });
}

// Export app for testing
module.exports = app;
