const { instance } = require("../Config/razorpay");
const Course = require("../models/Course");
const crypto = require("crypto");
const User = require("../models/User");
const mailSender = require("../utils/mailSender");
const mongoose = require("mongoose");
const {
  courseEnrollmentEmail,
} = require("../mail/templates/courseEnrollmentEmail");
const {
  paymentSuccessEmail,
} = require("../mail/templates/paymentSuccessEmail");
const CourseProgress = require("../models/CourseProgress");

// Capture the payment and initiate the Razorpay order
exports.capturePayment = async (req, res) => {
  // frontend se courses ka array aata hai (course ids)
  const { courses } = req.body;

  // logged-in user ka id middleware se aata hai
  const userId = req.user.id;

  // agar koi course hi nahi bheja to error
  if (courses.length === 0) {
    return res.json({ success: false, message: "Please Provide Course ID" });
  }

  // total amount calculate karne ke liye variable
  let total_amount = 0;

  // har course ke liye loop
  for (const course_id of courses) {
    let course;
    try {
      // DB se course fetch karo
      course = await Course.findById(course_id);

      // agar course exist nahi karta
      if (!course) {
        return res.status(200).json({
          success: false,
          message: "Could not find the Course",
        });
      }

      // user already enrolled hai ya nahi check
      const uid = new mongoose.Types.ObjectId(userId);

      if (course.studentsEnrolled.includes(uid)) {
        return res.status(200).json({
          success: false,
          message: "Student is already Enrolled",
        });
      }

      // total amount me course price add karo
      total_amount += course.price;
    } catch (error) {
      console.log(error);
      return res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }

  //-
  const options = {
    amount: total_amount * 100, // paisa me convert (₹ → paise)
    currency: "INR",
    receipt: Math.random(Date.now()).toString(),
  };

  try {
    // Razorpay order create karo
    const paymentResponse = await instance.orders.create(options);

    // frontend ko order details bhej do
    res.json({
      success: true,
      data: paymentResponse,
    });
  } catch (error) {
    console.log(error);
    res.status(500).json({
      success: false,
      message: "Could not initiate order.",
    });
  }
};
// verify the payment
exports.verifyPayment = async (req, res) => {
  // Razorpay se aane wale data
  const razorpay_order_id = req.body?.razorpay_order_id;
  const razorpay_payment_id = req.body?.razorpay_payment_id;
  const razorpay_signature = req.body?.razorpay_signature;

  // frontend se bheje gaye course ids
  const courses = req.body?.courses;

  // logged-in user id
  const userId = req.user.id;

  // agar koi field missing hai
  if (
    !razorpay_order_id ||
    !razorpay_payment_id ||
    !razorpay_signature ||
    !courses ||
    !userId
  ) {
    return res.status(200).json({
      success: false,
      message: "Payment Failed",
    });
  }

  // signature generate karne ke liye string
  let body = razorpay_order_id + "|" + razorpay_payment_id;

  // expected signature generate karo
  const expectedSignature = crypto
    .createHmac("sha256", process.env.RAZORPAY_SECRET)
    .update(body.toString())
    .digest("hex");

  // compare karo
  if (expectedSignature === razorpay_signature) {
    // match hua → payment success → enroll kar do
    await enrollStudents(courses, userId, res);

    return res.status(200).json({
      success: true,
      message: "Payment Verified",
    });
  }

  // match nahi hua → payment fail
  return res.status(200).json({
    success: false,
    message: "Payment Failed",
  });
};

// Send Payment Success Email
exports.sendPaymentSuccessEmail = async (req, res) => {
  // frontend se data
  const { orderId, paymentId, amount } = req.body;

  const userId = req.user.id;

  // validation
  if (!orderId || !paymentId || !amount || !userId) {
    return res.status(400).json({
      success: false,
      message: "Please provide all the details",
    });
  }

  try {
    const enrolledStudent = await User.findById(userId);
    await mailSender(
      enrolledStudent.email,
      `Payment Received`,
      paymentSuccessEmail(
        `${enrolledStudent.firstName} ${enrolledStudent.lastName}`,
        amount / 100,
        orderId,
        paymentId,
      ),
    );
  } catch (error) {
    console.log("error in sending mail", error);
    return res.status(400).json({
      success: false,
      message: "Could not send email",
    });
  }
};

// enroll the student in the courses
const enrollStudents = async (courses, userId, res) => {
  // validation
  if (!courses || !userId) {
    return res.status(400).json({
      success: false,
      message: "Please Provide Course ID and User ID",
    });
  }

  // har course ke liye loop
  for (const courseId of courses) {
    try {
      // course me student add karo
      const enrolledCourse = await Course.findOneAndUpdate(
        { _id: courseId },
        { $push: { studentsEnrolled: userId } },
        { new: true },
      );

      if (!enrolledCourse) {
        return res.status(500).json({
          success: false,
          error: "Course not found",
        });
      }

      // progress create karo
      const courseProgress = await CourseProgress.create({
        courseID: courseId,
        userId: userId,
        completedVideos: [],
      });

      // user me course add karo
      const enrolledStudent = await User.findByIdAndUpdate(
        userId,
        {
          $push: {
            courses: courseId,
            courseProgress: courseProgress._id,
          },
        },
        { new: true },
      );

      // email bhejo
      await mailSender(
        enrolledStudent.email,
        `Successfully Enrolled into ${enrolledCourse.courseName}`,
        courseEnrollmentEmail(
          enrolledCourse.courseName,
          `${enrolledStudent.firstName} ${enrolledStudent.lastName}`,
        ),
      );
    } catch (error) {
      console.log(error);
      return res.status(400).json({
        success: false,
        error: error.message,
      });
    }
  }
};
