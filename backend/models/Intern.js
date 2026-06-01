import mongoose from 'mongoose';

const internSchema = new mongoose.Schema({
  user: { 
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  cin: { type: String, required: true, unique: true },

  birthDate: Date,
  address: String,
  universityType: String,
  universityName: String,
  branch: String,
  
  supervisor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  internship: { type: mongoose.Schema.Types.ObjectId, ref: 'Internship' }
});

export default mongoose.model('Intern', internSchema);