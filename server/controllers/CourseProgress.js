const CourseProgress = require("../models/CourseProgress");

exports.updateCourseProgress = async (req, res) => {
  try {
    const { courseId, subSectionId } = req.body;
    const userId = req.user.id;

    if (!courseId || !subSectionId) {
      return res.status(400).json({
        success: false,
        message: "courseId and subSectionId are required",
      });
    }

    const courseProgress = await CourseProgress.findOneAndUpdate(
      { courseID: courseId, userId },
      { $addToSet: { completedVideos: subSectionId } },
      { new: true, upsert: true },
    );

    return res.status(200).json({
      success: true,
      message: "Course progress updated successfully",
      data: courseProgress,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update course progress",
      error: error.message,
    });
  }
};
