const { Router } = require('express');
const { systemUserMiddleware, authMiddleware } = require('../middlewares/auth.middleware'); 
const { createTransaction, createInitialFundsTransaction } = require('../controllers/transaction.controller');
const transactionRoutes = Router();

/**
 * - POST /api/transactions/
 * - Create a new transaction (requires authentication)
 */
transactionRoutes.post('/', authMiddleware, createTransaction);

/**
 * - POST /api/transactions/system/initial-funds
 * - create initial funds transaction from system account to a user account
 */
transactionRoutes.post(
  '/system/initial-funds', 
  systemUserMiddleware, 
  createInitialFundsTransaction
);

module.exports = transactionRoutes;