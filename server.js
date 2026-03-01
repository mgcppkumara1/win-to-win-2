const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const app = express();
app.use(express.json());
app.use(cors());

// Serve static frontend files from the 'public' folder
app.use(express.static('public'));

// MongoDB Connection
mongoose.connect(process.env.MONGO_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true
}).then(() => console.log('Connected to MongoDB'))
    .catch(err => console.error('MongoDB connection error:', err));

// Database Schemas & Models
const entrySchema = new mongoose.Schema({
    number: String,
    name: String,
    phone: String,
    address: String,
    date: String
});
const Entry = mongoose.model('Entry', entrySchema);

const historySchema = new mongoose.Schema({
    winningNumber: String,
    winnerName: String,
    date: String
});
const History = mongoose.model('History', historySchema);


// ==========================================
// API ROUTES
// ==========================================

// 1. Admin Login
app.post('/api/admin/login', (req, res) => {
    const { user, pass } = req.body;
    // Check against Environment Variables
    if (user === process.env.ADMIN_USER && pass === process.env.ADMIN_PASS) {
        res.json({ success: true, token: "admin_token_active" });
    } else {
        res.status(401).json({ success: false, message: "Invalid credentials" });
    }
});

// 2. Get All Entries for a Date
app.get('/api/entries/:date', async (req, res) => {
    try {
        const { date } = req.params;
        let query = {};
        if (date !== 'all') {
            query.date = date;
        }
        const entries = await Entry.find(query).sort({ number: 1 });
        res.json(entries);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 3. Book a Number
app.post('/api/book', async (req, res) => {
    try {
        const { number, name, phone, address, date } = req.body;

        // Prevent double booking on backend
        const exists = await Entry.findOne({ number, date });
        if (exists) {
            return res.status(400).json({ success: false, message: "Number already taken!" });
        }

        const newEntry = new Entry({ number, name, phone, address, date });
        await newEntry.save();
        res.json({ success: true, entry: newEntry });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 4. Delete/Cancel an Entry
app.delete('/api/entries/:number/:date', async (req, res) => {
    try {
        const { number, date } = req.params;
        await Entry.findOneAndDelete({ number, date });
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 5. Get History (Last Winners)
app.get('/api/history', async (req, res) => {
    try {
        const history = await History.find().sort({ _id: -1 }).limit(10);
        res.json(history);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// 6. Save a new Winner
app.post('/api/winner', async (req, res) => {
    try {
        const newWinner = new History(req.body);
        await newWinner.save();
        res.json({ success: true, winner: newWinner });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// 7. Clear Board (New Session Reset)
app.delete('/api/clear-board/:date', async (req, res) => {
    try {
        const { date } = req.params;
        await Entry.deleteMany({ date }); // Clear entries for that specific old date usually, or just delete incoming
        res.json({ success: true });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

// Start Server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`🚀 Win to Win Server running on port ${PORT}`);
});
