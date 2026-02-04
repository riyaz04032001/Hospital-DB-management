import { PrismaClient } from "@prisma/client";
import { createPasswordHash } from "~/utils/hooks/misc.server";
import { UserRole, Gender, Day } from "~/utils/prisma-enums";

const db = new PrismaClient();

async function cleanup() {
  console.time("🧹 Cleaned up the database....");

  try {
    // Delete in the correct order to respect foreign key constraints
    await db.payment.deleteMany();
    await db.appointment.deleteMany();
    await db.patientSlots.deleteMany();
    await db.patient.deleteMany();
    await db.staff.deleteMany();
    await db.doctor.deleteMany();
    await db.admin.deleteMany();

    console.timeEnd("🧹 Cleaned up the database....");
  } catch (error) {
    console.error("🚨 Error cleaning up the database: ", error);
    throw error;
  }
}

async function seed() {
  console.time("Seeding the database....");

  try {
    await cleanup();

    console.time("🌱 Seeded the database...");

    // Create common password for all users
    const hashedPassword = await createPasswordHash("password");

    // Create Admin
    await db.admin.create({
      data: {
        firstName: "John",
        lastName: "Admin",
        streetAddress: "123 Admin Street",
        city: "City",
        state: "State",
        zipCode: "12345",
        dob: new Date("1985-05-15"),
        phone: "123-456-7890",
        gender: Gender.MALE,
        email: "admin@hospital.com",
        password: hashedPassword,
        role: UserRole.ADMIN,
      },
    });

    console.log("✅ Admin created");

    // Create Doctors
    const doctor1 = await db.doctor.create({
      data: {
        firstName: "Sarah",
        lastName: "Johnson",
        streetAddress: "456 Doctor Avenue",
        city: "City",
        state: "State",
        zipCode: "12345",
        dob: new Date("1980-03-25"),
        phone: "234-567-8901",
        gender: Gender.FEMALE,
        ssn: "1234567890",
        email: "sarah.johnson@hospital.com",
        password: hashedPassword,
        role: UserRole.DOCTOR,
        isPrimary: true,
      },
    });

    const doctor2 = await db.doctor.create({
      data: {
        firstName: "Michael",
        lastName: "Chen",
        streetAddress: "789 Medical Drive",
        city: "City",
        state: "State",
        zipCode: "12345",
        dob: new Date("1975-11-10"),
        ssn: "0987654321",
        phone: "345-678-9012",
        gender: Gender.MALE,
        email: "michael.chen@hospital.com",
        password: hashedPassword,
        role: UserRole.DOCTOR,
      },
    });

    console.log("✅ Doctors created");

    // Create Staff
    await db.staff.create({
      data: {
        firstName: "Emily",
        lastName: "Rodriguez",
        email: "emily.rodriguez@hospital.com",
        password: hashedPassword,
        streetAddress: "321 Staff Road",
        city: "City",
        state: "State",
        zipCode: "12345",
        dob: new Date("1990-07-20"),
        ssn: "1234567890",
        phone: "456-789-0123",
        role: UserRole.STAFF,
        gender: Gender.FEMALE,
      },
    });

    await db.staff.create({
      data: {
        firstName: "Robert",
        lastName: "Taylor",
        email: "robert.taylor@hospital.com",
        password: hashedPassword,
        streetAddress: "654 Reception Blvd",
        city: "City",
        state: "State",
        zipCode: "12345",
        dob: new Date("1988-09-15"),
        ssn: "9876543210",
        phone: "567-890-1234",
        role: UserRole.STAFF,
        gender: Gender.MALE,
      },
    });

    console.log("✅ Staff created");

    // Create Patients
    await db.patient.create({
      data: {
        firstName: "David",
        lastName: "Smith",
        streetAddress: "987 Patient Lane",
        city: "City",
        state: "State",
        zipCode: "12345",
        dob: new Date("1992-04-12"),
        phone: "678-901-2345",
        gender: Gender.MALE,
        height: 180.5,
        weight: 75.2,
        email: "david.smith@email.com",
        password: hashedPassword,
        role: UserRole.PATIENT,
      },
    });

    await db.patient.create({
      data: {
        firstName: "Jessica",
        lastName: "Brown",
        streetAddress: "876 Health Street",
        city: "City",
        state: "State",
        zipCode: "12345",
        dob: new Date("1985-12-30"),
        phone: "789-012-3456",
        gender: Gender.FEMALE,
        height: 165.3,
        weight: 62.5,
        email: "jessica.brown@email.com",
        password: hashedPassword,
        role: UserRole.PATIENT,
      },
    });

    await db.patient.create({
      data: {
        firstName: "James",
        lastName: "Wilson",
        streetAddress: "543 Wellness Ave",
        city: "City",
        state: "State",
        zipCode: "12345",
        dob: new Date("1970-08-22"),
        phone: "890-123-4567",
        gender: Gender.MALE,
        height: 175.0,
        weight: 82.7,
        email: "james.wilson@email.com",
        password: hashedPassword,
        role: UserRole.PATIENT,
      },
    });

    console.log("✅ Patients created");

    // Create Doctor Availability and Patient Slots
    const days = [
      Day.MONDAY,
      Day.TUESDAY,
      Day.WEDNESDAY,
      Day.THURSDAY,
      Day.FRIDAY,
      Day.SATURDAY,
      Day.SUNDAY,
    ];

    const doctors = [doctor1, doctor2];

    // Standard reference date (2023-01-01) for consistent time storage
    const referenceDate = new Date("2023-01-01T00:00:00Z");

    // Create availability ranges and slots for each doctor
    for (const doctor of doctors) {
      for (const day of days) {
        // Create availability range (10:00 AM to 12:00 PM)
        const availabilityStartTime = new Date(referenceDate);
        availabilityStartTime.setHours(10, 0, 0, 0);

        const availabilityEndTime = new Date(referenceDate);
        availabilityEndTime.setHours(12, 0, 0, 0);

        const availability = await db.doctorAvailability.create({
          data: {
            day,
            startTime: availabilityStartTime,
            endTime: availabilityEndTime,
            doctorId: doctor.id,
          },
        });

        // Create 20-minute slots within the availability range
        const totalMinutes = 120; // 2 hours (12:00 - 10:00)
        const slotDuration = 20; // 20 minutes per slot
        const numberOfSlots = totalMinutes / slotDuration;

        for (let i = 0; i < numberOfSlots; i++) {
          const slotStartTime = new Date(referenceDate);
          slotStartTime.setHours(10, i * slotDuration, 0, 0);

          const slotEndTime = new Date(referenceDate);
          slotEndTime.setHours(10, (i + 1) * slotDuration, 0, 0);

          await db.patientSlots.create({
            data: {
              day,
              startTime: slotStartTime,
              endTime: slotEndTime,
              doctorId: doctor.id,
              availabilityId: availability.id,
            },
          });
        }
      }
    }

    console.log("✅ Doctor availability and patient slots created");

    console.timeEnd("🌱 Seeded the database...");
  } catch (error) {
    console.error("🚨 Error seeding the database: ", error);
    throw error;
  }
}

seed()
  .then(() => {
    console.log("🚀 Database seeding complete!");
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
    process.exit(0);
  });
