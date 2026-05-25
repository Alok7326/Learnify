const Section = require("../models/Section");
const Course = require("../models/Course");
const SubSection = require("../models/SubSection");
// CREATE a new section
exports.createSection = async (req, res) => {
  try {
    // Extract the required properties from the request body
    const { sectionName, courseId } = req.body;

    // Validate the input
    if (!sectionName || !courseId) {
      return res.status(400).json({
        success: false,
        message: "Missing required properties",
      });
    }

    // Create a new section with the given name
    const newSection = await Section.create({ sectionName });

    // Course ko update karna
    const updatedCourse = await Course.findByIdAndUpdate(
      courseId,
      {
        // $push MongoDB operator hai
        // Ye array me data add karta hai
        // BEFORE:
        // courseContent: []
        // AFTER:
        // courseContent: ["S1"]
        $push: {
          courseContent: newSection._id,
        },
      },

      {
        // new:true ka matlab:
        // updated data return karo
        // Agar ye nahi likhenge
        // to old data return hoga
        new: true,
      },
    )
      .populate({
        path: "courseContent",
        populate: {
          path: "subSection",
        },
      })
      .exec();

    // Return the updated course object in the response
    res.status(200).json({
      success: true,
      message: "Section created successfully",
      updatedCourse,
    });
  } catch (error) {
    // Handle errors
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// UPDATE a section
exports.updateSection = async (req, res) => {
  try {
    // 1. Frontend se aane wale data ko req.body se destructure kar rahe hain
    const { sectionName, sectionId, courseId } = req.body;

    // 2. Database me section ko id ke basis par find karke update kar rahe hain
    // findByIdAndUpdate(id, updatedData, options)
    // { new: true } ka matlab updated document return karo
    const section = await Section.findByIdAndUpdate(
      sectionId,
      { sectionName },
      { new: true },
    );

    // 3. Updated course ko database se fetch kar rahe hain
    const course = await Course.findById(courseId)
      .populate({
        path: "courseContent",
        populate: {
          path: "subSection",
        },
      })
      .exec();
    res.status(200).json({
      success: true,
      message: section,
      data: course,
    });
  } catch (error) {
    console.error("Error updating section:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// DELETE a section
exports.deleteSection = async (req, res) => {
  try {
    // 1. Frontend se sectionId aur courseId req.body se le rahe hain
    const { sectionId, courseId } = req.body;
    // 2. Course ke courseContent array se sectionId remove kar rahe hain
    await Course.findByIdAndUpdate(courseId, {
      $pull: {
        courseContent: sectionId,
      },
    });
    // 3. Section ko database me find kar rahe hain
    const section = await Section.findById(sectionId);
    console.log(sectionId, courseId);
    if (!section) {
      return res.status(404).json({
        success: false,
        message: "Section not Found",
      });
    }
    // 6. Section ke andar jitne bhi subSections hain unko delete kar rahe hain
    //section.subSection ek array hota hai jisme subsection ids hoti hain
    //$in ka matlab:"Jo ids is array ke andar hain un sabko delete karo"
    await SubSection.deleteMany({
      _id: { $in: section.subSection },
    });
    // 7. Ab main section ko delete kar rahe hain
    await Section.findByIdAndDelete(sectionId);
    // 8. Updated course ko dobara fetch kar rahe hain taki frontend ko latest updated data mile
    const course = await Course.findById(courseId)
      .populate({
        path: "courseContent",
        populate: {
          path: "subSection",
        },
      })
      .exec();
    res.status(200).json({
      success: true,
      message: "Section deleted",
      data: course,
    });
  } catch (error) {
    console.error("Error deleting section:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};
