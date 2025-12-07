const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const authRoutes = require('./routes/authRoutes');
const docRoutes = require('./routes/docRoutes');

// const userRequest = require('./routes/userRequestroutes'); // Uncomment when you create this file

dotenv.config();
const app = express();

// Middleware
app.use(express.json());
app.use(cors());

// Routes
console.log("Loading Auth Routes...");
app.use('/api/auth', authRoutes);
app.use('/api/docs', docRoutes);

// Database Connection
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB connected'))
  .catch(err => console.log(err));

// Start Server
const PORT = process.env.PORT  ;
app.listen(PORT, () =>
  console.log(`Server running on port ${PORT}`)
);