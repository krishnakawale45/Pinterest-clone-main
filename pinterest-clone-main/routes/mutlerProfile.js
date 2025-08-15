const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const profileStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, './public/images/profilepics'); // destination for DPs
  },
  filename: function (req, file, cb) {
    const uniqueName = uuidv4() + path.extname(file.originalname);
    cb(null, uniqueName);
  }
});

const uploadProfile = multer({ storage: profileStorage });

module.exports = uploadProfile;
