import type { Route } from ".react-router/types/app/routes/doctor/+types/layout";
import {
  IconBuildings,
  IconCalendar,
  IconEyeClosed,
  IconEyeFilled,
  IconLogout2,
} from "@tabler/icons-react";
import {
  type LoaderFunctionArgs,
  NavLink,
  Outlet,
  data,
  useFetcher,
} from "react-router";
import { Avatar, AvatarFallback } from "~/components/ui/avatar";
import { Button } from "~/components/ui/button";
import { db } from "~/lib/prisma.server";
import { requireUserId, validateUserRole } from "~/lib/session.server";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { useAuth } from "~/utils/hooks/use-auth";
import { UserRole } from "~/utils/prisma-enums";
import { useState } from "react";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const userId = await requireUserId(request);
  await validateUserRole(request, UserRole.DOCTOR);

  const user = await db.doctor.findUnique({
    where: { id: userId },
  });

  return data({ hasResetPassword: user!.hasResetPassword });
};

type SidebarLinkType = {
  href: string;
  icon: React.ComponentType;
  label: string;
};

const sidebarLinks: SidebarLinkType[] = [
  {
    href: "/doctor/appointments",
    icon: IconCalendar,
    label: "Appointments",
  },
  {
    href: "/doctor/patient-slots",
    icon: IconCalendar,
    label: "Patient Slots",
  },
];

function SidebarLink({
  to,
  icon: Icon,
  children,
}: {
  to: string;
  icon: React.ElementType;
  children: React.ReactNode;
}) {
  return (
    <NavLink to={to} className="block">
      {({ isActive }) => (
        <Button
          variant="ghost"
          className={`w-full justify-start px-2 py-1.5 text-sm font-bold bg-emerald-100 ${
            isActive
              ? "bg-emerald-300 text-emerald-700"
              : "text-gray-600 hover:bg-emerald-100 hover:text-gray-900"
          }`}
        >
          <Icon className="mr-1 h-4 w-4" />
          {children}
        </Button>
      )}
    </NavLink>
  );
}

function Sidebar() {
  const { user, signOut } = useAuth();

  return (
    <div className="flex h-full w-64 flex-col bg-green-50 border-r">
      <div className="flex items-center justify-center gap-2 p-4">
        <IconBuildings className="h-10 w-10 text-emerald-600" />
        <span className="text-lg font-semibold text-emerald-600">
          Sunshine Hospitals
        </span>
      </div>
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-2">
        {sidebarLinks.map((link) => (
          <SidebarLink key={link.href} to={link.href} icon={link.icon}>
            {link.label}
          </SidebarLink>
        ))}
      </nav>
      <div className="p-4 flex flex-col items-center justify-center">
        <div className="flex items-center gap-3 mb-4">
          <Avatar>
            <AvatarFallback className="text-white bg-[#0b5c11]">
              {user.name.charAt(0).toUpperCase() +
                user.name.charAt(user.name.indexOf(" ") + 1).toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <p className="text-sm font-bold text-[#003406]">{user.name}</p>
            <p className="text-xs text-[#003406]">{user.role}</p>
          </div>
        </div>
        <Button
          variant="ghost"
          className="justify-start text-gray-600 hover:bg-green-100 hover:text-gray-900 bg-green-200"
          onClick={() => signOut()}
        >
          <IconLogout2 className="mr-1 h-4 w-4" />
          Log out
        </Button>
      </div>
    </div>
  );
}

export default function AdminLayout({ loaderData }: Route.ComponentProps) {
  const { hasResetPassword } = loaderData;
  const fetcher = useFetcher();
  const isSubmitting = fetcher.state !== "idle";

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  return (
    <div className="flex h-screen bg-gray-50">
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-auto p-4">
          <Outlet />
        </div>
      </div>

      <Dialog open={!hasResetPassword} onOpenChange={() => {}}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-emerald-700">
              Reset Your Password
            </DialogTitle>
            <DialogDescription>
              Please set a new password for your account to continue.
            </DialogDescription>
          </DialogHeader>
          <fetcher.Form
            method="post"
            action="/reset-password"
            className="space-y-4 py-4"
          >
            <input type="hidden" name="userType" value={UserRole.DOCTOR} />
            <div className="space-y-2">
              <Label htmlFor="password" className="text-emerald-700">
                New Password
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  placeholder="Enter your new password"
                  className={`border ${
                    fetcher.data?.fieldErrors?.password
                      ? "border-red-500"
                      : "border-emerald-200"
                  } focus:border-emerald-500 focus:ring-emerald-500`}
                  disabled={isSubmitting}
                  required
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
                <p className="text-xs text-red-500">
                  {fetcher.data?.fieldErrors?.password}
                </p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword" className="text-emerald-700">
                Confirm Password
              </Label>
              <div className="relative">
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  placeholder="Confirm your new password"
                  className={`border ${
                    fetcher.data?.fieldErrors?.confirmPassword
                      ? "border-red-500"
                      : "border-emerald-200"
                  } focus:border-emerald-500 focus:ring-emerald-500`}
                  disabled={isSubmitting}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword(!showPassword)}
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
              {fetcher.data?.fieldErrors?.confirmPassword && (
                <p className="text-xs text-red-500">
                  {fetcher.data?.fieldErrors?.confirmPassword}
                </p>
              )}
            </div>
            <div className="flex justify-end">
              <Button
                type="submit"
                disabled={isSubmitting}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isSubmitting ? "Saving..." : "Save Password"}
              </Button>
            </div>
          </fetcher.Form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
