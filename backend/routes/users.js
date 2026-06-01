import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import User from '../models/User.js';
import Intern from '../models/Intern.js';
import { sendWelcomeEmail } from '../utils/emailService.js';

const router = express.Router();

router.get('/supervisors', 
  authenticate,
  authorize(['admin', 'supervisor']),
  async (req, res) => {
    try {
      const supervisors = await User.find({
        $or: [{ role: 'supervisor' }, { role: 'admin' }]
      }).select('name email role _id');

      res.json(supervisors);
    } catch (error) {
      res.status(500).json({
        error: 'Erreur de récupération',
        ...(process.env.NODE_ENV === 'development' && { details: error.message })
      });
    }
  }
);

router.get('/interns', 
  authenticate,
  authorize(['supervisor']),
  async (req, res) => {
    try {
      const interns = await Intern.find()
        .select('_id name email cin')
        .lean();
      
      res.json(interns);
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  }
);

router.get('/admins',
   authenticate,
   authorize(['intern']),
    async (req, res) => {
  try {
    const admins = await User.find({ role: 'admin' }).select('_id name email');
    res.json(admins);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch admins' });
  }
});

router.post('/', 
  authenticate,
  authorize(['admin', 'supervisor']),
  async (req, res) => {
    try {
      // Force intern role for supervisor-created accounts
      if (req.user.role === 'supervisor') {
        req.body.role = 'intern';
      }

      // Validate required fields
      const { name, email, cin, password, role } = req.body;
      if (!name || !email || !password || !role) {
        return res.status(400).json({ error: 'Name, email, password, and role are required' });
      }

      // Additional validation for interns
      if (role === 'intern' && !cin) {
        return res.status(400).json({ error: 'CIN is required for interns' });
      }

      // Check for existing credentials
      const [existingUser, existingCin] = await Promise.all([
        User.findOne({ email }),
        cin ? Intern.findOne({ cin }) : null
      ]);

      if (existingUser || existingCin) {
        const errors = [];
        if (existingUser) errors.push('Email already exists');
        if (existingCin) errors.push('CIN already exists');
        return res.status(400).json({ error: errors.join(' and ') });
      }

      // Prevent admin creation
      if (role === 'admin') {
        return res.status(403).json({ error: 'Admin account creation not allowed' });
      }

      // Create user
      const newUser = new User({
        name,
        email,
        password,
        role
      });

      await newUser.save();

      // Create intern profile if needed
      if (role === 'intern') {
        const newIntern = await Intern.create({
          user: newUser._id,
          name,
          email,
          cin
        });

        // Update user with intern reference
        newUser.intern = newIntern._id;
        await newUser.save();
      }

      // Send welcome email (don't await to not block response)
      sendWelcomeEmail(email, name, role === 'supervisor' ? 'supervisor' : 'intern');

      // Return response without password
      const userResponse = newUser.toObject();
      delete userResponse.password;
      res.status(201).json(userResponse);

    } catch (error) {
      console.error('Creation error:', error);
      
      const status = error.name === 'ValidationError' ? 400 : 500;
      res.status(status).json({
        error: error.message,
        ...(process.env.NODE_ENV === 'development' && { details: error.stack })
      });
    }
  }
);

export default router;