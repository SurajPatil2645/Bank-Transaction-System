const accountModel = require('../models/account.model');

exports.createAccount = async (req, res) => {
    try {
        const user = req.user;

        const account = await accountModel.create({
            user: user._id
        });

        res.status(201).json({ message: 'Account created successfully', account });
    } catch (error) {
        res.status(500).json({ message: 'Error creating account', error: error.message });
    }
}

exports.getAccounts = async (req, res) => {
    try {
        const user = req.user;

        // Fetch all accounts for the authenticated user
        const accounts = await accountModel.find({ user: user._id });

        res.status(200).json({ accounts });
    } catch (error) {
        res.status(500).json({ message: 'Error fetching accounts', error: error.message });
    }
}

exports.getAccountBalanceById = async (req, res) => {
    try {
        const user = req.user;
        const accountId = req.params.accountId;

        // Fetch the specific account for the authenticated user
        const account = await accountModel.findOne({ _id: accountId, user: user._id });

        if (!account) {
            return res.status(404).json({ message: 'Account not found' });
        }

        const balance = await account.getBalance();
        res.status(200).json({ account, balance });
    } catch (error) {
        res.status(500).json({ message: 'Error fetching account', error: error.message });
    }
}