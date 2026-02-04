import {
  IconBuildings,
  IconEyeClosed,
  IconEyeFilled,
  IconLoader,
} from "@tabler/icons-react";
import { useState } from "react";
import { type ActionFunctionArgs, Link, useFetcher } from "react-router";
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
import { createUserSession } from "~/lib/session.server";
import {
  badRequest,
  createPasswordHash,
  safeRedirect,
} from "~/utils/hooks/misc.server";
import { type inferErrors, validateAction } from "~/utils/hooks/validation";
import { Gender, UserRole } from "~/utils/prisma-enums";
import { emailSchema, passwordSchema } from "~/utils/zod.schema";

const RegisterSchema = z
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
    gender: z.nativeEnum(Gender, {
      errorMap: () => ({
        message: "Select a gender",
      }),
    }),
    height: z.string().min(1, "Height is required"),
    weight: z.string().min(1, "Weight is required"),
    role: z
      .nativeEnum(UserRole, {
        errorMap: () => ({
          message: "Select a role",
        }),
      })
      .default(UserRole.PATIENT),
    redirectTo: z.string().trim().default("/"),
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
  fieldErrors: inferErrors<typeof RegisterSchema>;
}

export const action = async ({ request }: ActionFunctionArgs) => {
  const { fieldErrors, fields } = await validateAction(request, RegisterSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors });
  }

  const {
    email,
    password,
    redirectTo,
    firstName,
    lastName,
    streetAddress,
    city,
    state,
    zipCode,
    dob,
    phone,
    gender,
    height,
    weight,
  } = fields;

  const existingUser = await db.patient.count({
    where: { email },
  });

  if (existingUser > 0) {
    return badRequest<ActionData>({
      fieldErrors: {
        email: "Email already exists",
      },
    });
  }

  const insertedUser = await db.patient.create({
    data: {
      email,
      firstName,
      lastName,
      password: await createPasswordHash(password as string),
      role: UserRole.PATIENT,
      streetAddress,
      city,
      state,
      zipCode,
      dob: new Date(dob),
      phone,
      gender,
      height: parseFloat(height),
      weight: parseFloat(weight),
    },
  });

  return createUserSession({
    redirectTo: safeRedirect(redirectTo),
    request,
    role: insertedUser.role,
    userId: insertedUser.id,
  });
};

export default function Register() {
  const [dob, setDob] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const fetcher = useFetcher<ActionData>();

  const isSubmitting = fetcher.state !== "idle";

  return (
    <div className="rounded-lg bg-white p-8 shadow-xl">
      <div className="mb-8 text-center">
        <IconBuildings className="mx-auto h-12 w-12 text-green-500" />
        <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
          Create your account
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          Join our Doctor Management System
        </p>
      </div>

      <fetcher.Form method="post" className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="firstName">First name</Label>
            <Input
              id="firstName"
              name="firstName"
              type="text"
              required
              disabled={isSubmitting}
              className={`${
                fetcher.data?.fieldErrors?.firstName ? "border-destructive" : ""
              }`}
            />

            {fetcher.data?.fieldErrors?.firstName && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data?.fieldErrors?.firstName}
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
              className={`${
                fetcher.data?.fieldErrors?.lastName ? "border-destructive" : ""
              }`}
            />
            {fetcher.data?.fieldErrors?.lastName && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data?.fieldErrors?.lastName}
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
            className={`${
              fetcher.data?.fieldErrors?.email ? "border-destructive" : ""
            }`}
          />
          {fetcher.data?.fieldErrors?.email && (
            <p className="text-xs text-destructive mt-1">
              {fetcher.data?.fieldErrors?.email}
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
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
                className={`${
                  fetcher.data?.fieldErrors?.password
                    ? "border-destructive"
                    : ""
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-3 flex items-center text-gray-500 hover:text-gray-700"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <IconEyeFilled className="h-4 w-4" />
                ) : (
                  <IconEyeClosed className="h-4 w-4" />
                )}
              </button>
            </div>
            {fetcher.data?.fieldErrors?.password && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data?.fieldErrors?.password}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm Password</Label>
            <div className="relative">
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                disabled={isSubmitting}
                className={`${
                  fetcher.data?.fieldErrors?.confirmPassword
                    ? "border-destructive"
                    : ""
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute inset-y-0 right-3 flex items-center text-gray-500 hover:text-gray-700"
                aria-label={
                  showConfirmPassword
                    ? "Hide confirm password"
                    : "Show confirm password"
                }
              >
                {showConfirmPassword ? (
                  <IconEyeFilled className="h-4 w-4" />
                ) : (
                  <IconEyeClosed className="h-4 w-4" />
                )}
              </button>
            </div>
            {fetcher.data?.fieldErrors?.confirmPassword && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data?.fieldErrors?.confirmPassword}
              </p>
            )}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="phone">Phone number</Label>
            <Input
              id="phone"
              name="phone"
              type="tel"
              className={`${
                fetcher.data?.fieldErrors?.phone ? "border-destructive" : ""
              }`}
              disabled={isSubmitting}
            />
            {fetcher.data?.fieldErrors?.phone && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data?.fieldErrors?.phone}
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
                className={`w-full ${
                  fetcher.data?.fieldErrors?.gender ? "border-destructive" : ""
                }`}
              >
                <SelectValue placeholder="Select a gender" />
              </SelectTrigger>
              <SelectContent>
                {Object.values(Gender).map((gender) => (
                  <SelectItem key={gender} value={gender}>
                    {gender.charAt(0).toUpperCase() +
                      gender.slice(1).toLowerCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {fetcher.data?.fieldErrors?.gender && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data?.fieldErrors?.gender}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="streetAddress">Street address</Label>
          <Input
            id="streetAddress"
            name="streetAddress"
            type="text"
            className={`${
              fetcher.data?.fieldErrors?.streetAddress
                ? "border-destructive"
                : ""
            }`}
            disabled={isSubmitting}
          />
          {fetcher.data?.fieldErrors?.streetAddress && (
            <p className="text-xs text-destructive mt-1">
              {fetcher.data?.fieldErrors?.streetAddress}
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="city">City</Label>
            <Input
              id="city"
              name="city"
              type="text"
              className={`${
                fetcher.data?.fieldErrors?.city ? "border-destructive" : ""
              }`}
              disabled={isSubmitting}
            />
            {fetcher.data?.fieldErrors?.city && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data?.fieldErrors?.city}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="state">State</Label>
            <Input
              id="state"
              name="state"
              type="text"
              className={`${
                fetcher.data?.fieldErrors?.state ? "border-destructive" : ""
              }`}
              disabled={isSubmitting}
            />
            {fetcher.data?.fieldErrors?.state && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data?.fieldErrors?.state}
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
              className={`${
                fetcher.data?.fieldErrors?.zipCode ? "border-destructive" : ""
              }`}
              disabled={isSubmitting}
            />
            {fetcher.data?.fieldErrors?.zipCode && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data?.fieldErrors?.zipCode}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="dob">Date of birth</Label>
          <Input
            id="dob"
            name="dob"
            type="date"
            value={dob}
            onChange={(e) => setDob(e.target.value)}
            className="w-full [color-scheme:light] text-foreground [&::-webkit-calendar-picker-indicator]:opacity-100 [&::-webkit-calendar-picker-indicator]:text-foreground"
            disabled={isSubmitting}
          />
          {fetcher.data?.fieldErrors?.dob && (
            <p className="text-xs text-destructive mt-1">
              {fetcher.data?.fieldErrors?.dob}
            </p>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="height">Height (cm)</Label>
            <Input
              id="height"
              name="height"
              type="number"
              step="0.1"
              className={`${
                fetcher.data?.fieldErrors?.height ? "border-destructive" : ""
              }`}
              disabled={isSubmitting}
            />
            {fetcher.data?.fieldErrors?.height && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data?.fieldErrors?.height}
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="weight">Weight (kg)</Label>
            <Input
              id="weight"
              name="weight"
              type="number"
              step="0.1"
              className={`${
                fetcher.data?.fieldErrors?.weight ? "border-destructive" : ""
              }`}
              disabled={isSubmitting}
            />
            {fetcher.data?.fieldErrors?.weight && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data?.fieldErrors?.weight}
              </p>
            )}
          </div>
        </div>

        <Button
          type="submit"
          className="w-full rounded-md bg-green-500 px-4 py-2 text-white transition duration-150 ease-in-out hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <IconLoader className="h-4 w-4 animate-spin" />
          ) : (
            "Create account"
          )}
        </Button>
      </fetcher.Form>

      <p className="mt-8 text-center text-sm text-gray-600">
        Already have an account?{" "}
        <Link
          to="/login"
          className="font-medium text-green-600 hover:text-green-500"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
