const mongoose = require('mongoose');

const ledgerSchema = new mongoose.Schema({
    account: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Account',
        required: [true, 'Account is required'],
        index: true,
        immutable: true
    },
    amount: {
        type: Number,
        required: [true, 'Amount is required'],
        min: [0, 'Amount must be a positive number'],
        immutable: true
    },
    transaction: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Transaction',
        required: [true, 'Transaction is required'],
        immutable: true,
        index: true
    },
    type: {
        type: String,
        enum: ['debit', 'credit'],
        required: [true, 'Type is required'],
        immutable: true
    }
}, { timestamps: true });

function prevetLedgerModification() {
    throw new Error('Ledger entries cannot be modified after creation');
}

ledgerSchema.pre('findOneAndUpdate', prevetLedgerModification);
ledgerSchema.pre('updateOne', prevetLedgerModification);
ledgerSchema.pre('updateMany', prevetLedgerModification);
ledgerSchema.pre('update', prevetLedgerModification);
ledgerSchema.pre('deleteOne', prevetLedgerModification);
ledgerSchema.pre('deleteMany', prevetLedgerModification);
ledgerSchema.pre('remove', prevetLedgerModification);
ledgerSchema.pre('findOneAndDelete', prevetLedgerModification);
ledgerSchema.pre('findOneAndReplace', prevetLedgerModification);

const Ledger = mongoose.model('Ledger', ledgerSchema);

module.exports = Ledger;