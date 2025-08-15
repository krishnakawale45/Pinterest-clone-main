const mongoose = require('mongoose');
const commentSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  text: {
    type: String,
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});
const postSchema = new mongoose.Schema({
  postText:{
    type:String,
    required:true,
  },
  users:{
    type:mongoose.Schema.Types.ObjectId,
    ref:'User'
  },
  image: {
    type: String
  },
  likes: {
    type: Array,
    default: []
  },
  comments: [commentSchema]
}, { timestamps: true }); // adds createdAt and updatedAt automatically

const Post = mongoose.model('Post', postSchema);

module.exports = Post;
