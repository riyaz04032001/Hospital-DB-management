import { db } from "~/lib/prisma.server";

export async function getPatients() {
  const patients = await db.patient.findMany();
  return patients;
}
