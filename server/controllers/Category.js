const mongoose = require("mongoose");
const Category = require("../models/Category");
function getRandomInt(max) {
  return Math.floor(Math.random() * max);
}

// CreateCategory Controller
exports.createCategory = async (req, res) => {
  try {
    // req.body se data nikal rahe hain (frontend se aata hai)
    const { name, description } = req.body;

    // validation: agar name nahi hai to error bhejo
    // kyunki category bina name ke useless hai
    if (!name) {
      return res
        .status(400) // bad request
        .json({ success: false, message: "All fields are required" });
    }

    // database me new category create kar rahe hain
    // Category model use ho raha hai (MongoDB collection)
    const CategorysDetails = await Category.create({
      name: name, // category ka naam
      description: description, // optional description
    });

    // console me print (debugging ke liye)
    console.log(CategorysDetails);

    // success response client ko bhej rahe hain
    return res.status(200).json({
      success: true,
      message: "Categorys Created Successfully",
    });
  } catch (error) {
    // agar koi error aaye (DB error etc.)
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// showAllCategories
exports.showAllCategories = async (req, res) => {
  try {
    // debugging ke liye console log
    // jab bhi API hit hogi, ye terminal me print hoga
    console.log("INSIDE SHOW ALL CATEGORIES");

    // MongoDB se saari categories fetch kar rahe hain
    // {} ka matlab = koi filter nahi → sab data lao
    const allCategorys = await Category.find({});

    // success response bhej rahe hain frontend ko
    res.status(200).json({
      success: true, // request successful hai
      data: allCategorys, // jo data DB se mila wo bhej diya
    });
  } catch (error) {
    // agar DB ya server me koi error aaye
    return res.status(500).json({
      success: false, // request fail ho gayi
      message: error.message, // error ka reason
    });
  }
};

//CategoryPageDetails

// // Category page ke liye details fetch karne wala controller
exports.categoryPageDetails = async (req, res) => {
  try {
    // frontend se categoryId aa rahi hai
    const { categoryId } = req.body;

    // debugging ke liye print
    console.log("PRINTING CATEGORY ID: ", categoryId);

    // 🔥 1. Selected category + uske courses fetch karna
    const selectedCategory = await Category.findById(categoryId)
      .populate({
        path: "courses", // Category ke andar jo courses array hai
        match: { status: "Published" }, // sirf published courses lao
        populate: "ratingAndReviews", // har course ke reviews bhi lao
      })
      .exec();

    // ❌ Agar category nahi mili
    if (!selectedCategory) {
      return res.status(404).json({
        success: false,
        message: "Category not found",
      });
    }

    // ❌ Agar category hai par courses nahi hain
    if (selectedCategory.courses.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No courses found for the selected category.",
      });
    }

    // 🔥 2. Dusri categories (selected wali ko chhod ke)
    const categoriesExceptSelected = await Category.find({
      _id: { $ne: categoryId }, // not equal → selected category exclude
    });

    // random category pick kar rahe hain
    let differentCategory = null
    if (categoriesExceptSelected.length > 0) {
      differentCategory = await Category.findOne(
        categoriesExceptSelected[getRandomInt(categoriesExceptSelected.length)]
          ._id,
      )
        .populate({
          path: "courses",
          match: { status: "Published" },
        })
        .exec();
    }

    // 🔥 3. Top selling courses (sab categories se)
    const allCategories = await Category.find()
      .populate({
        path: "courses",
        match: { status: "Published" },
        populate: {
          path: "instructor", // instructor details bhi lao
        },
      })
      .exec();

    // saare courses ek array me convert
    const allCourses = allCategories.flatMap((category) => category.courses);

    // sold field ke basis pe sort (descending)
    const mostSellingCourses = allCourses
      .sort((a, b) => b.sold - a.sold)
      .slice(0, 10); // top 10

    // ✅ final response
    res.status(200).json({
      success: true,
      data: {
        selectedCategory, // selected category ke courses
        differentCategory, // random category ke courses
        mostSellingCourses, // top selling courses
      },
    });
  } catch (error) {
    // ❌ error handling
    return res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};
