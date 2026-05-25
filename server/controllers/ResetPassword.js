const User = require("../models/User");
const mailSender = require("../utils/mailSender");
const bcrypt = require("bcrypt");
const crypto = require("crypto");

//  STEP 1: RESET LINK GENERATE
exports.resetPasswordToken = async (req, res) => {
  try {
    // 1. Frontend se email lena (user jo forgot password me dalta hai)
    const { email } = req.body;

    // 2. Check kar rahe hai user exist karta hai ya nahi
    const user = await User.findOne({ email });

    // agar user nahi mila to error return
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // 3. Random unique token generate karna (reset ke liye key)
    const token = crypto.randomUUID();

    // 4. DB me user ko update kar rahe hai
    // token + expiry time store kar rahe hai
    await User.findOneAndUpdate(
      { email },
      {
        token: token, // reset password ke liye unique token
        resetPasswordExpires: Date.now() + 5 * 60 * 1000, // 5 min expiry
      },
      { new: true },
    );

    // 5. Reset password link banana (frontend route)
    const url = `http://localhost:3000/update-password/${token}`;

    // 6. Email bhejna user ko reset link ke saath
    await mailSender(
      email,
      "Password Reset Link",
      `Click here to reset password: ${url}`,
    );

    // 7. Success response send karna
    return res.status(200).json({
      success: true,
      message: "Reset link sent to email",
    });
  } catch (error) {
    // agar koi error aaya to handle karo
    return res.status(500).json({
      success: false,
      message: "Error sending reset link",
    });
  }
};

// STEP 2: PASSWORD RESET
exports.resetPassword = async (req, res) => {
  try {
    // 1. Frontend se data lena
    const { password, confirmPassword, token } = req.body;

    // 2. Check password match ho raha hai ya nahi
    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match",
      });
    }

    // 3. Token se user find karna (verify reset request)
    const user = await User.findOne({ token });

    // agar token invalid hai
    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid token",
      });
    }

    // 4. Check karna token expire to nahi hua
    if (user.resetPasswordExpires < Date.now()) {
      return res.status(400).json({
        success: false,
        message: "Token expired",
      });
    }

    // 5. New password ko secure (hash) banana
    const hashedPassword = await bcrypt.hash(password, 10);

    // 6. DB me password update karna + token delete karna
    await User.findOneAndUpdate(
      { token },
      {
        password: hashedPassword, // new secure password
        token: undefined, // token remove (one-time use)
        resetPasswordExpires: undefined, // expiry remove
      },
      { new: true },
    );

    // 7. Success response
    return res.status(200).json({
      success: true,
      message: "Password reset successful",
    });
  } catch (error) {
    // error handling
    return res.status(500).json({
      success: false,
      message: "Error resetting password",
    });
  }
};
