const service = require('../services/profileService');

/**
 * @param {string} event
 * @param {(id: number, body: unknown) => Promise<import('../services/profileService').ProfileResult>} operation
 * @returns {import('express').RequestHandler}
 */
function profileHandler(event, operation) {
    return async (req, res, next) => {
        try {
            if (!req.user) {
                res.status(401).json({ success: false, message: 'Access denied. Please log in first.' });
                return;
            }
            const userId = req.user.id;
            const result = await operation(userId, req.body);
            if (result.kind === 'success') {
                req.log.info({ event, userId }, 'Profile operation completed');
                res.status(200).json(result.profile
                    ? { success: true, profile: result.profile }
                    : { success: true, message: 'Password changed successfully.' });
                return;
            }
            const statuses = { invalid: 400, forbidden: 403, notFound: 404, conflict: 409 };
            req.log.warn({ event: event + '_failed', userId, reason: result.kind }, 'Profile operation rejected');
            res.status(statuses[result.kind]).json({ success: false, message: result.message });
        } catch (error) {
            next(error);
        }
    };
}

module.exports = {
    getProfile: profileHandler('profile_retrieved', service.getProfile),
    updateProfile: profileHandler('profile_updated', service.updateProfile),
    changePassword: profileHandler('password_changed', service.changePassword)
};
