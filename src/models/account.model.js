const mongoose = require('mongoose');

const accountSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: [true, "User reference is required"],
        index: true
    },
    status: {
        type: String,
        enum: {
            values: ['active', 'frozen', 'closed'],
            message: 'Status must be either active, frozen, or closed'
        },
        default: 'active'
    },
    currency: {
        type: String,
        required: [true, "Currency is required"],
        default: 'INR'
    },
}, {
    timestamps: true
});

accountSchema.index({ user: 1, status: 1 });

accountSchema.methods.getBalance = async function() {
    const Ledger = require('./ledger.model');
    const debitSum = await Ledger.aggregate([
        { $match: { account: this._id, type: 'debit' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    const creditSum = await Ledger.aggregate([
        { $match: { account: this._id, type: 'credit' } },
        { $group: { _id: null, total: { $sum: '$amount' } } }
    ]);
    const totalDebit = debitSum[0]?.total || 0;
    const totalCredit = creditSum[0]?.total || 0;
    if(totalCredit - totalDebit === 0) {
        return 0;
    }
    return totalCredit - totalDebit;
};

const accountModel = mongoose.model('Account', accountSchema);

module.exports = accountModel;