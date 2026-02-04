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
import { Checkbox } from "~/components/ui/checkbox";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "~/components/ui/select";
import { verifyLogin } from "~/lib/auth.server";
import { createUserSession } from "~/lib/session.server";
import { badRequest, safeRedirect } from "~/utils/hooks/misc.server";
import { type inferErrors, validateAction } from "~/utils/hooks/validation";
import { UserRole } from "~/utils/prisma-enums";
import { emailSchema, passwordSchema } from "~/utils/zod.schema";

const LoginSchema = z.object({
  role: z.nativeEnum(UserRole),
  email: emailSchema,
  password: passwordSchema,
  redirectTo: z.string().trim().default("/"),
  remember: z.enum(["on"]).optional(),
});

interface ActionData {
  fieldErrors?: inferErrors<typeof LoginSchema>;
  success: boolean;
}

export type SearchParams = {
  redirectTo?: string;
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { fieldErrors, fields } = await validateAction(request, LoginSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors, success: false });
  }

  const { email, password, redirectTo, remember } = fields;

  const user = await verifyLogin(email, password);
  if (!user) {
    return badRequest<ActionData>({
      fieldErrors: {
        password: "Invalid username or password",
      },
      success: false,
    });
  }

  return createUserSession({
    redirectTo: safeRedirect(redirectTo),
    remember: remember === "on" ? true : false,
    request,
    role: user.role,
    userId: user.id,
  });
};

export default function Login() {
  const [showPassword, setShowPassword] = useState(false);

  const fetcher = useFetcher<ActionData>();

  const isSubmitting = fetcher.state !== "idle";

  return (
    <div className="rounded-lg bg-white p-8 shadow-xl">
      <div className="mb-8 text-center">
        <IconBuildings className="mx-auto h-12 w-12 text-green-500" />
        <h2 className="mt-6 text-3xl font-extrabold text-gray-900">
          Welcome to Doctor Management System
        </h2>
        <p className="mt-2 text-sm text-gray-600">
          Your Personalized Doctor Management System
        </p>
      </div>

      <fetcher.Form method="post" className="space-y-6">
        <div className="space-y-2">
          <Label htmlFor="role">Role</Label>
          <Select name="role" required disabled={isSubmitting}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Select a role" />
            </SelectTrigger>
            <SelectContent>
              {Object.values(UserRole).map((role) => (
                <SelectItem key={role} value={role}>
                  {role}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {fetcher.data?.fieldErrors?.role && (
            <p className="mt-2 text-sm text-red-600">
              {fetcher.data.fieldErrors.role}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            disabled={isSubmitting}
          />
          {fetcher.data?.fieldErrors?.email && (
            <p className="mt-2 text-sm text-red-600">
              {fetcher.data.fieldErrors.email}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <div className="relative">
            <Input
              id="password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              disabled={isSubmitting}
            />
            <button
              type="button"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? (
                <IconEyeFilled className="h-4 w-4" />
              ) : (
                <IconEyeClosed className="h-4 w-4" />
              )}
            </button>
          </div>
          {fetcher.data?.fieldErrors?.password && (
            <p className="mt-2 text-sm text-red-600">
              {fetcher.data.fieldErrors.password}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <Checkbox
              id="remember"
              name="remember"
              className="h-4 w-4 rounded border-gray-300 text-green-600 focus:ring-green-500"
            />
            <Label
              htmlFor="remember"
              className="ml-2 block text-sm text-gray-900"
            >
              Remember me
            </Label>
          </div>
        </div>

        <div>
          <Button
            type="submit"
            className="w-full rounded-md bg-green-500 px-4 py-2 text-white transition duration-150 ease-in-out hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <div className="flex items-center justify-center">
                <IconLoader className="h-4 w-4 animate-spin" />
              </div>
            ) : (
              "Sign in"
            )}
          </Button>
        </div>
      </fetcher.Form>

      <p className="mt-8 text-center text-sm text-gray-600">
        Don't have an account?{" "}
        <Link
          to="/register"
          className="font-medium text-green-600 hover:text-green-500"
        >
          Start your journey today
        </Link>
      </p>
    </div>
  );
}
