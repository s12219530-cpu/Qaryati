
const express = require("express");
const prisma = require("./db");
const authRoutes = require("./routes/auth");
const { authenticate, authorize } = require("./middleware/auth");
const app = express();
const PORT = 3000;

app.use(express.json());
app.use("/api/v1/auth", authRoutes);
// Home endpoint
app.get("/", (req, res) => {
  res.json({
    message: "Qaryati API is running successfully"
  });
});


 // GET villages with optional governorate filter

app.get("/api/v1/villages", async (req, res) => {
  try {
    const { governorateId, search } = req.query;
    const where = {};

    // Filter by governorate
    if (governorateId !== undefined) {
      const id = Number(governorateId);

      if (
        typeof governorateId !== "string" ||
        !/^[1-9]\d*$/.test(governorateId) ||
        !Number.isSafeInteger(id)
      ) {
        return res.status(400).json({
          success: false,
          message: "governorateId must be a positive integer"
        });
      }

      where.governorateId = id;
    }

    // Search by Arabic or English village name
    if (search !== undefined) {
      if (typeof search !== "string" || search.trim().length > 100) {
        return res.status(400).json({
          success: false,
          message: "Invalid search value"
        });
      }

      const keyword = search.trim();

      if (keyword) {
        where.OR = [
          {
            arabicName: {
              contains: keyword,
              mode: "insensitive"
            }
          },
          {
            englishName: {
              contains: keyword,
              mode: "insensitive"
            }
          }
        ];
      }
    }

    const villages = await prisma.village.findMany({
      where,
      include: {
        governorate: true
      },
      orderBy: {
        arabicName: "asc"
      }
    });

    res.status(200).json({
      success: true,
      count: villages.length,
      data: villages
    });

  } catch (error) {
    console.error("Error fetching villages:", error);

    res.status(500).json({
      success: false,
      message: "Failed to fetch villages"
    });
  }
});



// POST create a village
app.post(
  "/api/v1/villages",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  async (req, res) => {
  try {
    const {
      arabicName,
      englishName,
      governorateId,
      nameOrigin,
      locationDescription,
      latitude,
      longitude,
      elevation,
      landArea,
      historicalOverview
    } = req.body;

    if (
      typeof arabicName !== "string" ||
      !arabicName.trim() ||
      typeof englishName !== "string" ||
      !englishName.trim() ||
      !Number.isInteger(governorateId) ||
      governorateId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid arabicName, englishName and governorateId are required"
      });
    }

    const optionalText = {
      nameOrigin,
      locationDescription,
      historicalOverview
    };

    for (const [field, value] of Object.entries(optionalText)) {
      if (value !== undefined &&
          value !== null &&
          typeof value !== "string") {
        return res.status(400).json({
          success: false,
          message: `${field} must be a string`
        });
      }
    }

    const optionalNumbers = {
      latitude,
      longitude,
      elevation,
      landArea
    };

    for (const [field, value] of Object.entries(optionalNumbers)) {
      if (value !== undefined &&
          value !== null &&
          (typeof value !== "number" || !Number.isFinite(value))) {
        return res.status(400).json({
          success: false,
          message: `${field} must be a finite number`
        });
      }
    }

    if (
      (latitude != null && (latitude < -90 || latitude > 90)) ||
      (longitude != null && (longitude < -180 || longitude > 180)) ||
      (landArea != null && landArea < 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid geographic values"
      });
    }

    const governorate = await prisma.governorate.findUnique({
      where: { id: governorateId }
    });

    if (!governorate) {
      return res.status(404).json({
        success: false,
        message: "Governorate not found"
      });
    }

    const village = await prisma.village.create({
      data: {
        arabicName: arabicName.trim(),
        englishName: englishName.trim(),
        governorate: {
          connect: { id: governorateId }
        },
        nameOrigin,
        locationDescription,
        latitude,
        longitude,
        elevation,
        landArea,
        historicalOverview
      },
      include: {
        governorate: true
      }
    });

    res.status(201).json({
      success: true,
      message: "Village created successfully",
      data: village
    });

  } catch (error) {
    console.error("Error creating village:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create village"
    });
  }
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Qaryati server is running on http://localhost:${PORT}`);
  });
}

module.exports = app;