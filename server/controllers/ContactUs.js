const mailSender = require("../utils/mailSender");

exports.contactUsController = async (req, res) => {
  try {
    const { firstName, lastName, email, message, phoneNo, countrycode } = req.body;

    if (!firstName || !email || !message) {
      return res.status(400).json({
        success: false,
        message: "First name, email and message are required",
      });
    }

    const fullName = `${firstName} ${lastName || ""}`.trim();
    const phone = `${countrycode || ""} ${phoneNo || ""}`.trim();

    await mailSender(
      process.env.MAIL_USER,
      "New Contact Request - Learnify",
      `<h3>New contact request</h3>
       <p><b>Name:</b> ${fullName}</p>
       <p><b>Email:</b> ${email}</p>
       <p><b>Phone:</b> ${phone || "N/A"}</p>
       <p><b>Message:</b> ${message}</p>`,
    );

    return res.status(200).json({
      success: true,
      message: "Message sent successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to send contact message",
      error: error.message,
    });
  }
};
