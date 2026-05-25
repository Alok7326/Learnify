const Course = require("../models/Course");
const Category = require("../models/Category");
const Section = require("../models/Section");
const SubSection = require("../models/SubSection");
const User = require("../models/User");
const { uploadImageToCloudinary } = require("../utils/imageUploader");
const CourseProgress = require("../models/CourseProgress");
const { convertSecondsToDuration } = require("../utils/secToDuration");
// Function to create a new course
exports.createCourse = async (req, res) => {
  try {
    // 🔥 1. Logged-in user ka ID (JWT se aata hai)
    const userId = req.user.id;

    // 🔥 2. Request body se data nikal rahe hain
    let {
      courseName,
      courseDescription,
      whatYouWillLearn,
      price,
      tag: _tag, // string format me aata hai
      category,
      status,
      instructions: _instructions,
    } = req.body;

    // 🔥 3. Thumbnail image (file upload)
    const thumbnail = req.files.thumbnailImage;

    // 🔥 4. String → Array convert (important)
    const tag = JSON.parse(_tag);
    const instructions = JSON.parse(_instructions);

    // 🔍 Debugging
    console.log("tag", tag);
    console.log("instructions", instructions);

    // 🔥 5. Validation (required fields check)
    if (
      !courseName ||
      !courseDescription ||
      !whatYouWillLearn ||
      !price ||
      !tag.length ||
      !thumbnail ||
      !category ||
      !instructions.length
    ) {
      return res.status(400).json({
        success: false,
        message: "All Fields are Mandatory",
      });
    }

    // 🔥 6. Default status set (agar nahi diya)
    if (!status || status === undefined) {
      status = "Draft";
    }

    // 🔥 7. Check user instructor hai ya nahi
    const instructorDetails = await User.findOne({
      _id: userId,
      accountType: "Instructor",
    });

    if (!instructorDetails) {
      return res.status(404).json({
        success: false,
        message: "Instructor Details Not Found",
      });
    }

    // 🔥 8. Category valid hai ya nahi
    const categoryDetails = await Category.findById(category);

    if (!categoryDetails) {
      return res.status(404).json({
        success: false,
        message: "Category Details Not Found",
      });
    }

    // 🔥 9. Thumbnail Cloudinary pe upload
    const thumbnailImage = await uploadImageToCloudinary(
      thumbnail,
      process.env.FOLDER_NAME,
    );

    console.log(thumbnailImage);

    // 🔥 10. Course create (main DB operation)
    const newCourse = await Course.create({
      courseName,
      courseDescription,
      instructor: instructorDetails._id, // relation
      whatYouWillLearn,
      price,
      tag,
      category: categoryDetails._id, // relation
      thumbnail: thumbnailImage.secure_url, // cloudinary URL
      status,
      instructions,
    });

    // 🔥 11. Instructor ke document me course add
    await User.findByIdAndUpdate(
      { _id: instructorDetails._id },
      {
        $push: {
          courses: newCourse._id,
        },
      },
      { new: true },
    );

    // 🔥 12. Category me bhi course add
    const categoryDetails2 = await Category.findByIdAndUpdate(
      { _id: category },
      {
        $push: {
          courses: newCourse._id,
        },
      },
      { new: true },
    );

    console.log("HEREEEEEEEE", categoryDetails2);

    // 🔥 13. Final response
    res.status(200).json({
      success: true,
      data: newCourse,
      message: "Course Created Successfully",
    });
  } catch (error) {
    // ❌ Error handling
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Failed to create course",
      error: error.message,
    });
  }
};
// Edit Course Details
exports.editCourse = async (req, res) => {
  try {
    // 1. Request body se courseId nikal rahe hain
    const { courseId } = req.body;

    // 2. Pure request body ko updates naam ke variable me store kar liya
    //    (yeh saare fields contain karega jo user update karna chahta hai)
    const updates = req.body;

    // 3. Database se course ko find kar rahe hain using courseId
    const course = await Course.findById(courseId);

    // 4. Agar course exist nahi karta, to error return kar do
    if (!course) {
      return res.status(404).json({ error: "Course not found" });
    }

    // 5. Check kar rahe hain ki koi file (thumbnail image) aayi hai ya nahi
    if (req.files) {
      console.log("thumbnail update");

      // 6. Request se thumbnail file nikal rahe hain
      const thumbnail = req.files.thumbnailImage;

      // 7. Image ko Cloudinary par upload kar rahe hain
      const thumbnailImage = await uploadImageToCloudinary(
        thumbnail,
        process.env.FOLDER_NAME,
      );

      // 8. Course ke andar thumbnail URL update kar rahe hain
      course.thumbnail = thumbnailImage.secure_url;
    }

    // 9. Ab dynamically saare fields update kar rahe hain
    //    (jo bhi frontend se aaye hain)
    for (const key in updates) {
      if (updates.hasOwnProperty(key)) {
        if (key === "tag" || key === "instructions") {
          course[key] = JSON.parse(updates[key]);
        } else if (key === "courseId" || key === "courseImage") {
          continue;
        } else {
          course[key] = updates[key];
        }
      }
    }

    // 13. Updated course ko database me save kar rahe hain
    await course.save();

    // 14. Ab updated course ko dobara fetch kar rahe hain with relations
    const updatedCourse = await Course.findOne({
      _id: courseId,
    })
      // 15. Instructor details populate kar rahe hain
      .populate({
        path: "instructor",
        populate: {
          path: "additionalDetails",
        },
      })
      // 16. Category details populate
      .populate("category")

      // 17. Reviews populate
      .populate("ratingAndReviews")

      // 18. Course content + subSections populate
      .populate({
        path: "courseContent",
        populate: {
          path: "subSection",
        },
      })
      .exec();

    // 19. Final response send kar rahe hain frontend ko
    res.json({
      success: true,
      message: "Course updated successfully",
      data: updatedCourse,
    });
  } catch (error) {
    // 20. Agar koi error aata hai to catch block execute hoga
    console.error(error);

    // 21. Server error response return
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};
// Get Course List
exports.getAllCourses = async (req, res) => {
  try {
    // 1. Course collection se data fetch kar rahe hain
    const allCourses = await Course.find(
      // 👉 FILTER: sirf wahi courses jo "Published" hain
      { status: "Published" },

      // 👉 PROJECTION: sirf selected fields hi la rahe hain (performance optimization)
      {
        courseName: true,
        price: true,
        thumbnail: true,
        instructor: true,
        ratingAndReviews: true,
        studentsEnrolled: true,
      },
    )

      // 2. instructor field ko populate kar rahe hain
      // 👉 matlab instructor ka full data aayega, sirf ID nahi
      .populate("instructor")

      // 3. query execute kar rahe hain
      .exec();

    // 4. success response frontend ko bhej rahe hain
    return res.status(200).json({
      success: true,
      data: allCourses,
    });
  } catch (error) {
    // 5. agar error aata hai to log kar rahe hain
    console.log(error);

    // 6. error response frontend ko bhej rahe hain
    return res.status(404).json({
      success: false,
      message: `Can't Fetch Course Data`,
      error: error.message,
    });
  }
};
exports.getCourseDetails = async (req, res) => {
  try {
    const { courseId } = req.body;
    const courseDetails = await Course.findOne({
      _id: courseId,
    })
      .populate({
        path: "instructor",
        populate: {
          path: "additionalDetails",
        },
      })
      .populate("category")
      .populate("ratingAndReviews")
      .populate({
        path: "courseContent",
        populate: {
          path: "subSection",
          select: "-videoUrl",
        },
      })
      .exec();

    if (!courseDetails) {
      return res.status(400).json({
        success: false,
        message: `Could not find course with id: ${courseId}`,
      });
    }

    // if (courseDetails.status === "Draft") {
    //   return res.status(403).json({
    //     success: false,
    //     message: `Accessing a draft course is forbidden`,
    //   });
    // }

    let totalDurationInSeconds = 0;
    courseDetails.courseContent.forEach((content) => {
      content.subSection.forEach((subSection) => {
        const timeDurationInSeconds = parseInt(subSection.timeDuration);
        totalDurationInSeconds += timeDurationInSeconds;
      });
    });

    const totalDuration = convertSecondsToDuration(totalDurationInSeconds);

    return res.status(200).json({
      success: true,
      data: {
        courseDetails,
        totalDuration,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
exports.getFullCourseDetails = async (req, res) => {
  try {
    const { courseId } = req.body;
    const userId = req.user.id;
    const courseDetails = await Course.findOne({
      _id: courseId,
    })
      .populate({
        path: "instructor",
        populate: {
          path: "additionalDetails",
        },
      })
      .populate("category")
      .populate("ratingAndReviews")
      .populate({
        path: "courseContent",
        populate: {
          path: "subSection",
        },
      })
      .exec();

    let courseProgressCount = await CourseProgress.findOne({
      courseID: courseId,
      userId: userId,
    });

    console.log("courseProgressCount : ", courseProgressCount);

    if (!courseDetails) {
      return res.status(400).json({
        success: false,
        message: `Could not find course with id: ${courseId}`,
      });
    }

    // if (courseDetails.status === "Draft") {
    //   return res.status(403).json({
    //     success: false,
    //     message: `Accessing a draft course is forbidden`,
    //   });
    // }

    let totalDurationInSeconds = 0;
    courseDetails.courseContent.forEach((content) => {
      content.subSection.forEach((subSection) => {
        const timeDurationInSeconds = parseInt(subSection.timeDuration);
        totalDurationInSeconds += timeDurationInSeconds;
      });
    });

    const totalDuration = convertSecondsToDuration(totalDurationInSeconds);

    return res.status(200).json({
      success: true,
      data: {
        courseDetails,
        totalDuration,
        completedVideos: courseProgressCount?.completedVideos
          ? courseProgressCount?.completedVideos
          : [],
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get a list of Course for a given Instructor
exports.getInstructorCourses = async (req, res) => {
  try {
    // Get the instructor ID from the authenticated user or request body
    const instructorId = req.user.id;

    // Find all courses belonging to the instructor
    const instructorCourses = await Course.find({
      instructor: instructorId,
    }).sort({ createdAt: -1 });

    // Return the instructor's courses
    res.status(200).json({
      success: true,
      data: instructorCourses,
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({
      success: false,
      message: "Failed to retrieve instructor courses",
      error: error.message,
    });
  }
};
// Delete the Course
exports.deleteCourse = async (req, res) => {
  try {
    const { courseId } = req.body;

    // Find the course
    const course = await Course.findById(courseId);
    if (!course) {
      return res.status(404).json({ message: "Course not found" });
    }

    // Unenroll students from the course
    const studentsEnrolled = course.studentsEnrolled;
    for (const studentId of studentsEnrolled) {
      await User.findByIdAndUpdate(studentId, {
        $pull: { courses: courseId },
      });
    }

    // Delete sections and sub-sections
    const courseSections = course.courseContent;
    for (const sectionId of courseSections) {
      // Delete sub-sections of the section
      const section = await Section.findById(sectionId);
      if (section) {
        const subSections = section.subSection;
        for (const subSectionId of subSections) {
          await SubSection.findByIdAndDelete(subSectionId);
        }
      }

      // Delete the section
      await Section.findByIdAndDelete(sectionId);
    }

    // Delete the course
    await Course.findByIdAndDelete(courseId);

    return res.status(200).json({
      success: true,
      message: "Course deleted successfully",
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "Server error",
      error: error.message,
    });
  }
};
