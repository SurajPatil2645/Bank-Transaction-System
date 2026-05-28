const express = require('express');
const { authMiddleware } = require('../middlewares/auth.middleware');
const router = express.Router();
const accountController = require('../controllers/account.controller');


/**
 * - POST /api/accounts/
 * - Create a new bank account for the authenticated user
 * - Protected route, requires authentication
 */

router.post('/', authMiddleware, accountController.createAccount);

/**
 * - GET /api/accounts/
 * - Get all bank accounts for the authenticated user
 * - Protected route, requires authentication
 */

router.get('/', authMiddleware, accountController.getAccounts);

/**
 * - Get /api/accounts/balance/:accountId
 * - Get balance for a specific account of the authenticated user
 * - Protected route, requires authentication
 */
router.get('/balance/:accountId', authMiddleware, accountController.getAccountBalanceById);

module.exports = router;