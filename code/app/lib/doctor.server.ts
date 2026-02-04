import { db } from "~/lib/prisma.server";

export async function getDoctors() {
  const doctors = await db.doctor.findMany();
  // Ensure dates are properly serialized
  return doctors.map((doctor) => ({
    ...doctor,
    // Convert Date objects to ISO strings for proper serialization
    dob: doctor.dob instanceof Date ? doctor.dob : new Date(doctor.dob),
  }));
}

export async function getDoctorById(id: string) {
  const doctor = await db.doctor.findUnique({
    where: { id },
  });
  return doctor;
}

export async function getPrimaryDoctor() {
  const doctor = await db.doctor.findFirst({
    where: { isPrimary: true },
  });
  return doctor;
}
