import express from 'express';
import Availability from '../models/Availability.js';
import { authenticate, authorize } from '../middleware/auth.js';

const router = express.Router();

// Get or create availability for supervisor
router.get('/', authenticate, authorize(['supervisor']), async (req, res) => {
  try {
    let availability = await Availability.findOne({ supervisorId: req.user.id });
    
    if (!availability) {
      // Create default availability if none exists
      availability = new Availability({
        supervisorId: req.user.id
      });
      await availability.save();
    }
    
    res.json({
      dispo: availability.availability,
      summaryText: availability.summaryText
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

router.get('/by-supervisor/:supervisorId', authenticate, async (req, res) => {
    try {
      const availability = await Availability.findOne({ 
        supervisorId: req.params.supervisorId 
      });
      
      if (!availability) {
        return res.json({
          summaryText: 'Disponibilité non définie'
        });
      }
      
      res.json({
        summaryText: availability.summaryText
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

// Update availability
router.post('/', authenticate, authorize(['supervisor']), async (req, res) => {
  try {
    const { dispo, summaryText } = req.body;
    
    if (!dispo) {
      return res.status(400).json({ error: 'Availability data is required' });
    }
    
    const availability = await Availability.findOneAndUpdate(
      { supervisorId: req.user.id },
      { 
        availability: dispo,
        summaryText: summaryText || 'Du Lundi au Vendredi, de 09:00 à 14:00'
      },
      { new: true, upsert: true }
    );
    
    res.json({
      message: 'Availability updated successfully',
      availability
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

export default router;