import type { Route } from ".react-router/types/app/routes/doctor/+types/appointments";
import type { Appointment } from "@prisma/client";
import {
  IconCalendarEvent,
  IconClock,
  IconNotes,
  IconPencil,
  IconPrescription,
  IconSearch,
  IconUser,
} from "@tabler/icons-react";
import { format } from "date-fns";
import { useState } from "react";
import {
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
  data,
} from "react-router";
import { toast } from "sonner";

import { z } from "zod";

import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "~/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { Textarea } from "~/components/ui/textarea";
import { db } from "~/lib/prisma.server";
import { getUserId } from "~/lib/session.server";
import { badRequest } from "~/utils/hooks/misc.server";
import { useFetcherCallback } from "~/utils/hooks/use-fetcher-callback";
import { type inferErrors, validateAction } from "~/utils/hooks/validation";
import { AppointmentStatus, Day } from "~/utils/prisma-enums";

const notesSchema = z.object({
  appointmentId: z.string().min(1, "Appointment ID is required"),
  notes: z
    .string()
    .min(3, "Notes must be at least 3 characters long")
    .max(500, "Notes must be less than 500 characters")
    .optional(),
  prescription: z
    .string()
    .min(3, "Prescription must be at least 3 characters long")
    .max(500, "Prescription must be less than 500 characters")
    .optional(),
});

type ActionData = {
  fieldErrors?: inferErrors<typeof notesSchema>;
  success?: boolean;
  message?: string;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const userId = await getUserId(request);

  const appointments = await db.appointment.findMany({
    where: {
      doctorId: userId,
      status: AppointmentStatus.CHECKED_IN,
    },
    include: {
      patient: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          gender: true,
        },
      },
      doctor: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          gender: true,
        },
      },
      slot: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return data({
    appointments,
  });
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const userId = await getUserId(request);

  const { fieldErrors, fields } = await validateAction(request, notesSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors, success: false });
  }

  const { appointmentId, notes, prescription } = fields;

  try {
    // Update the appointment with the provided fields
    await db.appointment.update({
      where: {
        id: appointmentId,
        doctorId: userId,
      },
      data: {
        ...(notes !== undefined && { notes }),
        ...(prescription !== undefined && { prescription }),
      },
    });

    return data({
      success: true,
      message: "Appointment updated successfully",
    });
  } catch (error) {
    console.error("Error updating appointment:", error);
    return badRequest<ActionData>({
      success: false,
      message: "Failed to update appointment",
    });
  }
};

// Helper function to format dates
function formatAppointmentDate(day: Day, date: Date) {
  const dayName = day.charAt(0) + day.slice(1).toLowerCase();
  return `${dayName}, ${format(date, "h:mm a")}`;
}

// Helper function to get status badge color
function getStatusColor(status: string) {
  switch (status) {
    case AppointmentStatus.CONFIRMED:
      return "bg-emerald-100 text-emerald-800";
    case AppointmentStatus.CANCELLED:
      return "bg-red-100 text-red-800";
    case AppointmentStatus.CHECKED_IN:
      return "bg-blue-100 text-blue-800";
    default:
      return "bg-gray-100 text-gray-800";
  }
}

// Helper function to format appointment type
function formatAppointmentType(type: string) {
  // Convert from SCREAMING_SNAKE_CASE to Title Case
  return type
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

// Notes Dialog Component
function AppointmentNotesDialog({ appointment }: { appointment: Appointment }) {
  const [isOpen, setIsOpen] = useState(false);

  const fetcher = useFetcherCallback<ActionData>({
    onSuccess: (data) => {
      setIsOpen(false);
      toast.success(data.message || "Appointment notes updated successfully");
    },
    onError: (error) => {
      console.error(error);
      toast.error(error.message || "Failed to update notes");
    },
  });

  const isSubmitting = fetcher.state !== "idle";

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="flex items-center gap-1">
          <IconPencil className="h-3.5 w-3.5" />
          {appointment.notes ? "Edit Notes" : "Add Notes"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Patient Notes</DialogTitle>
          <DialogDescription>
            Add or update notes for this appointment
          </DialogDescription>
        </DialogHeader>

        <fetcher.Form method="post" className="space-y-4">
          <input type="hidden" name="appointmentId" value={appointment.id} />

          <div className="space-y-2">
            <Label htmlFor="notes">Notes</Label>
            <Textarea
              id="notes"
              name="notes"
              placeholder="Enter patient notes here..."
              defaultValue={appointment.notes || ""}
              required
              disabled={isSubmitting}
              className={
                fetcher.data?.fieldErrors?.notes ? "border-destructive" : ""
              }
            />
            {fetcher.data?.fieldErrors?.notes && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data.fieldErrors.notes}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {isSubmitting ? "Saving..." : "Save Notes"}
            </Button>
          </DialogFooter>
        </fetcher.Form>
      </DialogContent>
    </Dialog>
  );
}

// Prescription Dialog Component
function AppointmentPrescriptionDialog({
  appointment,
}: {
  appointment: Appointment;
}) {
  const [isOpen, setIsOpen] = useState(false);

  const fetcher = useFetcherCallback<ActionData>({
    onSuccess: (data) => {
      setIsOpen(false);
      toast.success(
        data.message || "Appointment prescription updated successfully"
      );
    },
    onError: (error) => {
      console.error(error);
      toast.error(error.message || "Failed to update prescription");
    },
  });

  const isSubmitting = fetcher.state !== "idle";

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="flex items-center gap-1">
          <IconPencil className="h-3.5 w-3.5" />
          {appointment.prescription ? "Edit Prescription" : "Add Prescription"}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Patient Prescription</DialogTitle>
          <DialogDescription>
            Add or update prescription for this appointment
          </DialogDescription>
        </DialogHeader>

        <fetcher.Form method="post" className="space-y-4">
          <input type="hidden" name="appointmentId" value={appointment.id} />

          <div className="space-y-2">
            <Label htmlFor="prescription">Prescription</Label>
            <Textarea
              id="prescription"
              name="prescription"
              placeholder="Enter patient prescription here..."
              defaultValue={appointment.prescription || ""}
              required
              disabled={isSubmitting}
              className={
                fetcher.data?.fieldErrors?.prescription
                  ? "border-destructive"
                  : ""
              }
            />
            {fetcher.data?.fieldErrors?.prescription && (
              <p className="text-xs text-destructive mt-1">
                {fetcher.data.fieldErrors.prescription}
              </p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsOpen(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {isSubmitting ? "Saving..." : "Save Prescription"}
            </Button>
          </DialogFooter>
        </fetcher.Form>
      </DialogContent>
    </Dialog>
  );
}

export default function Appointments({ loaderData }: Route.ComponentProps) {
  const { appointments } = loaderData;
  const [searchQuery, setSearchQuery] = useState("");

  const filteredAppointments = appointments.filter((appointment) => {
    // Search filtering
    const patientName =
      `${appointment.patient.firstName} ${appointment.patient.lastName}`.toLowerCase();
    const appointmentType = appointment.type.toLowerCase();
    return (
      patientName.includes(searchQuery.toLowerCase()) ||
      appointmentType.includes(searchQuery.toLowerCase())
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-emerald-700">My Appointments</h1>
      </div>

      <div className="relative mb-6">
        <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
        <Input
          placeholder="Search by patient name or appointment type..."
          className="pl-10"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {filteredAppointments.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 rounded-md border">
          <IconCalendarEvent className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-1">
            No appointments found
          </h3>
          <p className="text-sm text-gray-500 mb-6">
            You don't have any checked in appointments matching your search
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredAppointments.map((appointment) => (
            <Card key={appointment.id} className="border-gray-200">
              <CardHeader className="pb-2">
                <div className="flex justify-between items-start">
                  <div>
                    <CardTitle className="text-lg flex items-center">
                      <IconUser className="h-5 w-5 text-emerald-700 mr-2" />
                      {appointment.patient.firstName}{" "}
                      {appointment.patient.lastName}
                    </CardTitle>
                    <CardDescription>
                      {formatAppointmentType(appointment.type)}
                    </CardDescription>
                  </div>
                  <div className="flex items-center">
                    <span
                      className={`text-xs px-2 py-1 rounded-full ${getStatusColor(
                        appointment.status
                      )}`}
                    >
                      {appointment.status.charAt(0) +
                        appointment.status.slice(1).toLowerCase()}
                    </span>
                  </div>
                </div>
              </CardHeader>

              <CardContent>
                <div className="space-y-3 text-sm">
                  <div className="flex items-start">
                    <IconCalendarEvent className="h-4 w-4 text-emerald-600 mr-2 mt-0.5" />
                    <div>
                      <div className="font-medium">
                        {formatAppointmentDate(
                          appointment.slot.day,
                          appointment.slot.startTime
                        )}
                      </div>
                      <div className="text-gray-500">
                        {format(new Date(appointment.slot.startTime), "h:mm a")}{" "}
                        - {format(new Date(appointment.slot.endTime), "h:mm a")}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start">
                    <IconClock className="h-4 w-4 text-emerald-600 mr-2 mt-0.5" />
                    <div>
                      <div className="font-medium">Duration</div>
                      <div className="text-gray-500">
                        {Math.round(
                          (new Date(appointment.slot.endTime).getTime() -
                            new Date(appointment.slot.startTime).getTime()) /
                            (1000 * 60)
                        )}{" "}
                        minutes
                      </div>
                    </div>
                  </div>

                  {appointment.notes && (
                    <div className="flex items-start">
                      <IconNotes className="h-4 w-4 text-emerald-600 mr-2 mt-0.5" />
                      <div>
                        <div className="font-medium">Your Notes</div>
                        <div className="text-gray-500">{appointment.notes}</div>
                      </div>
                    </div>
                  )}
                  {appointment.prescription && (
                    <div className="flex items-start">
                      <IconPrescription className="h-4 w-4 text-emerald-600 mr-2 mt-0.5" />
                      <div>
                        <div className="font-medium">Your Prescription</div>
                        <div className="text-gray-500 whitespace-pre-wrap">
                          {appointment.prescription}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>

              <CardFooter>
                <div className="flex items-center gap-2">
                  <AppointmentNotesDialog appointment={appointment} />
                  <AppointmentPrescriptionDialog appointment={appointment} />
                </div>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
