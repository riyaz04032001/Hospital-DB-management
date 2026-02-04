import { useRouteLoaderData, useSubmit } from "react-router";
import { UserRole } from "~/utils/prisma-enums";

export function useUser() {
  const { user } = useRouteLoaderData("root");

  if (!user) {
    throw new Error("No user found");
  }

  return user;
}

export const useAuth = () => {
  const submit = useSubmit();
  const user = useUser();

  const isPatient = user.role === UserRole.PATIENT;
  const isDoctor = user.role === UserRole.DOCTOR;
  const isStaff = user.role === UserRole.STAFF;
  const isAdmin = user.role === UserRole.ADMIN;

  const signOut = () => {
    return submit(null, {
      action: "/logout",
      method: "POST",
      navigate: false,
    });
  };

  const name =
    "firstName" in user && "lastName" in user
      ? `${user.firstName} ${user.lastName}`
      : user.name || "";

  return {
    isPatient,
    isDoctor,
    isStaff,
    isAdmin,
    signOut,
    user: {
      ...user,
      name,
    },
  };
};
