import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import Internship from '../models/Internship.js';

const router = express.Router();

// Get all internships
router.get('/internships', 
  authenticate,
  authorize(['admin']),
  async (req, res) => {
    try {
      const internships = await Internship.find()
        .populate({
          path: 'supervisor',
          select: 'name email',
          model: 'User'
        })
        .populate({
          path: 'interns',
          select: 'name email universityName branch',
          model: 'Intern'
        })
        .lean();

      res.json(internships);
    } catch (error) {
      console.error('Admin internships fetch error:', error);
      res.status(500).json({ 
        error: 'Server error',
        details: process.env.NODE_ENV !== 'production' ? error.message : null
      });
    }
  }
);

export default router;