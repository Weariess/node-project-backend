const express = require("express");
const router = express.Router();
const { getDB } = require("../db");

router.get("/", async (req, res) => {

  const { category, minYear, maxYear, country, search, page = 1, limit = 20 } = req.query;
  const filter = {};

  if (category) filter["prizes.category"] = category;
  if (country) filter["bornCountry"] = new RegExp(country, "i");
  
  //slider
  if (minYear || maxYear) {
    filter["prizes.year"] = {
      ...(minYear && { $gte: minYear }),
      ...(maxYear && { $lte: maxYear })
    };
  }

  if (search) {
    const words = search.trim().split(/\s+/);
    filter["$and"] = words.map(word => ({
      $or: [
        { firstname: new RegExp(word, "i") },
        { surname: new RegExp(word, "i") }
      ]
    }));
  }

//infinite scroll

  try {
    const db = getDB();
    const skip = (parseInt(page) - 1) * parseInt(limit);
    
    const laureates = await db.collection("laureates")
      .find(filter)
      .sort({ "prizes.year": -1 }) // Sortuj od najnowszych
      .skip(skip)
      .limit(parseInt(limit))
      .toArray();

    res.json(laureates);
  } catch (err) { res.status(500).json(err); }

});

router.get("/stats/countries", async (req, res) => {
  const db = getDB();
  const stats = await db.collection("laureates").aggregate([
    { $match: { bornCountry: { $exists: true, $ne: "" } } },
    {
      $group: {
        _id: "$bornCountry",
        count: { $sum: 1 },
        code: { $first: "$bornCountryCode" },
        names: { $addToSet: { $concat: ["$firstname", " ", { $ifNull: ["$surname", ""] }] } },
        allPrizes: { $push: "$prizes" } 
      }
    }
  ]).toArray();

  const result = stats.map(c => {
    const flattenedCategories = c.allPrizes.flat().map(p => p.category);
    const counts = {};
    flattenedCategories.forEach(cat => counts[cat] = (counts[cat] || 0) + 1);
    const topCat = Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b, "N/A");

    return {
      country: c._id,
      count: c.count,
      code: c.code,
      topCategory: topCat,
      laureates: c.names
    };
  });
  res.json(result);
});


router.get("/stats/categories", async (req, res) => {
  const db = getDB();
  const stats = await db.collection("laureates").aggregate([
    { $unwind: "$prizes" },
    { $group: { _id: "$prizes.category", count: { $sum: 1 } } },
    { $sort: { count: -1 } }
  ]).toArray();
  res.json(stats);
});

router.get("/stats/years", async (req, res) => {
  const db = getDB();
  const stats = await db.collection("laureates").aggregate([
    { $unwind: "$prizes" },
    { $group: { _id: "$prizes.year", count: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]).toArray();
  res.json(stats);
});

router.get("/:id", async (req, res) => {
  const db = getDB();
  const laureate = await db.collection("laureates").findOne({ id: req.params.id });
  res.json(laureate);
});

module.exports = router;