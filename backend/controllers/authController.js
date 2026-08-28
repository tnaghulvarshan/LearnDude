const User = require('../models/user');
const bcrypt = require('bcryptjs'); // Use bcryptjs
const jwt = require('jsonwebtoken');

exports.signup = async (req, res) => {
  try {
    const { name, email, mobileNo, password } = req.body;

    // Check if user exists
    const existingUser = await User.findOne({ 
      $or: [{ email: email }, { mobileNo: mobileNo }] 
    });

    if (existingUser) {
        return res.status(400).json({ message: 'User already exists' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = new User({ 
        name, 
        email, 
        mobileNo, 
        password: hashedPassword 
    });
    
    await user.save();

    // --- NEW: Generate Token for Auto-Login ---
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' });

    res.status(201).json({ 
        message: 'Signup successful',
        token,        // <--- Send Token
        user: {       // <--- Send User Data
            id: user._id,
            name: user.name,
            email: user.email,
            mobileNo: user.mobileNo
        }
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;
    
    // 1. Log the exact input received
    console.log("----------------DEBUG----------------");
    console.log("Searching for:", email);
    console.log("Type:", typeof email);

    // 2. Search
    const user = await User.findOne({
      $or: [
        { email: email },      
        { mobileNo: email }    
      ]
    });

    // 3. Log the result
    if (user) {
        console.log("MATCH FOUND:", user.name);
    } else {
        console.log("NO MATCH FOUND in Database.");
        // OPTIONAL: Print all users to see what is actually in there (for debugging only)
        const allUsers = await User.find({}, 'email mobileNo'); 
        console.log("Existing Users in DB:", allUsers);
    }
    console.log("-------------------------------------");

    if (!user) return res.status(400).json({ message: 'User not found' });

    // ... (rest of password check code) ...
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid password' });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: '1d' });

    res.status(200).json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        mobileNo: user.mobileNo
      }
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

exports.getMe = async (req, res) => {
  try {
    const userId = req.user.id || req.user._id;
    const user = await User.findById(userId).select('-password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(200).json({
      id: user._id,
      name: user.name,
      email: user.email,
      mobileNo: user.mobileNo
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};