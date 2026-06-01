import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  sender: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null // if null, it's a group message for all participants in that internship
  },
  
  text: { 
    type: String, 
    required: true,
    trim: true,
    maxlength: 2000
  },
  internship: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Internship', 
    required: true 
  },
  createdAt: { 
    type: Date, 
    default: Date.now,
    index: true
  }
}, {
  timestamps: false, // We're using createdAt manually
  toJSON: {
    virtuals: false,
    transform: (doc, ret) => {
      delete ret.__v;
      return ret;
    }
  }
});

const Message = mongoose.model('Message', messageSchema);

export default Message;