const User = require("../models/User");
const OTP = require("../models/OTP");
const Profile = require("../models/Profile");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const otpGenerator = require("otp-generator");
const mailSender = require("../utils/mailSender");

// SEND OTP CONTROLLER
exports.sendOTP = async (req, res) => {
  try {
    // 1. Fetch email from body
    const { email } = req.body;

    // 2. Check if user already exists
    const checkUserPresent = await User.findOne({ email });

    // Agar signup ke liye hai → existing user allowed nahi
    if (checkUserPresent) {
      return res.status(401).json({
        success: false,
        message: "User already registered",
      });
    }

    // 3. Generate OTP
    var otp = otpGenerator.generate(6, {
      upperCaseAlphabets: false,
      lowerCaseAlphabets: false,
      specialChars: false,
    });

    console.log("Generated OTP:", otp);

    // 4. Check unique OTP (optional but good)
    let result = await OTP.findOne({ otp });

    while (result) {
      otp = otpGenerator.generate(6, {
        upperCaseAlphabets: false,
        lowerCaseAlphabets: false,
        specialChars: false,
      });
      result = await OTP.findOne({ otp });
    }

    // 5. Save OTP in DB
    const otpPayload = { email, otp };
    const otpBody = await OTP.create(otpPayload);

    console.log("OTP Body:", otpBody);

    // 6. Return response
    return res.status(200).json({
      success: true,
      message: "OTP sent successfully",
      otp, // ⚠️ production me ye mat bhejna
    });
  } catch (error) {
    console.error("Error in sendOTP:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to send OTP",
    });
  }
};
// SIGNUP CONTROLLER
exports.signup = async (req, res) => {
  try {
    // 1. Request body se data nikaal rahe hain
    const {
      firstName,
      lastName,
      email,
      password,
      confirmPassword,
      accountType,
      otp,
    } = req.body;

    // 2. Validation → check karo sab fields aaye hain ya nahi
    if (
      !firstName ||
      !lastName ||
      !email ||
      !password ||
      !confirmPassword ||
      !otp
    ) {
      return res.status(403).json({
        success: false,
        message: "All fields are required",
      });
    }

    // 3. Password match check
    // Agar password aur confirmPassword same nahi hai → error
    if (password !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Passwords do not match",
      });
    }

    // 4. Check karo user already exist karta hai ya nahi
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "User already registered",
      });
    }

    // 5. Sabse latest OTP nikaal rahe hain database se
    const recentOTP = await OTP.find({ email })
      .sort({ createdAt: -1 }) // latest OTP pehle
      .limit(1); // sirf ek record chahiye

    // Agar OTP mila hi nahi
    if (recentOTP.length === 0) {
      return res.status(400).json({
        success: false,
        message: "OTP not found",
      });
    }

    // 6. OTP match check
    // User ne jo OTP diya wo DB ke OTP se match hona chahiye
    if (otp !== recentOTP[0].otp) {
      return res.status(400).json({
        success: false,
        message: "Invalid OTP",
      });
    }

    // 7. Password ko hash kar rahe hain (security ke liye)
    const hashedPassword = await bcrypt.hash(password, 10);
    // 10 = salt rounds (jitna zyada, utna secure but slow)

    // 8. Profile create kar rahe hain (default empty values ke saath)
    const profileDetails = await Profile.create({
      gender: null,
      dateOfBirth: null,
      about: null,
      contactNumber: null,
    });

    // 9. User create kar rahe hain
    const user = await User.create({
      firstName,
      lastName,
      email,
      password: hashedPassword, // hashed password store kar rahe hain
      accountType,
      additionalDetails: profileDetails._id, // profile ka reference
      image: `https://api.dicebear.com/5.x/initials/svg?seed=${firstName} ${lastName}`, // auto avatar
    });

    // 10. Final response client ko bhej rahe hain
    return res.status(200).json({
      success: true,
      message: "User registered successfully",
      user,
    });
  } catch (error) {
    // Agar koi error aata hai to yaha handle hoga
    console.error("Signup error:", error);

    return res.status(500).json({
      success: false,
      message: "User cannot be registered",
    });
  }
};
// LOGIN CONTROLLER
exports.login = async (req, res) => {
  try {
    // 1. Request body se email aur password nikaal rahe hain
    const { email, password } = req.body;

    // 2. Validation → agar email ya password missing hai
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and Password are required",
      });
    }

    // 3. DB me user search kar rahe hain email ke basis pe
    // populate ka matlab: additionalDetails (profile) bhi saath me laao
    const user = await User.findOne({ email }).populate("additionalDetails");

    // Agar user nahi mila → error
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not registered",
      });
    }

    // 4. Password compare kar rahe hain
    // user.password = hashed password (DB me stored)
    // password = jo user ne login ke time dala
    const isMatch = await bcrypt.compare(password, user.password);

    // Agar password match nahi hua
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Incorrect password",
      });
    }

    // 5. JWT token banane ke liye payload create kar rahe hain
    const payload = {
      email: user.email, // user ka email Db se aa arha hai
      id: user._id, // user ka unique ID Db se aa arha hai
      accountType: user.accountType, // user ka role (student/admin etc.)
    };

    // JWT token generate kar rahe hain
    const token = jwt.sign(payload, process.env.JWT_SECRET, {
      expiresIn: "2h", // token 2 ghante ke liye valid hoga
    });

    // user object me token add kar rahe hain
    user.token = token;

    // password ko hide kar rahe hain (client ko nahi bhejna)
    user.password = undefined;

    // 6. Cookie options set kar rahe hain
    const options = {
      expires: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2 hours expiry
      httpOnly: true, // cookie frontend JS se access nahi hogi (secure)
    };

    // 7. Final response bhej rahe hain
    return res
      .cookie("token", token, options) // browser me cookie set kar rahe hain
      .status(200)
      .json({
        success: true,
        message: "Login successful",
        token, // token bhi response me bhej rahe hain
        user, // user data bhej rahe hain
      });
  } catch (error) {
    // Agar koi error aata hai
    console.error("Login error:", error);

    return res.status(500).json({
      success: false,
      message: "Login failed",
    });
  }
};
// CHANGE PASSWORD CONTROLLER
exports.changePassword = async (req, res) => {
  try {
    // 1. Auth middleware ne token verify karke user info attach kiya hota hai
    // req.user.id = logged-in user ka ID
    const userId = req.user.id;

    // 2. Request body se old aur new passwords nikaal rahe hain
    const { oldPassword, newPassword, confirmPassword } = req.body;

    // 3. Validation → koi field empty to nahi?
    if (!oldPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    // 4. New password aur confirm password match kar rahe hain
    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "New passwords do not match",
      });
    }

    // 5. DB se user ko fetch kar rahe hain ID ke basis pe
    const user = await User.findById(userId);

    // 6. Old password verify kar rahe hain
    // oldPassword = user ne jo dala
    // user.password = DB me stored hashed password
    const isMatch = await bcrypt.compare(oldPassword, user.password);

    // Agar old password galat hai → reject
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Old password is incorrect",
      });
    }

    // 7. New password ko hash kar rahe hain (security ke liye)
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    // 8. DB me password update kar rahe hain
    await User.findByIdAndUpdate(
      userId,
      { password: hashedPassword }, // new hashed password set
      { new: true }, // updated document return kare (yaha use nahi ho raha)
    );

    // 9. User ko email bhej rahe hain (optional but recommended)
    try {
      await mailSender(
        user.email, // user ka email
        "Password Updated", // subject
        "<h3>Your password has been changed successfully</h3>", // HTML message
      );
    } catch (error) {
      // Agar email fail ho jaye to bhi main process continue karega
      console.log("Email error:", error);
    }

    // 10. Final success response client ko bhejna
    return res.status(200).json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    // Agar kisi bhi step me error aata hai
    console.error("Change password error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong",
    });
  }
};
