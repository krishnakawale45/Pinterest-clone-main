const mongoose = require("mongoose"); // required for ObjectId check

const express = require('express');
const router = express.Router();
const passport = require("passport");
const userModel = require("./users");
const upload=require("./multer")
const localStrategy = require("passport-local");
const postModel=require("./posts");
const uploadProfile = require('./mutlerProfile');
passport.use(new localStrategy(userModel.authenticate()));

// HOME
router.get('/', (req, res) => {
  res.render('index'); // index.ejs (or HTML)
});
router.get('/login', (req, res ,next) => {
  res.render('login', { error: req.flash('error')});

});

// Route: GET /feed
router.get('/feed', async (req, res) => {
  try {
    const username = req.session?.passport?.user;
    const user = username ? await userModel.findOne({ username }) : null;

    const posts = await postModel.find()
  .populate("users")               // ✅ already correct
  .populate("comments.user")       // ✅ add this line
  .sort({ createdAt: -1 });


    console.log("Posts loaded:", posts); // Debug

    res.render('feed', {
      user,
      posts,
      nav: true
    });
  } catch (err) {
    console.error('Error loading feed:', err.message);
    res.status(500).send('Internal Server Error');
  }
});
router.post('/like/:postId', isLoggedIn, async (req, res) => {
  try {
    const post = await postModel.findById(req.params.postId);
    const userId = req.session.passport.user;

    // Toggle like: If user already liked, remove; else, add
    if (post.likes.includes(userId)) {
      post.likes = post.likes.filter(id => id != userId);
    } else {
      post.likes.push(userId);
    }

    await post.save();
    res.redirect('/feed');
  } catch (err) {
    console.error("Error handling like:", err);
    res.status(500).send("Failed to like the post");
  }
});

router.post('/comment/delete/:postId/:commentId', isLoggedIn, async (req, res) => {
  try {
    const { postId, commentId } = req.params;

    console.log("🟡 Delete request received:", { postId, commentId });

    // Ensure commentId is a valid ObjectId
    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).send("Invalid comment ID");
    }

    const post = await postModel.findById(postId);
    if (!post) {
      console.log("❌ Post not found");
      return res.status(404).send("Post not found");
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      console.log("❌ Comment not found");
      return res.status(404).send("Comment not found");
    }

    const username = req.session?.passport?.user;
    const currentUser = await userModel.findOne({ username });
    if (!currentUser) {
      console.log("❌ Logged-in user not found");
      return res.status(403).send("User not found");
    }

    const commentOwnerId = comment.user?.toString();
    const currentUserId = currentUser._id.toString();

    console.log("🔍 Comment.user:", commentOwnerId);
    console.log("🔍 CurrentUser._id:", currentUserId);

    if (commentOwnerId === currentUserId) {
      comment.deleteOne();  // ✅ Correct for subdocs in Mongoose 6+
      await post.save();
      console.log("✅ Comment deleted");
      return res.redirect('back');
    } else {
      console.log("⛔ Unauthorized delete attempt");
      return res.status(403).send("Not authorized to delete this comment");
    }
  } catch (err) {
    console.error("❌ DELETE COMMENT ERROR:", err);
    return res.status(500).send("Internal Server Error");
  }
});




router.post('/delete/:id', isLoggedIn, async (req, res) => {
  try {
    const postId = req.params.id;

    // Remove post from user's post array
    await userModel.updateOne(
      { username: req.session.passport.user },
      { $pull: { posts: postId } }
    );

    // Delete post from Post collection
    await postModel.findByIdAndDelete(postId);

    res.redirect('/profile');
  } catch (err) {
    console.error("❌ Error deleting post:", err);
    res.status(500).send("Error deleting post");
  }
});
// Update username and fullname
router.post('/update-profile', isLoggedIn, async (req, res) => {
  try {
    const username = req.session.passport.user;
    const user = await userModel.findOne({ username });

    // Only update allowed fields
    if (req.body.fullname) user.fullname = req.body.fullname;
    if (req.body.username && req.body.username !== user.username) {
      // Check if new username is taken
      const existing = await userModel.findOne({ username: req.body.username });
      if (existing) return res.send("❌ Username already taken.");

      user.username = req.body.username;
      req.session.passport.user = req.body.username; // Update session
    }

    await user.save();
    res.redirect('/profile');
  } catch (err) {
    console.error("❌ Update profile error:", err);
    res.status(500).send("Failed to update profile.");
  }
});


router.post('/comment/:postId', isLoggedIn, async (req, res) => {
  try {
    const post = await postModel.findById(req.params.postId);
    const user = await userModel.findOne({ username: req.session.passport.user });

    const comment = {
      user: user._id,
      text: req.body.text
    };

    post.comments.push(comment);
    await post.save();

    // Redirect to appropriate page
    if (req.body.from === 'profile') {
      res.redirect('/profile');
    } else {
      res.redirect('/feed');
    }

  } catch (err) {
    console.error("Error adding comment:", err);
    res.status(500).send("Internal Server Error");
  }
});

router.post('/upload', isLoggedIn, upload.single('file'), async (req, res, next) => {
  if (!req.file) {
    return res.status(404).send('No files were uploaded');
  }

  const user = await userModel.findOne({ username: req.session.passport.user });

  const post = await postModel.create({
    image: req.file.filename,
    postText: req.body.imagecaption,
    users: user._id
  });

  user.posts.push(post._id);
  await user.save();

  res.redirect("/profile");  // 👈 Redirect to profile after successful upload
});

router.post('/upload-dp', isLoggedIn, uploadProfile.single('dp'), async (req, res, next) => {
  console.log('file received:', req.file);  // is req.file undefined or not?
  if (!req.file) {
    return res.status(404).send('No files were uploaded');
  }
  try {
    const user = await userModel.findOne({ username: req.session.passport.user });
    user.dp = req.file.filename;
    await user.save();
    console.log('Profile picture updated:', user.dp);
    res.redirect('/profile');
  } catch (err) {
    console.error('Error updating profile picture:', err);
    res.status(500).send('Error uploading profile picture');
  }
});


// PROFILE (protected)
router.get('/profile', isLoggedIn, async function(req, res, next) {
  const user = await userModel.findOne({ username: req.session.passport.user })
    .populate({
      path: 'posts',
      populate: {
        path: 'comments.user', // deep populate commenter info
        model: 'User'
      }
    });

  res.render('profile', { user });
});


// REGISTER
router.post('/register', async (req, res) => {
  try {
    const { username, email, fullname, password } = req.body;

    // Email duplication check
    const existingEmail = await userModel.findOne({ email });
    if (existingEmail) {
      return res.send("❌ Email already registered.");
    }

    const user = new userModel({ username, email, fullname });
    await userModel.register(user, password);

    passport.authenticate("local")(req, res, () => {
      res.redirect("/profile");
    });
  } catch (err) {
    console.log("❌ Registration Error:", err.message);
    res.send("Registration failed: " + err.message);
  }
});

// LOGIN
router.post('/login', passport.authenticate("local", {
    successRedirect: "/profile",
    failureRedirect: "/login",
    failureFlash:true
  }),function(req, res){

  });



// LOGOUT
router.get('/logout', (req, res, next) => {
  req.logout(err => {
    if (err) return next(err);
    res.redirect('/login');
  });
});

// Middleware to protect routes
function isLoggedIn(req, res, next) {
  if (req.isAuthenticated()) return next();
  res.redirect('/login');
}

module.exports = router;
