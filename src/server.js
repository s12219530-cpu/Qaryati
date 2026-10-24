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

    if (search !== undefined) {
      if (
        typeof search !== "string" ||
        search.trim().length > 100
      ) {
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

    return res.status(200).json({
      success: true,
      count: villages.length,
      data: villages
    });
  } catch (error) {
    console.error("Error fetching villages:", error);

    return res.status(500).json({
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
          message:
            "Valid arabicName, englishName and governorateId are required"
        });
      }

      const optionalText = {
        nameOrigin,
        locationDescription,
        historicalOverview
      };

      for (const [field, value] of Object.entries(optionalText)) {
        if (
          value !== undefined &&
          value !== null &&
          typeof value !== "string"
        ) {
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
        if (
          value !== undefined &&
          value !== null &&
          (typeof value !== "number" || !Number.isFinite(value))
        ) {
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

      return res.status(201).json({
        success: true,
        message: "Village created successfully",
        data: village
      });
    } catch (error) {
      console.error("Error creating village:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to create village"
      });
    }
  }
);

// GET a single village by ID
app.get("/api/v1/villages/:id", async (req, res) => {
  try {
    const idText = req.params.id;
    const id = Number(idText);

    if (
      !/^[1-9]\d*$/.test(idText) ||
      !Number.isSafeInteger(id)
    ) {
      return res.status(400).json({
        success: false,
        message: "Village ID must be a positive integer"
      });
    }

    const village = await prisma.village.findUnique({
      where: { id },
      include: {
        governorate: true
      }
    });

    if (!village) {
      return res.status(404).json({
        success: false,
        message: "Village not found"
      });
    }

    return res.status(200).json({
      success: true,
      data: village
    });
  } catch (error) {
    console.error("Error fetching village:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch village"
    });
  }
});

// PATCH update village information
app.patch(
  "/api/v1/villages/:id",
  authenticate,
  authorize("ADMIN", "EDITOR"),
  async (req, res) => {
    try {
      const idText = req.params.id;
      const id = Number(idText);

      if (
        !/^[1-9]\d*$/.test(idText) ||
        !Number.isSafeInteger(id)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid village ID"
        });
      }

      const allowedFields = [
        "arabicName",
        "englishName",
        "nameOrigin",
        "locationDescription",
        "historicalOverview",
        "latitude",
        "longitude",
        "elevation",
        "landArea"
      ];

      if (
        !req.body ||
        typeof req.body !== "object" ||
        Array.isArray(req.body)
      ) {
        return res.status(400).json({
          success: false,
          message: "A JSON object is required"
        });
      }

      const fields = Object.keys(req.body);

      if (
        fields.length === 0 ||
        fields.some(field => !allowedFields.includes(field))
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid or empty update data"
        });
      }

      const requiredNames = [
        "arabicName",
        "englishName"
      ];

      const optionalTexts = [
        "nameOrigin",
        "locationDescription",
        "historicalOverview"
      ];

      const numericFields = [
        "latitude",
        "longitude",
        "elevation",
        "landArea"
      ];

      const data = {};

      for (const field of fields) {
        const value = req.body[field];

        if (requiredNames.includes(field)) {
          if (
            typeof value !== "string" ||
            !value.trim()
          ) {
            return res.status(400).json({
              success: false,
              message: `Invalid ${field}`
            });
          }

          data[field] = value.trim();
        } else if (optionalTexts.includes(field)) {
          if (
            value !== null &&
            typeof value !== "string"
          ) {
            return res.status(400).json({
              success: false,
              message: `Invalid ${field}`
            });
          }

          data[field] = value;
        } else if (numericFields.includes(field)) {
          if (
            value !== null &&
            (
              typeof value !== "number" ||
              !Number.isFinite(value)
            )
          ) {
            return res.status(400).json({
              success: false,
              message: `Invalid ${field}`
            });
          }

          data[field] = value;
        }
      }

      if (
        (
          data.latitude != null &&
          (data.latitude < -90 || data.latitude > 90)
        ) ||
        (
          data.longitude != null &&
          (data.longitude < -180 || data.longitude > 180)
        ) ||
        (
          data.landArea != null &&
          data.landArea < 0
        )
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid geographic values"
        });
      }

      const existingVillage = await prisma.village.findUnique({
        where: { id }
      });

      if (!existingVillage) {
        return res.status(404).json({
          success: false,
          message: "Village not found"
        });
      }

      const updatedVillage = await prisma.village.update({
        where: { id },
        data,
        include: {
          governorate: true
        }
      });

      return res.status(200).json({
        success: true,
        message: "Village updated successfully",
        data: updatedVillage
      });
    } catch (error) {
      console.error("Error updating village:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to update village"
      });
    }
  }
);

// DELETE a village by ID
app.delete(
  "/api/v1/villages/:id",
  authenticate,
  authorize("ADMIN"),
  async (req, res) => {
    try {
      const idText = req.params.id;
      const id = Number(idText);

      if (
        !/^[1-9]\d*$/.test(idText) ||
        !Number.isSafeInteger(id)
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid village ID"
        });
      }

      const village = await prisma.village.findUnique({
        where: { id }
      });

      if (!village) {
        return res.status(404).json({
          success: false,
          message: "Village not found"
        });
      }

      await prisma.village.delete({
        where: { id }
      });

      return res.status(200).json({
        success: true,
        message: "Village deleted successfully"
      });
    } catch (error) {
      console.error("Error deleting village:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to delete village"
      });
    }
  }
);

// Start the server only when executed directly
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(
      `Qaryati server is running on http://localhost:${PORT}`
    );
  });
}

// Export Express app for automated tests
module.exports = app;