require('dotenv').config();

const jwtSecret = process.env.JWT_SECRET;

if (typeof jwtSecret !== 'string' || !jwtSecret.trim()) {
    throw new Error(
        'JWT_SECRET must be configured before starting the application.'
    );
}

module.exports = {
    jwtSecret
}; 