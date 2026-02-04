import type { Route } from ".react-router/types/app/routes/admin/staff/+types/index";
import { IconEdit, IconPlus } from "@tabler/icons-react";
import { Link, data } from "react-router";

import { Button } from "~/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { getStaff } from "~/lib/staff.server";
import { formatDate } from "~/utils/hooks/misc";

export const loader = async () => {
  const staff = await getStaff();
  return data({ staff });
};

export default function Staff({ loaderData }: Route.ComponentProps) {
  const { staff } = loaderData;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-emerald-700">Staff</h1>
        <Button variant="outline" asChild>
          <Link to="/admin/staff/new" className="flex items-center gap-1">
            <IconPlus className="h-4 w-4" />
            <span>Add Staff</span>
          </Link>
        </Button>
      </div>

      <div className="rounded-md border bg-white">
        <Table>
          <TableHeader>
            <TableRow className="bg-emerald-50">
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Gender</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Date of Birth</TableHead>
              <TableHead className="text-right sr-only">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {staff.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={7}
                  className="text-center py-4s text-gray-500"
                >
                  No staff found.
                </TableCell>
              </TableRow>
            ) : (
              staff.map((staff) => (
                <TableRow key={staff.id} className="hover:bg-emerald-50/50">
                  <TableCell className="font-medium">
                    {staff.firstName} {staff.lastName}
                  </TableCell>
                  <TableCell>{staff.email}</TableCell>
                  <TableCell>{staff.phone}</TableCell>
                  <TableCell>{staff.gender}</TableCell>
                  <TableCell>
                    {staff.streetAddress}, {staff.city}, {staff.state}{" "}
                    {staff.zipCode}
                  </TableCell>
                  <TableCell>{formatDate(staff.dob)}</TableCell>

                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-emerald-700 border-emerald-200"
                        asChild
                      >
                        <Link to={`/admin/staff/${staff.id}/edit`}>
                          <IconEdit className="h-4 w-4" />
                          <span className="sr-only">Edit</span>
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
