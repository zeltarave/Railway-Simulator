const { body, param, query } = require('express-validator');

const ANNOUNCEMENT_ALLOWED_SORT_COLUMNS = ['announcement_id', 'message_type', 'is_active', 'valid_from', 'valid_until', 'created_at', 'updated_at', 'station_id'];
const ANNOUNCEMENT_DEFAULT_SORT_BY = 'created_at';
const ANNOUNCEMENT_DEFAULT_ORDER = 'DESC';

const ALLOWED_ANNOUNCEMENT_TYPES = ['INFO', 'WARNING', 'ALERT', 'UPDATE', 'CANCELLATION', 'SERVICE'];

const announcementIdParamValidator = [
    param('announcementId')
        .exists().withMessage('Announcement ID parameter is required.')
        .isInt({ min: 1 }).withMessage('Announcement ID parameter must be a positive integer.'),
];

const createAnnouncementValidator = [
    body('message_content_it')
        .trim()
        .notEmpty().withMessage('message_content_it is required.')
        .isString().withMessage('message_content_it must be a string.')
        .isLength({ min: 5, max: 2000 }).withMessage('message_content_it must be between 5 and 2000 characters.'),
    body('station_id')
        .optional({ nullable: true })
        .isInt({ min: 1 }).withMessage('station_id, if provided, must be a positive integer.'),
    body('message_type')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(ALLOWED_ANNOUNCEMENT_TYPES).withMessage(`message_type must be one of: ${ALLOWED_ANNOUNCEMENT_TYPES.join(', ')}`),
    body('is_active')
        .optional()
        .isBoolean().withMessage('is_active must be a boolean value (true or false).')
        .toBoolean(),
    body('valid_from')
        .optional({ nullable: true })
        .isISO8601().withMessage('valid_from must be a valid ISO 8601 date-time string (YYYY-MM-DDTHH:mm:ss.sssZ).')
        .toDate(),
    body('valid_until')
        .optional({ nullable: true })
        .isISO8601().withMessage('valid_until must be a valid ISO 8601 date-time string.')
        .toDate()
        .custom((value, { req }) => {
            if (req.body.valid_from && value && new Date(value) < new Date(req.body.valid_from)) {
                throw new Error('valid_until must be after valid_from.');
            }
            return true;
        }),
];

const updateAnnouncementValidator = [
    body('message_content_it')
        .optional()
        .trim()
        .notEmpty().withMessage('message_content_it cannot be empty if provided.')
        .isString().withMessage('message_content_it must be a string.')
        .isLength({ min: 5, max: 2000 }).withMessage('message_content_it must be between 5 and 2000 characters.'),
    body('station_id')
        .optional({ nullable: true })
        .custom((value) => {
            if (value === null || (Number.isInteger(value) && value >= 1)) {
                return true;
            }
            throw new Error('station_id must be a positive integer or null.');
        }),
    body('message_type')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(ALLOWED_ANNOUNCEMENT_TYPES).withMessage(`message_type must be one of: ${ALLOWED_ANNOUNCEMENT_TYPES.join(', ')}`),
    body('is_active')
        .optional()
        .isBoolean().withMessage('is_active must be a boolean value.')
        .toBoolean(),
    body('valid_from')
        .optional({ nullable: true })
        .isISO8601().withMessage('valid_from must be a valid ISO 8601 date-time string.')
        .toDate(),
    body('valid_until')
        .optional({ nullable: true })
        .isISO8601().withMessage('valid_until must be a valid ISO 8601 date-time string.')
        .toDate()
        .custom((value, { req }) => {
            const validFrom = req.body.valid_from ? new Date(req.body.valid_from) : null;
            if (validFrom && value && new Date(value) < validFrom) {
                throw new Error('valid_until must be after valid_from.');
            }
            return true;
        }),
    body().custom((value, { req }) => {
        const allowedFields = ['message_content_it', 'station_id', 'message_type', 'is_active', 'valid_from', 'valid_until'];
        if (allowedFields.every(field => req.body[field] === undefined)) {
            throw new Error(`At least one field (${allowedFields.join(', ')}) must be provided for update.`);
        }
        return true;
    }),
];

const listAnnouncementsValidator = [
    query('limit')
        .optional()
        .isInt({ min: 1, max: 100 }).withMessage('Limit must be an integer between 1 and 100.')
        .toInt(),
    query('offset')
        .optional()
        .isInt({ min: 0 }).withMessage('Offset must be a non-negative integer.')
        .toInt(),
    query('sortBy')
        .optional()
        .isString().withMessage('sortBy must be a string.')
        .custom(value => {
            if (!ANNOUNCEMENT_ALLOWED_SORT_COLUMNS.includes(value)) {
                throw new Error(`Invalid sortBy value. Allowed values are: ${ANNOUNCEMENT_ALLOWED_SORT_COLUMNS.join(', ')}`);
            }
            return true;
        }),
    query('order')
        .optional()
        .isString().withMessage('Order must be a string.')
        .toUpperCase()
        .isIn(['ASC', 'DESC']).withMessage('Invalid order value. Must be "ASC" or "DESC".'),
    query('station_id')
        .optional()
        .isInt({ min: 1 }).withMessage('station_id filter must be a positive integer.')
        .toInt(),
    query('is_active')
        .optional()
        .isBoolean().withMessage('is_active filter must be a boolean (true or false).')
        .toBoolean(),
    query('message_type')
        .optional()
        .trim()
        .toUpperCase()
        .isIn(ALLOWED_ANNOUNCEMENT_TYPES).withMessage(`message_type filter must be one of: ${ALLOWED_ANNOUNCEMENT_TYPES.join(', ')}`),
    query('active_now')
        .optional()
        .isBoolean().withMessage('active_now filter must be a boolean (true or false).')
        .toBoolean(),
];

module.exports = {
    announcementIdParamValidator,
    createAnnouncementValidator,
    updateAnnouncementValidator,
    listAnnouncementsValidator,
};
