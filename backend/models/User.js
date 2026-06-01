import mongoose from 'mongoose';
import bcrypt from 'bcrypt';

const userSchema = new mongoose.Schema({
  name: { 
    type: String,
    default: 'N/A'  // Default value for existing users
  },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { 
    type: String, 
    required: true,
    enum: ['intern', 'supervisor', 'admin'],
    default: 'intern'
  },
  // supervisor field
  supervisor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    set: (value) => new mongoose.Types.ObjectId(value)
  },
  intern: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Intern'
  },
  resetToken: String,
  resetTokenExpiry: Date
});

// middleware to hash passwords
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(10);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

export default mongoose.model('User', userSchema);
