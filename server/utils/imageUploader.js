// Cloudinary SDK import kar rahe hain (v2 version)
const cloudinary = require("cloudinary").v2;

// Ek reusable async function bana rahe hain image/video upload ke liye
exports.uploadImageToCloudinary = async (file, folder, height, quality) => {
  // Options object bana rahe hain jisme folder define hai
  // Matlab Cloudinary me file kis folder me store hogi
  const options = { folder };

  // Agar height pass ki gayi hai to image resize ho jayegi
  if (height) {
    options.height = height;
  }

  // Agar quality pass ki gayi hai to compression apply hoga
  // Lower quality = smaller size (fast load)
  if (quality) {
    options.quality = quality;
  }

  // resource_type "auto" ka matlab:
  // Cloudinary automatically detect karega file type (image/video/pdf)
  options.resource_type = "auto";

  // Actual upload yahan ho raha hai
  // file.tempFilePath = server pe temporarily stored file ka path
  // options = configuration (folder, size, quality, etc.)
  return await cloudinary.uploader.upload(file.tempFilePath, options);
};
