import type { Route } from ".react-router/types/app/routes/admin/doctors/+types/index";
import { IconEdit, IconPlus, IconStar } from "@tabler/icons-react";
import { Link, data, Form } from "react-router";

import { Button } from "~/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "~/components/ui/table";
import { getDoctors } from "~/lib/doctor.server";
import { formatDate } from "~/utils/hooks/misc";

export const loader = async () => {
  const doctors = await getDoctors();
  return data({ doctors });
};

export default function Doctors({ loaderData }: Route.ComponentProps) {
  const { doctors } = loaderData;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-emerald-700">Doctors</h1>
        <Button variant="outline" asChild>
          <Link to="/admin/doctors/new" className="flex items-center gap-1">
            <IconPlus className="h-4 w-4" />
            <span>Add Doctor</span>
          </Link>
        </Button>
      </div>

      <div className="rounded-md border bg-white">
        <Table>
          <TableHeader>
            <TableRow className="bg-emerald-50">
              <TableHead>
                <span className="sr-only">Primary</span>
              </TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>Gender</TableHead>
              <TableHead>Address</TableHead>
              <TableHead>Date of Birth</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right sr-only">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {doctors.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={8}
                  className="text-center py-4 text-gray-500"
                >
                  No doctors found.
                </TableCell>
              </TableRow>
            ) : (
              doctors.map((doctor) => (
                <TableRow
                  key={doctor.id}
                  className={`hover:bg-emerald-50/50 ${
                    doctor.isPrimary ? "bg-emerald-50" : ""
                  }`}
                >
                  <TableCell>
                    {doctor.isPrimary && (
                      <span className="flex items-center gap-1 text-emerald-700">
                        <IconStar className="h-4 w-4 fill-current" />
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="font-medium">
                    {doctor.firstName} {doctor.lastName}
                  </TableCell>
                  <TableCell>{doctor.email}</TableCell>
                  <TableCell>{doctor.phone}</TableCell>
                  <TableCell>{doctor.gender}</TableCell>
                  <TableCell>
                    {doctor.streetAddress}, {doctor.city}, {doctor.state}{" "}
                    {doctor.zipCode}
                  </TableCell>
                  <TableCell>{formatDate(doctor.dob)}</TableCell>

                  <TableCell className="text-right">
                    <div className="flex justify-end gap-2">
                      {!doctor.isPrimary && (
                        <Form method="post" action="/make-primary">
                          <input
                            type="hidden"
                            name="doctorId"
                            value={doctor.id}
                          />
                          <Button
                            type="submit"
                            variant="outline"
                            size="sm"
                            className="text-emerald-700 border-emerald-200"
                          >
                            Make Primary
                          </Button>
                        </Form>
                      )}
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-emerald-700 border-emerald-200"
                        asChild
                      >
                        <Link to={`/admin/doctors/${doctor.id}/edit`}>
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
