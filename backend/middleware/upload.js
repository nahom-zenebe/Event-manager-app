const multer = require('multer');
const path = require('path');
const fs = require('fs');

const UPLOAD_DIR = process.env.UPLOAD_DIR || './uploads';
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const unique = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${unique}${path.extname(file.originalname)}`);
  },
});

const fileFilter = (req, file, cb) => {
  const ext = path.extname(file.originalname).toLowerCase();
  const allowedExt = /^\.(jpg|jpeg|png|pdf)$/i.test(ext);
  const allowedMime = /image\/(jpeg|jpg|png)/.test(file.mimetype) ||
    file.mimetype === 'application/pdf';
  if (allowedExt && allowedMime) cb(null, true);
  else cb(new Error('Only JPG, PNG and PDF documents are allowed'), false);
};

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: parseInt(process.env.MAX_FILE_SIZE || '5242880', 10) },
});

module.exports = { upload, UPLOAD_DIR };
