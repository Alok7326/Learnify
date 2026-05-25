const Profile = require("../models/Profile");
const CourseProgress = require("../models/CourseProgress");
const Course = require("../models/Course");
const User = require("../models/User");
const { uploadImageToCloudinary } = require("../utils/imageUploader");
const mongoose = require("mongoose");
const { convertSecondsToDuration } = require("../utils/secToDuration");
// Method for updating a profile

exports.updateProfile = async (req, res) => {
  try {
    // 1. Frontend se aane wale fields destructure kar rahe hain
    // 👉 Agar koi field nahi aayi to default "" set kar diya
    const {
      firstName = "",
      lastName = "",
      dateOfBirth = "",
      about = "",
      contactNumber = "",
      gender = "",
    } = req.body;

    // 2. Logged-in user ka id middleware (auth) se mil raha hai
    const id = req.user.id;

    // 3. User ko database se find kar rahe hain
    const userDetails = await User.findById(id);
    const profile = await Profile.findById(userDetails.additionalDetails);

    await User.findByIdAndUpdate(id, {
      firstName,
      lastName,
    });

    // 7. Profile collection ko manually update kar rahe hain
    profile.dateOfBirth = dateOfBirth;
    profile.about = about;
    profile.contactNumber = contactNumber;
    profile.gender = gender;

    // 8. Profile ko save kar diya
    await profile.save();

    // 9. Updated user ko dobara fetch kar rahe hain with populated profile
    const updatedUserDetails = await User.findById(id)
      .populate("additionalDetails")
      .exec();

    // 10. Final response frontend ko bhej rahe hain
    return res.json({
      success: true,
      message: "Profile updated successfully",
      updatedUserDetails,
    });
  } catch (error) {
    // 11. Error handle kar rahe hain
    console.log(error);

    return res.status(500).json({
      success: false,
      error: error.message,
    });
  }
};
exports.deleteAccount = async (req, res) => {
  try {
    // 1. Middleware se logged-in user ka id le rahe hain
    const id = req.user.id;
    console.log(id);

    // 2. User ko DB se find kar rahe hain
    const user = await User.findById({ _id: id });

    // 3. Agar user exist nahi karta
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // 4. User ke associated Profile ko delete kar rahe hain
    await Profile.findByIdAndDelete({
      _id: new mongoose.Types.ObjectId(user.additionalDetails),
    });

    // 5. User jitne courses me enrolled hai un sab ko update kar rahe hain
    for (const courseId of user.courses) {
      await Course.findByIdAndUpdate(
        courseId,

        // 👉 studentsEnrolled array se user ko remove kar do
        { $pull: { studentsEnrolled: id } },

        { new: true },
      );
    }

    // 6. Ab actual User ko delete kar diya
    // 7. User ka course progress bhi delete kar diya
    await CourseProgress.deleteMany({ userId: id });

    await User.findByIdAndDelete({ _id: id });

    // 8. Success response bhej diya
    res.status(200).json({
      success: true,
      message: "User deleted successfully",
    });
  } catch (error) {
    // 9. Error handling
    console.log(error);

    res.status(500).json({
      success: false,
      message: "User Cannot be deleted successfully",
    });
  }
};

exports.getAllUserDetails = async (req, res) => {
  try {
    const id = req.user.id;
    const userDetails = await User.findById(id)
      .populate("additionalDetails")
      .exec();
    console.log(userDetails);
    res.status(200).json({
      success: true,
      message: "User Data fetched successfully",
      data: userDetails,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
exports.updateDisplayPicture = async (req, res) => {
  try {
    const displayPicture = req.files.displayPicture;
    const userId = req.user.id;
    const image = await uploadImageToCloudinary(
      displayPicture,
      process.env.FOLDER_NAME,
      1000,
      1000,
    );
    console.log(image);
    const updatedProfile = await User.findByIdAndUpdate(
      { _id: userId },
      { image: image.secure_url },
      { new: true },
    );
    res.send({
      success: true,
      message: `Image Updated successfully`,
      data: updatedProfile,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

exports.getEnrolledCourses = async (req, res) => {
  try {
    const userId = req.user.id;
    let userDetails = await User.findOne({
      _id: userId,
    })
      .populate({
        path: "courses",
        populate: {
          path: "courseContent",
          populate: {
            path: "subSection",
          },
        },
      })
      .exec();
    userDetails = userDetails.toObject();
    var SubsectionLength = 0;
    for (var i = 0; i < userDetails.courses.length; i++) {
      let totalDurationInSeconds = 0;
      SubsectionLength = 0;
      for (var j = 0; j < userDetails.courses[i].courseContent.length; j++) {
        totalDurationInSeconds += userDetails.courses[i].courseContent[
          j
        ].subSection.reduce(
          (acc, curr) => acc + parseInt(curr.timeDuration),
          0,
        );
        userDetails.courses[i].totalDuration = convertSecondsToDuration(
          totalDurationInSeconds,
        );
        SubsectionLength +=
          userDetails.courses[i].courseContent[j].subSection.length;
      }
      let courseProgressCount = await CourseProgress.findOne({
        courseID: userDetails.courses[i]._id,
        userId: userId,
      });
      courseProgressCount = courseProgressCount?.completedVideos.length;
      if (SubsectionLength === 0) {
        userDetails.courses[i].progressPercentage = 100;
      } else {
        // To make it up to 2 decimal point
        const multiplier = Math.pow(10, 2);
        userDetails.courses[i].progressPercentage =
          Math.round(
            (courseProgressCount / SubsectionLength) * 100 * multiplier,
          ) / multiplier;
      }
    }

    if (!userDetails) {
      return res.status(400).json({
        success: false,
        message: `Could not find user with id: ${userDetails}`,
      });
    }
    return res.status(200).json({
      success: true,
      data: userDetails.courses,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

exports.instructorDashboard = async (req, res) => {
  try {
    const courseDetails = await Course.find({ instructor: req.user.id });

    const courseData = courseDetails.map((course) => {
      const totalStudentsEnrolled = course.studentsEnrolled.length;
      const totalAmountGenerated = totalStudentsEnrolled * course.price;

      // Create a new object with the additional fields
      const courseDataWithStats = {
        _id: course._id,
        courseName: course.courseName,
        courseDescription: course.courseDescription,
        // Include other course properties as needed
        totalStudentsEnrolled,
        totalAmountGenerated,
      };

      return courseDataWithStats;
    });

    res.status(200).json({ courses: courseData });
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
};
