// const nodemailer = require("nodemailer");

// const mailSender = async (email, title, body) => {
//   try {
//     let transporter = nodemailer.createTransport({
//       host: process.env.MAIL_HOST,
//       auth: {
//         user: process.env.MAIL_USER,
//         pass: process.env.MAIL_PASS,
//       },
//     });

//     let info = await transporter.sendMail({
//       from: `"Learnify" || "Couese by Learnify"`,
//       to: `${email}`,
//       subject: `${title}`,
//       html: `${body}`,
//     });

//     console.log("Email sent successfully:", info.response);
//     return info;
//   } catch (error) {
//     console.log("Error sending email:", error.message);
//   }
// };

// module.exports = mailSender;

const nodemailer = require("nodemailer");

const mailSender = async (email, title, body) => {
  try {
    let transporter = nodemailer.createTransport({
      host: process.env.MAIL_HOST, // e.g. smtp.gmail.com
      port: 587, // important
      secure: false, // true for 465, false for 587
      auth: {
        user: process.env.MAIL_USER,
        pass: process.env.MAIL_PASS,
      },
    });

    let info = await transporter.sendMail({
      from: `"Learnify" <${process.env.MAIL_USER}>`, // ✅ correct
      to: email, // ✅ clean
      subject: title, // ✅ clean
      html: body, // ✅ clean
    });

    console.log("Email sent successfully:", info.response);
    return info;
  } catch (error) {
    console.log("Error sending email:", error.message);
  }
};

module.exports = mailSender;
