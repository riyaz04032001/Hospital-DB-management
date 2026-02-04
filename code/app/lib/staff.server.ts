import { db } from "~/lib/prisma.server";

export async function getStaff() {
  const staff = await db.staff.findMany();
  return staff;
}

export async function getStaffById(id: string) {
  const staff = await db.staff.findUnique({
    where: { id },
  });
  return staff;
}
