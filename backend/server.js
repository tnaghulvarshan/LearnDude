const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const dns = require('dns');

dotenv.config();

// Ensure reliable DNS resolution for MongoDB Atlas SRV records on Windows
try {
  dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
} catch (e) {}

const authRoutes = require('./routes/authRoutes');
const docRoutes = require('./routes/docRoutes');
const ragRoutes = require('./routes/ragRoutes');

const app = express();

// Middleware
app.use(express.json());
app.use(cors());

// Routes
console.log("Loading LearnDude RAG & Auth Routes...");
app.use('/api/auth', authRoutes);
app.use('/api/docs', docRoutes);
app.use('/api/rag', ragRoutes);

// Database Connection
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('✅ MongoDB connected successfully'))
  .catch(err => console.error('❌ MongoDB connection error:', err));

// Start Server
const PORT = process.env.PORT || 5000;
app.listen(PORT, () =>
  console.log(`🚀 LearnDude RAG Server running on port ${PORT}`)
);