import type { Admin, Doctor, Staff, Patient } from "@prisma/client";
import bcrypt from "bcryptjs";

import { db } from "~/lib/prisma.server";
import { UserRole } from "~/utils/prisma-enums";

type AnyUser = Admin | Doctor | Staff | Patient;

type AdminReturn = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
  dob: Date;
  role: typeof UserRole.ADMIN;
};

type DoctorReturn = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
  dob: Date;
  role: typeof UserRole.DOCTOR;
};

type StaffReturn = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
  dob: Date;
  role: typeof UserRole.STAFF;
};

type PatientReturn = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string;
  streetAddress: string;
  city: string;
  state: string;
  zipCode: string;
  dob: Date;
  role: typeof UserRole.PATIENT;
};

export type UserReturn =
  | AdminReturn
  | DoctorReturn
  | StaffReturn
  | PatientReturn;

export async function getUserById(
  id: AnyUser["id"]
): Promise<UserReturn | null> {
  const [admin, doctor, staff, patient] = await Promise.all([
    db.admin.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        streetAddress: true,
        city: true,
        state: true,
        zipCode: true,
        dob: true,
        role: true,
      },
    }),
    db.doctor.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        streetAddress: true,
        city: true,
        state: true,
        zipCode: true,
        dob: true,
        role: true,
      },
    }),
    db.staff.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        streetAddress: true,
        city: true,
        state: true,
        zipCode: true,
        dob: true,
        role: true,
      },
    }),
    db.patient.findUnique({
      where: { id },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        streetAddress: true,
        city: true,
        state: true,
        zipCode: true,
        dob: true,
        role: true,
      },
    }),
  ]);

  if (admin) {
    return {
      ...admin,
      role: UserRole.ADMIN,
    } as AdminReturn;
  }

  if (doctor) {
    return {
      ...doctor,
      role: UserRole.DOCTOR,
    } as DoctorReturn;
  }

  if (staff) {
    return {
      ...staff,
      role: UserRole.STAFF,
    } as StaffReturn;
  }

  if (patient) {
    return {
      ...patient,
      role: UserRole.PATIENT,
    } as PatientReturn;
  }

  return null;
}

export async function verifyLogin(
  email: string,
  password: string
): Promise<UserReturn | null> {
  const [admin, doctor, staff, patient] = await Promise.all([
    db.admin.findUnique({ where: { email } }),
    db.doctor.findUnique({ where: { email } }),
    db.staff.findUnique({ where: { email } }),
    db.patient.findUnique({ where: { email } }),
  ]);

  if (admin && (await bcrypt.compare(password, admin.password))) {
    const { password: _password, ...rest } = admin;
    return { ...rest, role: UserRole.ADMIN } as AdminReturn;
  }

  if (doctor && (await bcrypt.compare(password, doctor.password))) {
    const { password: _password, ...rest } = doctor;
    return { ...rest, role: UserRole.DOCTOR } as DoctorReturn;
  }

  if (staff && (await bcrypt.compare(password, staff.password))) {
    const { password: _password, ...rest } = staff;
    return { ...rest, role: UserRole.STAFF } as StaffReturn;
  }

  if (patient && (await bcrypt.compare(password, patient.password))) {
    const { password: _password, ...rest } = patient;
    return { ...rest, role: UserRole.PATIENT } as PatientReturn;
  }

  return null;
}
