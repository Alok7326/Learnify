const mongoose = require("mongoose");
const mailSender = require("../utils/mailSender");

const otpSchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
  },
  otp: {
    type: String,
    required: true,
  },
  createdAt: {
    type: Date,
    default: Date.now,
    expires: 300,
  },
});
async function sendVerificationEmail(email, otp) {
  try {
    const mailResponse = await mailSender(
      email,
      "Verification Email from Learnify",
      otp,
    );

    console.log("Email sent Successfully:", mailResponse);
  } catch (error) {
    console.log("Error occurred while sending mails:", error);
    throw error;
  }
}
otpSchema.pre("save", async function () {
  const emailBody = `
    <div style="font-family: Arial, sans-serif; padding: 20px;">
      <h2 style="color: #4F46E5;">Learnify Verification</h2>

      <p>Your OTP for verification is:</p>

      <div style="
        font-size: 32px;
        font-weight: bold;
        letter-spacing: 5px;
        background: #f3f4f6;
        padding: 15px;
        width: fit-content;
        border-radius: 10px;
        color: #111827;
      ">
        ${this.otp}
      </div>

      <p style="margin-top: 20px;">
        This OTP is valid for 5 minutes.
      </p>

      <p style="color: gray; font-size: 14px;">
        If you didn't request this email, please ignore it.
      </p>
    </div>
  `;

  await sendVerificationEmail(this.email, emailBody);
});
module.exports = mongoose.model("OTP", otpSchema);
