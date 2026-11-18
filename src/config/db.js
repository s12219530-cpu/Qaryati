import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";


const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is missing from .env");
}

const databaseUrl = new URL(connectionString);



if (!databaseUrl.password) {
  throw new Error("Database password is missing from DATABASE_URL");
}

const adapter = new PrismaPg({
  connectionString,
});

const prisma = new PrismaClient({
    adapter,
    log:
      process.env.NODE_ENV === "DEV"
        ? ["query","error","warn"]
        : ["error"],
})



const connectDB = async () => {

    try{
      await prisma.$connect();
      console.log("DB connected successfully.")
    } catch(error) {
      console.error(`failed to connect. error is ${error.message}`)
      process.exit(1);
    }
};

const disconnectDB = async () => {
    await prisma.$disconnect();
};


/**
 * Runs `work(tx)` in one database transaction: everything inside commits
 * together or rolls back together (e.g. a write and its audit entry).
 */
const withTransaction = (work) => prisma.$transaction(work);

export { prisma, connectDB, disconnectDB, withTransaction };
