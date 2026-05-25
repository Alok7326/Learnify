// Import necessary modules
const Section = require("../models/Section");
const SubSection = require("../models/SubSection");
const { uploadImageToCloudinary } = require("../utils/imageUploader");

exports.createSubSection = async (req, res) => {
  try {
    // req.body se required fields extract kar rahe hain
    // sectionId = kis section ke andar subsection add karna hai
    // title = subsection ka title
    // description = subsection ka description
    const { sectionId, title, description } = req.body;

    //  Uploaded video file req.files se le rahe hain
    const video = req.files.video;

    if (!sectionId || !title || !description || !video) {
      return res.status(404).json({
        success: false,
        message: "All Fields are Required",
      });
    }
    console.log(video);
    // 5. Video ko Cloudinary par upload kar rahe hain
    const uploadDetails = await uploadImageToCloudinary(
      video,
      process.env.FOLDER_NAME,
    );
    console.log(uploadDetails);

    // 7. Database me new SubSection create kar rahe hain
    const SubSectionDetails = await SubSection.create({
      title: title,
      timeDuration: `${uploadDetails.duration}`, // video duration save Cloudinary response se duration mil raha hai
      description: description,
      videoUrl: uploadDetails.secure_url, // Cloudinary se jo secure video URL mila usko save kar rahe hain
    });

    // Ab Section ko update kar rahe hain
    // New subsection ki id section ke subSection array me push kar rahe hain
    const updatedSection = await Section.findByIdAndUpdate(
      { _id: sectionId }, // kaunsa section update karna hai
      {
        $push: {
          subSection: SubSectionDetails._id, // $push array me new value add karta hai
        },
      },
      { new: true }, // updated document return karo
    ).populate("subSection");

    return res.status(200).json({
      success: true,
      data: updatedSection,
    });
  } catch (error) {
    console.error("Error creating new sub-section:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

exports.updateSubSection = async (req, res) => {
  try {
    // 1. req.body se required fields extract kar rahe hain
    // sectionId = kis section ka subsection update ho raha hai
    // subSectionId = kaunsa subsection update karna hai
    // title = updated title
    // description = updated description
    const { sectionId, subSectionId, title, description } = req.body;

    const subSection = await SubSection.findById(subSectionId);

    if (!subSection) {
      return res.status(404).json({
        success: false,
        message: "SubSection not found",
      });
    }
    // 4. Agar title frontend se aaya hai to update kar do
    // undefined check isliye use kiya gaya hai taki agar field na aaye to purani value same rahe
    if (title !== undefined) {
      subSection.title = title;
    }

    // 5. Agar description frontend se aaya hai to update kar do
    if (description !== undefined) {
      subSection.description = description;
    }

    // 6. Check kar rahe hain ki new video upload hui hai ya nahi
    //  req.files exist karta hai?
    //  req.files.video exist karta hai?
    if (req.files && req.files.video !== undefined) {
      const video = req.files.video; // uploaded video ko variable me store kar rahe hain

      const uploadDetails = await uploadImageToCloudinary(
        video,
        process.env.FOLDER_NAME,
      );

      // 8. Database me new video URL update kar rahe hain
      subSection.videoUrl = uploadDetails.secure_url;

      // 9. New video ka duration update kar rahe hain
      subSection.timeDuration = `${uploadDetails.duration}`;
    }
    await subSection.save();

    // 11. Updated section ko database se fetch kar rahe hain
    const updatedSection =
      await Section.findById(sectionId).populate("subSection");
    console.log("updated section", updatedSection);
    return res.json({
      success: true,
      message: "Section updated successfully",
      data: updatedSection,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while updating the section",
    });
  }
};
exports.deleteSubSection = async (req, res) => {
  try {
    // 1. req.body se required ids extract kar rahe hain
    // subSectionId = kaunsa subsection delete karna hai
    // sectionId = kis section ke andar se delete karna hai
    const { subSectionId, sectionId } = req.body;

    // 2. Section ke subSection array se subsection id remove kar rahe hain
    await Section.findByIdAndUpdate(
      { _id: sectionId }, // kaunsa section update karna hai
      {
        $pull: {
          subSection: subSectionId, // subsection array se id remove karo
        },
      },
    );

    const subSection = await SubSection.findByIdAndDelete({
      _id: subSectionId,
    });

    if (!subSection) {
      return res.status(404).json({
        success: false,
        message: "SubSection not found",
      });
    }
    const updatedSection =
      await Section.findById(sectionId).populate("subSection");
    return res.json({
      success: true,
      message: "SubSection deleted successfully",
      data: updatedSection,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      message: "An error occurred while deleting the SubSection",
    });
  }
};
