import express from 'express';
import { authenticate, authorize } from '../middleware/auth.js';
import User from '../models/User.js';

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

router.post('/',
  authenticate,
  authorize(['admin', 'supervisor']), // Authorise admin and supervisor
  async (req, res) => {
    try {
      //set intern role if the user is a supervisor
      if (req.user.role === 'supervisor') {
        req.body.role = 'intern';
      }

      //validate the data
      const { name, email, password, role } = req.body;
      if (!name || !email || !password || !role) {
        return res.status(400).json({ error: 'Tous les champs sont requis' });
      }

      
      //block admin account creation
      if (role === 'admin') {
        return res.status(403).json({ error: 'Création de compte admin non autorisée' });
      }

      
      //verify if the email is already used
      const existingUser = await User.findOne({ email });
      if (existingUser) {
        return res.status(400).json({ error: 'Email déjà utilisé' });
      }

      
      //create the user
      const newUser = new User({ name, email, password, role });
      await newUser.save();

      //return the response without the password
      const userResponse = newUser.toObject();
      delete userResponse.password;
      res.status(201).json(userResponse);

    } catch (error) {
      console.error('Erreur de création:', error);
      res.status(500).json({ 
        error: 'Erreur de création de compte',
        ...(process.env.NODE_ENV === 'development' && { details: error.message })
      });
    }
  }
);

export default router;
