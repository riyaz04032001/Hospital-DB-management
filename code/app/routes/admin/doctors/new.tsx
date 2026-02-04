import {
  IconArrowLeft,
  IconEyeClosed,
  IconEyeFilled,
  IconLoader,
} from "@tabler/icons-react";
import { useState } from "react";
import type { ActionFunctionArgs } from "react-router";
import { Link, useFetcher } from "react-router";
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
import { db } from "~/lib/prisma.server";
import { badRequest, createPasswordHash } from "~/utils/hooks/misc.server";
import { type inferErrors, validateAction } from "~/utils/hooks/validation";
import { Gender, UserRole } from "~/utils/prisma-enums";
import { emailSchema, passwordSchema } from "~/utils/zod.schema";

const DoctorSchema = z
  .object({
    firstName: z.string().trim().min(1, "First name is required"),
    lastName: z.string().trim().min(1, "Last name is required"),
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: passwordSchema,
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
  fieldErrors?: inferErrors<typeof DoctorSchema>;
  success: boolean;
}

export const action = async ({ request }: ActionFunctionArgs) => {
  const { fieldErrors, fields } = await validateAction(request, DoctorSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors, success: false });
  }

  const {
    email,
    password,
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
    where: { email },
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
    where: { ssn },
  });

  if (existingSSN) {
    return badRequest<ActionData>({
      fieldErrors: {
        ssn: "A Doctor with this SSN already exists",
      },
      success: false,
    });
  }

  await db.doctor.create({
    data: {
      email,
      firstName,
      lastName,
      password: await createPasswordHash(password),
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
    message: "Doctor created successfully",
  });
};

export default function NewDoctor() {
  const [dob, setDob] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const fetcher = useFetcher<ActionData>();
  const isSubmitting = fetcher.state !== "idle";

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-emerald-700">Add New Doctor</h1>
        <Button variant="outline" asChild>
          <Link to="/admin/doctors" className="flex items-center gap-1">
            <IconArrowLeft className="h-4 w-4" />
            <span>Back to Doctors</span>
          </Link>
        </Button>
      </div>

      <div className="rounded-lg border bg-white p-6 shadow-sm">
        <fetcher.Form method="post" className="space-y-6">
          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="firstName">First name</Label>
              <Input
                id="firstName"
                name="firstName"
                type="text"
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

          <div className="grid gap-6 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  disabled={isSubmitting}
                  className={
                    fetcher.data?.fieldErrors?.password
                      ? "border-destructive pr-10"
                      : "pr-10"
                  }
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  {showPassword ? (
                    <IconEyeClosed className="h-4 w-4 text-gray-500" />
                  ) : (
                    <IconEyeFilled className="h-4 w-4 text-gray-500" />
                  )}
                  <span className="sr-only">
                    {showPassword ? "Hide password" : "Show password"}
                  </span>
                </button>
              </div>
              {fetcher.data?.fieldErrors?.password && (
                <p className="text-xs text-destructive mt-1">
                  {fetcher.data.fieldErrors.password}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm password</Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  disabled={isSubmitting}
                  className={
                    fetcher.data?.fieldErrors?.confirmPassword
                      ? "border-destructive pr-10"
                      : "pr-10"
                  }
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  {showConfirmPassword ? (
                    <IconEyeClosed className="h-4 w-4 text-gray-500" />
                  ) : (
                    <IconEyeFilled className="h-4 w-4 text-gray-500" />
                  )}
                  <span className="sr-only">
                    {showConfirmPassword ? "Hide password" : "Show password"}
                  </span>
                </button>
              </div>
              {fetcher.data?.fieldErrors?.confirmPassword && (
                <p className="text-xs text-destructive mt-1">
                  {fetcher.data.fieldErrors.confirmPassword}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="phone">Phone number</Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              required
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
              required
              maxLength={9}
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
              defaultValue={Gender.MALE}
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
                <SelectItem value={Gender.MALE}>Male</SelectItem>
                <SelectItem value={Gender.FEMALE}>Female</SelectItem>
                <SelectItem value={Gender.OTHER}>Other</SelectItem>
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
              required
              maxLength={5}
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
              value={dob}
              onChange={(e) => setDob(e.target.value)}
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
                  Creating...
                </>
              ) : (
                "Create Doctor"
              )}
            </Button>
          </div>
        </fetcher.Form>
      </div>
    </div>
  );
}
