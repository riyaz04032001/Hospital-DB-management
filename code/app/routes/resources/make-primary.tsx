import { type ActionFunctionArgs } from "react-router";
import { redirectWithSuccess } from "remix-toast";
import { z } from "zod";
import { db } from "~/lib/prisma.server";
import { badRequest } from "~/utils/hooks/misc.server";
import { type inferErrors, validateAction } from "~/utils/hooks/validation";

const MakePrimarySchema = z.object({
  doctorId: z.string().min(1, "Doctor ID is required"),
});

interface ActionData {
  fieldErrors?: inferErrors<typeof MakePrimarySchema>;
  success?: boolean;
}

export const action = async ({ request }: ActionFunctionArgs) => {
  const { fieldErrors, fields } = await validateAction(
    request,
    MakePrimarySchema
  );

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors });
  }

  const { doctorId } = fields;

  // First, unset the current primary doctor
  await db.doctor.updateMany({
    where: {
      isPrimary: true,
    },
    data: {
      isPrimary: false,
    },
  });

  // Then set the new primary doctor
  await db.doctor.update({
    where: {
      id: doctorId,
    },
    data: {
      isPrimary: true,
    },
  });

  return redirectWithSuccess(
    "/admin/doctors",
    "Primary doctor updated successfully"
  );
};
