const prisma = require("../src/db");

async function main() {
  const governorate = await prisma.governorate.upsert({
    where: {
      arabicName: "قلقيلية"
    },
    update: {},
    create: {
      arabicName: "قلقيلية",
      englishName: "Qalqilya"
    }
  });

  console.log("Governorate ready:", governorate.englishName);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });