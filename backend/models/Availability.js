import mongoose from 'mongoose';

const availabilitySchema = new mongoose.Schema({
  supervisorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  availability: {
    type: String, // Will store the JSON string of availability
    required: true,
    default: JSON.stringify({
      jours: ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi'],
      horaires: { début: '09:00', fin: '14:00' }
    })
  },
  summaryText: {
    type: String,
    default: 'Du Lundi au Vendredi, de 09:00 à 14:00'
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// Update the timestamp on every save
availabilitySchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

const Availability = mongoose.model('Availability', availabilitySchema);

export default Availability;