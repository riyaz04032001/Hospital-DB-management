import { type ActionFunctionArgs, data } from "react-router";
import { z } from "zod";
import { db } from "~/lib/prisma.server";
import { getUserId } from "~/lib/session.server";
import { badRequest, createPasswordHash } from "~/utils/hooks/misc.server";
import { type inferErrors, validateAction } from "~/utils/hooks/validation";
import { UserRole } from "~/utils/prisma-enums";

const ResetPasswordSchema = z
  .object({
    password: z
      .string()
      .trim()
      .min(8, "Password must be at least 8 characters"),
    confirmPassword: z
      .string()
      .trim()
      .min(8, "Password must be at least 8 characters"),
    userType: z.enum([UserRole.DOCTOR, UserRole.STAFF]),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      return ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Passwords do not match",
        path: ["confirmPassword", "password"],
      });
    }
  });

interface ActionData {
  fieldErrors?: inferErrors<typeof ResetPasswordSchema>;
  success?: boolean;
}

export const action = async ({ request }: ActionFunctionArgs) => {
  const userId = await getUserId(request);
  const { fieldErrors, fields } = await validateAction(
    request,
    ResetPasswordSchema
  );

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors });
  }

  const { password, userType } = fields;

  if (userType === UserRole.DOCTOR) {
    await db.doctor.update({
      where: {
        id: userId,
      },
      data: {
        hasResetPassword: true,
        password: await createPasswordHash(password),
      },
    });
  } else if (userType === UserRole.STAFF) {
    await db.staff.update({
      where: {
        id: userId,
      },
      data: {
        hasResetPassword: true,
        password: await createPasswordHash(password),
      },
    });
  }

  return data({
    success: true,
  });
};
