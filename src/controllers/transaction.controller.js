const transactionModel = require('../models/transaction.model');
const ledgerModel = require('../models/ledger.model');
const { sendTransactionEmail, sendTransactionFailureEmail } = require('../services/email.service');
const userModel = require('../models/user.model');
const accountModel = require('../models/account.model');
/**
 * - Create a new transaction
 * The 10-step transfer flow:
 * 1. validate request
 * 2. validate idempotency key
 * 3. check account status
 * 4. derive sender balance from ledger
 * 5. create transaction (Pending)
 * 6. create debit ledger entry
 * 7. create credit ledger entry
 * 8. Mark transaction as Completed
 * 9. Commit mongoDb session
 * 10. Send email notification 
 */

async function createTransaction(req, res) {
    const { fromAccount, toAccount, amount, idempotencyKey } = req.body;
    // 1. Validate request body
    if (!fromAccount || !toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({ message: 'Missing required fields' });
    }
    
    const fromUserAccount = await accountModel.findOne({ _id: fromAccount });
    const toUserAccount = await accountModel.findOne({ _id: toAccount });

    if (!fromUserAccount || !toUserAccount) {
        return res.status(404).json({ message: 'One or both accounts not found' });
    }

    // 3. Check account status
    if (fromUserAccount.status !== 'active' || toUserAccount.status !== 'active') {
        return res.status(400).json({ message: 'One or both accounts are not active' });
    }

    const session = await transactionModel.startSession();

    try {
        session.startTransaction();

        // 2. Check for duplicate transaction using idempotency key
        const existingTransaction = await transactionModel.findOne({ idempotencyKey }).session(session);
        
        if (existingTransaction) {
            if (existingTransaction.status === 'completed') {
                await session.abortTransaction();
                return res.status(200).json({ message: 'Transaction already completed', transaction: existingTransaction });
            }
            if (existingTransaction.status === 'pending') {
                await session.abortTransaction();
                return res.status(200).json({ message: 'Transaction is already pending', transaction: existingTransaction });
            }
            await session.abortTransaction();
            return res.status(409).json({ message: 'Duplicate transaction' });
        }

        // 4. Derive sender balance from ledger
        const senderBalance = await fromUserAccount.getBalance();
        if (senderBalance < amount) {
            await session.abortTransaction();
            return res.status(400).json({ message: `Insufficient balance. Current balance is ${senderBalance}. Requested amount is ${amount}` });
        }

        // 5. Create transaction entries
        const transaction = new transactionModel({
            fromAccount: fromAccount, 
            toAccount: toAccount,     
            amount,
            idempotencyKey,
            status: 'pending'
        });
        await transaction.save({ session });

        // 6. Create Debit Ledger entry (Sender Account)
        await ledgerModel.create([{
            account: fromAccount,
            amount,
            type: 'debit',
            transaction: transaction._id
        }], { session });

        // 7. Create Credit Ledger entry (Recipient Account)
        await ledgerModel.create([{
            account: toAccount,
            amount,
            type: 'credit',
            transaction: transaction._id
        }], { session });

        // 8. Mark transaction as Completed
        transaction.status = 'completed';
        await transaction.save({ session });

        // 9. Commit transaction
        await session.commitTransaction();
        session.endSession(); // End session cleanly on success
        
        // 10. Send email notification safely *after* DB changes are committed
        try {
            // Fetch user profile to get email and name
            const toUser = await userModel.findOne({ _id: toUserAccount.user });
            if (toUser) {
                await sendTransactionEmail(toUser.email, toUser.name, amount, toAccount);
            }
        } catch (emailErr) {
            console.error("Email failed to send, but transaction was successful:", emailErr);
        }

        return res.status(201).json({ message: 'Transaction completed successfully', transaction });

    } catch (error) {
        console.error("Actual transaction processing error:", error);

        if (session.inTransaction()) {
            await session.abortTransaction();
        }
        session.endSession();

        // 11. Send failure email SAFELY without crashing the response catch block
        try {
            const toUser = await userModel.findOne({ _id: toUserAccount.user });
            if (toUser && toUser.email) {
                await sendTransactionFailureEmail(toUser.email, toUser.name, amount, toAccount);
            }
        } catch (emailErr) {
            console.error("Failed to send transaction failure email:", emailErr);
        }

        return res.status(500).json({ message: 'Error processing transaction', error: error.message });
    }
}

async function createInitialFundsTransaction(req, res) {
    
    const { toAccount, amount, idempotencyKey } = req.body;
    if (!toAccount || !amount || !idempotencyKey) {
        return res.status(400).json({ message: 'Missing required fields' });
    }

    const session = await transactionModel.startSession();

    try {
        // 1. Look up the Recipient ACCOUNT first
        const recipientAccount = await accountModel.findOne({ _id: toAccount });
        if (!recipientAccount) {
            return res.status(404).json({ message: 'Recipient account not found' });
        }

        // 2. Look up the Recipient USER (needed for the email notification)
        const toUser = await userModel.findOne({ _id: recipientAccount.user });
        if (!toUser) {
            return res.status(404).json({ message: 'Recipient user profile not found' });
        }

        // 3. Look up the System Funding ACCOUNT and USER
        const systemUser = await userModel.findOne({ systemUser: true });
        if (!systemUser) {
            return res.status(404).json({ message: 'System funding user not found' });
        }
        
        const fromAccountDetails = await accountModel.findOne({ user: systemUser._id });
        if (!fromAccountDetails) {
            return res.status(404).json({ message: 'System funding account not found' });
        }

        // Start ACID Transaction
        session.startTransaction();

        // 4. Create and SAVE the transaction
        const transaction = new transactionModel({
            fromAccount: fromAccountDetails._id, // System Account ID
            toAccount: recipientAccount._id,     // Recipient Account ID
            amount: amount,
            idempotencyKey,
            status: 'pending'
        });
        await transaction.save({ session });

        // 5. Create Debit Ledger entry (System Account)
        const debitLedgerEntry = new ledgerModel({
            account: fromAccountDetails._id,
            amount: amount,
            type: 'debit',
            transaction: transaction._id
        });
        await debitLedgerEntry.save({ session });

        // 6. Create Credit Ledger entry (Recipient Account)
        const creditLedgerEntry = new ledgerModel({
            account: recipientAccount._id,
            amount: amount,
            type: 'credit',
            transaction: transaction._id
        });
        await creditLedgerEntry.save({ session });

        // 7. Update transaction status
        transaction.status = 'completed';
        await transaction.save({ session });

        // Commit DB changes
        await session.commitTransaction();
        session.endSession();
        
        // 8. Send notification email safely using the fetched user data
        try {
            await sendTransactionEmail(toUser.email, toUser.name, amount, recipientAccount._id);
        } catch (emailErr) {
            console.error("Email failed to send, but transaction was successful:", emailErr);
        }

        return res.status(201).json({ 
            message: 'Initial funds transaction completed successfully', 
            transaction: transaction 
        });

    } catch (error) {
        if (session.inTransaction()) {
            await session.abortTransaction();
        }
        session.endSession();

        console.error("Transaction failed:", error);
        return res.status(500).json({ 
            message: 'Transaction aborted', 
            error: error.message 
        });
    }
}

module.exports = { createTransaction, createInitialFundsTransaction };