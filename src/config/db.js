const mongoose = require('mongoose');

function connectDB() {
    const uri = process.env.MONGODB_URI;
    
    mongoose.connect(uri)
        .then(() => console.log('Connected to MongoDB successfully!'))
        .catch((err) => console.error('Error connecting to MongoDB:', err));
}

module.exports = connectDB;