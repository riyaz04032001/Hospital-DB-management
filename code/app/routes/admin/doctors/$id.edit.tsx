import type { Route } from ".react-router/types/app/routes/admin/doctors/+types/$id.edit";
import { IconArrowLeft, IconLoader } from "@tabler/icons-react";
import { useState } from "react";
import type { ActionFunctionArgs, LoaderFunctionArgs } from "react-router";
import { Link, data, redirect, useFetcher } from "react-router";
import { redirectWithToast } from "remix-toast";
import { z } from "zod";

import { Button } from "~/components/ui/button";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { getDoctorById } from "~/lib/doctor.server";
import { db } from "~/lib/prisma.server";
import { formatDateForInput } from "~/utils/hooks/misc";
import { badRequest } from "~/utils/hooks/misc.server";
import { type inferErrors, validateAction } from "~/utils/hooks/validation";
import { Gender, UserRole } from "~/utils/prisma-enums";
import { emailSchema } from "~/utils/zod.schema";

const EditDoctorSchema = z.object({
  id: z.string().min(1, "Doctor ID is required"),
  firstName: z.string().trim().min(1, "First name is required"),
  lastName: z.string().trim().min(1, "Last name is required"),
  email: emailSchema,
  phone: z.string().min(1, "Phone number is required"),
  streetAddress: z.string().min(1, "Street address is required"),
  city: z.string().min(1, "City is required"),
  state: z.string().min(1, "State is required"),
  zipCode: z.string().min(1, "Zip code is required"),
  dob: z.string().min(1, "Date of birth is required"),
  ssn: z.string().min(1, "SSN is required"),
  gender: z.nativeEnum(Gender, {
    errorMap: () => ({
      message: "Select a gender",
    }),
  }),
});

export const loader = async ({ params }: LoaderFunctionArgs) => {
  if (!params.id) {
    return redirect("/admin/doctors");
  }

  const doctorToUpdate = await getDoctorById(params.id);

  if (!doctorToUpdate) {
    return redirect("/admin/doctors");
  }

  return data({ doctorToUpdate });
};

interface ActionData {
  fieldErrors?: inferErrors<typeof EditDoctorSchema>;
  success: boolean;
}

export const action = async ({ request }: ActionFunctionArgs) => {
  const { fieldErrors, fields } = await validateAction(
    request,
    EditDoctorSchema
  );

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors, success: false });
  }

  const {
    id,
    email,
    firstName,
    lastName,
    streetAddress,
    city,
    state,
    zipCode,
    dob,
    phone,
    gender,
    ssn,
  } = fields;

  const existingDoctor = await db.doctor.findUnique({
    where: { email, NOT: { id } },
  });

  if (existingDoctor) {
    return badRequest<ActionData>({
      fieldErrors: {
        email: "A Doctor with this email already exists",
      },
      success: false,
    });
  }

  const existingSSN = await db.doctor.findUnique({
    where: { ssn, NOT: { id } },
  });

  if (existingSSN) {
    return badRequest<ActionData>({
      fieldErrors: {
        ssn: "A Doctor with this SSN already exists",
      },
      success: false,
    });
  }

  await db.doctor.update({
    where: { id },
    data: {
      email,
      firstName,
      lastName,
      role: UserRole.DOCTOR,
      streetAddress,
      city,
      state,
      zipCode,
      dob: new Date(dob),
      phone,
      gender: gender as Gender,
      ssn,
    },
  });

  return redirectWithToast("/admin/doctors", {
    type: "success",
    message: "Doctor updated successfully",
  });
};

export default function EditDoctor({ loaderData }: Route.ComponentProps) {
  const { doctorToUpdate } = loaderData;
  const [dob, setDob] = useState<Date>(new Date(doctorToUpdate.dob));

  const fetcher = useFetcher<ActionData>();
  const isSubmitting = fetcher.state !== "idle";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-emerald-700">Edit Doctor</h1>
        <Button variant="outline" asChild>
          <Link to="/admin/doctors" className="flex items-center gap-1">
            <IconArrowLeft className="h-4 w-4" />
            <span>Back to Doctors</span>
          </Link>
        </Button>
      </div>

      <div className="rounded-lg border bg-white p-6 shadow-sm">
        <fetcher.Form method="post" className="space-y-6">
          <input type="hidden" name="id" value={doctorToUpdate.id} />
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="firstName">First name</Label>
              <Input
                id="firstName"
                name="firstName"
                type="text"
                defaultValue={doctorToUpdate.firstName}
                required
                disabled={isSubmitting}
                className={
                  fetcher.data?.fieldErrors?.firstName
                    ? "border-destructive"
                    : ""
                }
              />
              {fetcher.data?.fieldErrors?.firstName && (
                <p className="text-xs text-destructive mt-1">
                  {fetcher.data.fieldErrors.firstName}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="lastName">Last name</Label>
              <Input
                id="lastName"
                name="lastName"
                type="text"
                defaultValue={doctorToUpdate.lastName}
                required
                disabled={isSubmitting}
                className={
                  fetcher.data?.fieldErrors?.lastName
                    ? "border-destructive"
                    : ""
                }
              />
              {fetcher.data?.fieldErrors?.lastName && (
                <p className="text-xs text-destructive mt-1">
                  {fetcher.data.fieldErrors.lastName}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email address</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              defaultValue={doctorToUpdate.email}
              disabled={isSubmitting}
              className={
                fetcher.data?.fieldErrors?.email ? "border-destructive" : ""
              }
            />
            {fetcher.data?.fieldErrors?.email && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data.fieldErrors.email}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone number</Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              required
              defaultValue={doctorToUpdate.phone}
              disabled={isSubmitting}
              className={
                fetcher.data?.fieldErrors?.phone ? "border-destructive" : ""
              }
            />
            {fetcher.data?.fieldErrors?.phone && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data.fieldErrors.phone}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="ssn">SSN</Label>
            <Input
              id="ssn"
              name="ssn"
              type="text"
              maxLength={9}
              required
              defaultValue={doctorToUpdate.ssn}
              disabled={isSubmitting}
              className={
                fetcher.data?.fieldErrors?.ssn ? "border-destructive" : ""
              }
            />
            {fetcher.data?.fieldErrors?.ssn && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data.fieldErrors.ssn}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="gender">Gender</Label>
            <Select
              name="gender"
              defaultValue={doctorToUpdate.gender}
              disabled={isSubmitting}
            >
              <SelectTrigger
                id="gender"
                className={
                  fetcher.data?.fieldErrors?.gender ? "border-destructive" : ""
                }
              >
                <SelectValue placeholder="Select gender" />
              </SelectTrigger>
              <SelectContent>
                {Object.values(Gender).map((gender) => (
                  <SelectItem key={gender} value={gender}>
                    {gender.charAt(0).toUpperCase() + gender.slice(1)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fetcher.data?.fieldErrors?.gender && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data.fieldErrors.gender}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="streetAddress">Street address</Label>
            <Input
              id="streetAddress"
              name="streetAddress"
              type="text"
              required
              defaultValue={doctorToUpdate.streetAddress}
              disabled={isSubmitting}
              className={
                fetcher.data?.fieldErrors?.streetAddress
                  ? "border-destructive"
                  : ""
              }
            />
            {fetcher.data?.fieldErrors?.streetAddress && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data.fieldErrors.streetAddress}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="city">City</Label>
            <Input
              id="city"
              name="city"
              type="text"
              required
              defaultValue={doctorToUpdate.city}
              disabled={isSubmitting}
              className={
                fetcher.data?.fieldErrors?.city ? "border-destructive" : ""
              }
            />
            {fetcher.data?.fieldErrors?.city && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data.fieldErrors.city}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="state">State</Label>
            <Input
              id="state"
              name="state"
              type="text"
              required
              defaultValue={doctorToUpdate.state}
              disabled={isSubmitting}
              className={
                fetcher.data?.fieldErrors?.state ? "border-destructive" : ""
              }
            />
            {fetcher.data?.fieldErrors?.state && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data.fieldErrors.state}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="zipCode">Zip code</Label>
            <Input
              id="zipCode"
              name="zipCode"
              type="text"
              maxLength={5}
              required
              defaultValue={doctorToUpdate.zipCode}
              disabled={isSubmitting}
              className={
                fetcher.data?.fieldErrors?.zipCode ? "border-destructive" : ""
              }
            />
            {fetcher.data?.fieldErrors?.zipCode && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data.fieldErrors.zipCode}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="dob">Date of birth</Label>
            <Input
              id="dob"
              name="dob"
              type="date"
              defaultValue={formatDateForInput(dob.toISOString())}
              onChange={(e) => setDob(new Date(e.target.value))}
              required
              disabled={isSubmitting}
              className={`${
                fetcher.data?.fieldErrors?.dob ? "border-destructive" : ""
              } w-full [color-scheme:light] text-foreground [&::-webkit-calendar-picker-indicator]:opacity-100 [&::-webkit-calendar-picker-indicator]:text-foreground`}
            />
            {fetcher.data?.fieldErrors?.dob && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data.fieldErrors.dob}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-4">
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              asChild
            >
              <Link to="/admin/doctors">Cancel</Link>
            </Button>
            <Button
              type="submit"
              className="bg-emerald-600 hover:bg-emerald-700"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <IconLoader className="mr-2 h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                "Update Doctor"
              )}
            </Button>
          </div>
        </fetcher.Form>
      </div>
    </div>
  );
}
