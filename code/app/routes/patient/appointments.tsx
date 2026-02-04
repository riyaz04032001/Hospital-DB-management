import type { Route } from ".react-router/types/app/routes/patient/+types/appointments";
import type { Appointment, Payment } from "@prisma/client";
import {
  IconCalendarEvent,
  IconClock,
  IconCreditCard,
  IconEye,
  IconEyeFilled,
  IconNotes,
  IconReceipt,
  IconSearch,
  IconUser,
} from "@tabler/icons-react";
import { format } from "date-fns";
import { useState } from "react";
import { Link, type LoaderFunctionArgs, data } from "react-router";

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
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { db } from "~/lib/prisma.server";
import { getUserId } from "~/lib/session.server";
import { AppointmentStatus, Day, PaymentMethod } from "~/utils/prisma-enums";

type AppointmentWithRelations = Appointment & {
  doctor: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    gender: string;
  };
  slot: {
    id: string;
    day: Day;
    startTime: Date;
    endTime: Date;
  };
  payment?: Payment | null;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const userId = await getUserId(request);

  const appointments = await db.appointment.findMany({
    where: {
      patientId: userId,
    },
    include: {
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
      payment: true,
    },
    orderBy: {
      createdAt: "desc",
    },
  });

  return data({
    appointments,
  });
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

// Helper function to format payment method
function formatPaymentMethod(method: PaymentMethod) {
  return method
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

// Function to format currency amounts
function formatCurrency(amount: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(amount);
}

export default function Appointments({ loaderData }: Route.ComponentProps) {
  const { appointments } = loaderData;
  const [searchQuery, setSearchQuery] = useState("");

  const [isNotesDialogOpen, setIsNotesDialogOpen] = useState(false);
  const [isPrescriptionDialogOpen, setIsPrescriptionDialogOpen] =
    useState(false);
  const [isDetailsDialogOpen, setIsDetailsDialogOpen] = useState(false);
  const [selectedAppointment, setSelectedAppointment] =
    useState<AppointmentWithRelations | null>(null);

  const filteredAppointments = appointments.filter((appointment) => {
    // Search filtering
    const doctorName =
      `${appointment.doctor.firstName} ${appointment.doctor.lastName}`.toLowerCase();
    const appointmentType = appointment.type.toLowerCase();
    return (
      doctorName.includes(searchQuery.toLowerCase()) ||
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
          placeholder="Search by doctor name or appointment type..."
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
            You don't have any appointments matching your search
          </p>
          <Link to="/">
            <Button
              variant="outline"
              className="bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100"
            >
              <IconCalendarEvent className="mr-2 h-4 w-4" />
              Book New Appointment
            </Button>
          </Link>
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
                      Dr. {appointment.doctor.firstName}{" "}
                      {appointment.doctor.lastName}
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
                        <div className="font-medium">Doctor's Notes</div>
                        <div className="text-gray-500">
                          {appointment.notes.length > 50
                            ? `${appointment.notes.substring(0, 50)}...`
                            : appointment.notes}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>

              <CardFooter className="bg-gray-50 pt-3 border-t flex justify-between">
                {appointment.notes && (
                  <Button
                    variant="outline"
                    className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                    onClick={() => {
                      setSelectedAppointment(appointment);
                      setIsNotesDialogOpen(true);
                    }}
                  >
                    <IconEyeFilled className="mr-2 h-4 w-4" />
                    View Notes
                  </Button>
                )}
                {appointment.prescription && (
                  <Button
                    variant="outline"
                    className="border-emerald-200 text-emerald-700 hover:bg-emerald-50"
                    onClick={() => {
                      setSelectedAppointment(appointment);
                      setIsPrescriptionDialogOpen(true);
                    }}
                  >
                    <IconEyeFilled className="mr-2 h-4 w-4" />
                    View Prescription
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={() => {
                    setSelectedAppointment(appointment);
                    setIsDetailsDialogOpen(true);
                  }}
                >
                  <IconEye className="mr-2 h-4 w-4" />
                  View Details
                </Button>
              </CardFooter>
            </Card>
          ))}
        </div>
      )}

      {/* Notes Dialog */}
      <Dialog
        open={isNotesDialogOpen}
        onOpenChange={(open) => {
          setIsNotesDialogOpen(open);
          if (!open) setSelectedAppointment(null);
        }}
      >
        <DialogContent className="sm:max-w-[500px] overflow-y-auto max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Doctor's Notes</DialogTitle>
            <DialogDescription>
              Notes from your appointment with Dr.{" "}
              {selectedAppointment?.doctor.firstName}{" "}
              {selectedAppointment?.doctor.lastName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-gray-50 p-4 rounded-md">
              <p className="text-gray-700 whitespace-pre-wrap">
                {selectedAppointment?.notes}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={() => setIsNotesDialogOpen(false)}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Prescription Dialog */}
      <Dialog
        open={isPrescriptionDialogOpen}
        onOpenChange={(open) => {
          setIsPrescriptionDialogOpen(open);
          if (!open) setSelectedAppointment(null);
        }}
      >
        <DialogContent className="sm:max-w-[500px] overflow-y-auto max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Doctor's Prescription</DialogTitle>
            <DialogDescription>
              Notes from your appointment with Dr.{" "}
              {selectedAppointment?.doctor.firstName}{" "}
              {selectedAppointment?.doctor.lastName}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="bg-gray-50 p-4 rounded-md">
              <p className="text-gray-700 whitespace-pre-wrap">
                {selectedAppointment?.prescription}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              onClick={() => setIsPrescriptionDialogOpen(false)}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Details Dialog */}
      <Dialog
        open={isDetailsDialogOpen}
        onOpenChange={(open) => {
          setIsDetailsDialogOpen(open);
          if (!open) setSelectedAppointment(null);
        }}
      >
        <DialogContent className="sm:max-w-[500px] overflow-y-auto max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>Appointment Details</DialogTitle>
            <DialogDescription>
              Complete information about your appointment
            </DialogDescription>
          </DialogHeader>

          {selectedAppointment && (
            <div className="space-y-6">
              {/* Appointment Info */}
              <div>
                <h3 className="font-medium text-lg mb-3 text-emerald-700 border-b pb-2">
                  Appointment Information
                </h3>
                <dl className="space-y-2">
                  <div className="flex justify-between">
                    <dt className="font-medium text-gray-500">Status:</dt>
                    <dd>
                      <span
                        className={`text-xs px-2 py-1 rounded-full ${getStatusColor(
                          selectedAppointment.status
                        )}`}
                      >
                        {selectedAppointment.status.charAt(0) +
                          selectedAppointment.status.slice(1).toLowerCase()}
                      </span>
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-medium text-gray-500">Type:</dt>
                    <dd>{formatAppointmentType(selectedAppointment.type)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-medium text-gray-500">Doctor:</dt>
                    <dd>
                      Dr. {selectedAppointment.doctor.firstName}{" "}
                      {selectedAppointment.doctor.lastName}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-medium text-gray-500">Day:</dt>
                    <dd>
                      {selectedAppointment.slot.day.charAt(0) +
                        selectedAppointment.slot.day.slice(1).toLowerCase()}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-medium text-gray-500">Time:</dt>
                    <dd>
                      {format(
                        new Date(selectedAppointment.slot.startTime),
                        "h:mm a"
                      )}{" "}
                      -{" "}
                      {format(
                        new Date(selectedAppointment.slot.endTime),
                        "h:mm a"
                      )}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-medium text-gray-500">Duration:</dt>
                    <dd>
                      {Math.round(
                        (new Date(selectedAppointment.slot.endTime).getTime() -
                          new Date(
                            selectedAppointment.slot.startTime
                          ).getTime()) /
                          (1000 * 60)
                      )}{" "}
                      minutes
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="font-medium text-gray-500">Booked On:</dt>
                    <dd>
                      {format(
                        new Date(selectedAppointment.createdAt),
                        "MMM d, yyyy"
                      )}
                    </dd>
                  </div>
                </dl>
              </div>

              {/* Payment Info */}
              <div>
                <h3 className="font-medium text-lg mb-3 text-emerald-700 border-b pb-2">
                  Payment Information
                </h3>
                {selectedAppointment.payment ? (
                  <dl className="space-y-2">
                    <div className="flex justify-between">
                      <dt className="font-medium text-gray-500">Amount:</dt>
                      <dd className="font-semibold">
                        {formatCurrency(selectedAppointment.payment.amount)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="font-medium text-gray-500">
                        Payment Method:
                      </dt>
                      <dd className="flex items-center">
                        <IconCreditCard className="h-4 w-4 mr-1 text-emerald-600" />
                        {formatPaymentMethod(
                          selectedAppointment.payment.paymentMethod
                        )}
                      </dd>
                    </div>
                    {selectedAppointment.payment.paymentMethod ===
                      "INSURANCE" &&
                      selectedAppointment.payment.insuranceNumber && (
                        <div className="flex justify-between">
                          <dt className="font-medium text-gray-500">
                            Insurance Number:
                          </dt>
                          <dd>{selectedAppointment.payment.insuranceNumber}</dd>
                        </div>
                      )}
                    <div className="flex justify-between">
                      <dt className="font-medium text-gray-500">
                        Payment Date:
                      </dt>
                      <dd>
                        {format(
                          new Date(selectedAppointment.payment.createdAt),
                          "MMM d, yyyy 'at' h:mm a"
                        )}
                      </dd>
                    </div>
                    <div className="bg-emerald-50 p-3 mt-3 rounded-md border border-emerald-100">
                      <div className="flex items-center">
                        <IconReceipt className="h-5 w-5 text-emerald-600 mr-2" />
                        <span className="text-emerald-800 text-sm font-medium">
                          Payment completed successfully
                        </span>
                      </div>
                    </div>
                  </dl>
                ) : (
                  <p className="text-gray-500 italic">
                    No payment information available
                  </p>
                )}
              </div>

              {/* Notes Section if applicable */}
              {selectedAppointment.notes && (
                <div>
                  <h3 className="font-medium text-lg mb-3 text-emerald-700 border-b pb-2">
                    Doctor's Notes
                  </h3>
                  <div className="bg-gray-50 p-3 rounded-md">
                    <p className="text-gray-700 whitespace-pre-wrap text-sm">
                      {selectedAppointment.notes}
                    </p>
                  </div>
                </div>
              )}

              {selectedAppointment.prescription && (
                <div>
                  <h3 className="font-medium text-lg mb-3 text-emerald-700 border-b pb-2">
                    Doctor's Prescription
                  </h3>
                  <div className="bg-gray-50 p-3 rounded-md">
                    <p className="text-gray-700 whitespace-pre-wrap text-sm">
                      {selectedAppointment.prescription}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          <DialogFooter>
            <Button
              onClick={() => setIsDetailsDialogOpen(false)}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
