import type { Route } from ".react-router/types/app/routes/staff/+types/appointments";
import {
  IconCalendarEvent,
  IconCheck,
  IconClock,
  IconLoader,
  IconNotes,
  IconSearch,
  IconUser,
} from "@tabler/icons-react";
import { format } from "date-fns";
import { useState } from "react";
import { type LoaderFunctionArgs, data } from "react-router";
import { dataWithSuccess } from "remix-toast";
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
} from "~/components/ui/dialog";
import { Input } from "~/components/ui/input";
import { Label } from "~/components/ui/label";
import { db } from "~/lib/prisma.server";
import { getUserId } from "~/lib/session.server";
import { badRequest } from "~/utils/hooks/misc.server";
import { useFetcherCallback } from "~/utils/hooks/use-fetcher-callback";
import { type inferErrors, validateAction } from "~/utils/hooks/validation";
import { AppointmentStatus, Day, PaymentMethod } from "~/utils/prisma-enums";

export const loader = async () => {
  const appointments = await db.appointment.findMany({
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
      patient: {
        select: {
          id: true,
          firstName: true,
          lastName: true,
          email: true,
          phone: true,
          gender: true,
          dob: true,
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

const CheckInSchema = z
  .object({
    appointmentId: z.string().min(1, "Appointment ID is required"),
    paymentMethod: z.enum(["CREDIT_CARD", "DEBIT_CARD", "INSURANCE"], {
      errorMap: () => ({ message: "Please select a valid payment method" }),
    }),
    cardNumber: z
      .string()
      .min(1, "Card number is required")
      .regex(/^\d{16}$/, "Card number must be 16 digits")
      .optional()
      .or(z.literal("")),
    cardName: z
      .string()
      .min(1, "Cardholder name is required")
      .optional()
      .or(z.literal("")),
    cardExpiry: z
      .string()
      .min(1, "Expiry date is required")
      .regex(/^(0[1-9]|1[0-2])\/\d{2}$/, "Expiry date must be in MM/YY format")
      .optional()
      .or(z.literal("")),
    cardCvv: z
      .string()
      .min(1, "CVV is required")
      .regex(/^\d{3,4}$/, "CVV must be 3 or 4 digits")
      .optional()
      .or(z.literal("")),
    insuranceNumber: z
      .string()
      .min(1, "Insurance number is required")
      .optional()
      .or(z.literal("")),
  })
  .refine(
    (data) => {
      // If payment method is credit/debit card, require card details
      if (
        (data.paymentMethod === "CREDIT_CARD" ||
          data.paymentMethod === "DEBIT_CARD") &&
        (!data.cardNumber ||
          !data.cardName ||
          !data.cardExpiry ||
          !data.cardCvv)
      ) {
        return false;
      }
      // If payment method is insurance, require insurance number
      if (data.paymentMethod === "INSURANCE" && !data.insuranceNumber) {
        return false;
      }
      return true;
    },
    {
      message: "Please provide all required payment information",
      path: ["paymentInfo"],
    }
  );

type ActionData = {
  fieldErrors?: inferErrors<typeof CheckInSchema> & {
    paymentInfo?: string;
  };
  success?: boolean;
  message?: string;
};

export const action = async ({ request }: LoaderFunctionArgs) => {
  const userId = await getUserId(request);

  const { fields, fieldErrors } = await validateAction(request, CheckInSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors, success: false });
  }

  const { appointmentId } = fields;

  if (!appointmentId) {
    return badRequest<ActionData>({
      fieldErrors: {},
      success: false,
      message: "Appointment ID is required",
    });
  }

  try {
    // Verify the appointment exists and is not already checked in
    const appointment = await db.appointment.findUnique({
      where: { id: appointmentId },
    });

    if (!appointment) {
      return badRequest<ActionData>({
        success: false,
        message: "Appointment not found",
      });
    }

    if (appointment.status === AppointmentStatus.CHECKED_IN) {
      return badRequest<ActionData>({
        success: false,
        message: "This appointment is already checked in",
      });
    }

    if (appointment.status === AppointmentStatus.CANCELLED) {
      return badRequest<ActionData>({
        success: false,
        message: "Cannot check in a cancelled appointment",
      });
    }

    try {
      const updatedAppointment = await db.$transaction(async (tx) => {
        // Update appointment status to CHECKED_IN and link staff
        const appointment = await tx.appointment.update({
          where: {
            id: appointmentId,
          },
          data: {
            status: AppointmentStatus.CHECKED_IN,
            staff: {
              connect: { id: userId },
            },
          },
          include: {
            patient: true,
          },
        });

        await tx.payment.create({
          data: {
            paymentMethod: fields.paymentMethod,
            amount: appointment.fee,
            ...(fields.paymentMethod === "INSURANCE" && {
              insuranceNumber: fields.insuranceNumber,
            }),
            appointment: {
              connect: { id: appointmentId },
            },
            patient: {
              connect: { id: appointment.patientId },
            },
          },
        });

        return appointment;
      });

      return dataWithSuccess(
        "/staff/appointments",
        `${updatedAppointment.patient.firstName} ${updatedAppointment.patient.lastName} has been checked in successfully and payment has been processed`
      );
    } catch (error) {
      console.error("Transaction error:", error);
      return badRequest<ActionData>({
        success: false,
        message:
          error instanceof Error
            ? `Payment processing failed: ${error.message}`
            : "Payment processing failed. Please try again.",
      });
    }
  } catch (error) {
    return badRequest<ActionData>({
      success: false,
      message: error instanceof Error ? error.message : "An error occurred",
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

export default function Appointments({ loaderData }: Route.ComponentProps) {
  const { appointments } = loaderData;
  const [searchQuery, setSearchQuery] = useState("");
  const [isCheckInDialogOpen, setIsCheckInDialogOpen] = useState(false);
  // biome-ignore lint/suspicious/noExplicitAny: <explanation>
  const [selectedAppointment, setSelectedAppointment] = useState<any>(null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    PaymentMethod.CREDIT_CARD
  );

  const fetcher = useFetcherCallback<ActionData>({
    onSuccess: (data) => {
      // Close the modal and reset state only after successful response
      setIsCheckInDialogOpen(false);
      setSelectedAppointment(null);
      toast.success(data.message || "Patient checked in successfully");
    },
    onError: () => {
      setIsCheckInDialogOpen(false);
      setSelectedAppointment(null);
    },
  });

  const isSubmitting = fetcher.state !== "idle";

  // Today's date for appointment filtering
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // Get today's day name
  const days = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ];
  const todayName = days[today.getDay()];

  // Today's appointments filter
  const todayAppointments = appointments.filter(
    (appointment) =>
      appointment.slot.day === todayName &&
      appointment.status === AppointmentStatus.CONFIRMED
  );

  // Filter appointments based on search
  const filteredAppointments = appointments.filter((appointment) => {
    // Search filtering
    const doctorName =
      `${appointment.doctor.firstName} ${appointment.doctor.lastName}`.toLowerCase();
    const patientName =
      `${appointment.patient.firstName} ${appointment.patient.lastName}`.toLowerCase();
    const appointmentType = appointment.type.toLowerCase();
    const searchString = searchQuery.toLowerCase();

    return (
      doctorName.includes(searchString) ||
      patientName.includes(searchString) ||
      appointmentType.includes(searchString)
    );
  });

  // Handle check-in dialog
  // biome-ignore lint/suspicious/noExplicitAny: <explanation>
  const handleCheckInAppointment = (appointment: any) => {
    setSelectedAppointment(appointment);
    setIsCheckInDialogOpen(true);
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-emerald-700">
          Appointment Management
        </h1>
      </div>

      {/* Search bar */}
      <div className="relative mb-6">
        <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
        <Input
          placeholder="Search by patient or doctor name, or appointment type..."
          className="pl-10"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {/* Today's Appointments Section */}
      <div className="bg-emerald-50 p-4 rounded-lg border border-emerald-100">
        <h2 className="text-lg font-medium text-emerald-800 mb-3 flex items-center">
          <IconCalendarEvent className="mr-2 h-5 w-5" />
          Today's Appointments
        </h2>

        {todayAppointments.length === 0 ? (
          <p className="text-emerald-700 text-sm">
            No appointments scheduled for today
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {todayAppointments.map((appointment) => (
              <div
                key={appointment.id}
                className="bg-white p-3 rounded border border-emerald-200 flex justify-between items-center"
              >
                <div>
                  <div className="font-medium">
                    {appointment.patient.firstName}{" "}
                    {appointment.patient.lastName}
                  </div>
                  <div className="text-sm text-gray-500">
                    {format(new Date(appointment.slot.startTime), "h:mm a")}
                  </div>
                </div>
                <Button
                  size="sm"
                  className="bg-emerald-600 hover:bg-emerald-700"
                  onClick={() => handleCheckInAppointment(appointment)}
                >
                  <IconCheck className="mr-1 h-4 w-4" />
                  Check In
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Appointments list */}
      {filteredAppointments.length === 0 ? (
        <div className="text-center py-16 bg-gray-50 rounded-md border">
          <IconCalendarEvent className="h-12 w-12 text-gray-400 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-gray-900 mb-1">
            No appointments found
          </h3>
          <p className="text-sm text-gray-500 mb-6">
            No appointments match your search criteria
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
                    <IconUser className="h-4 w-4 text-emerald-600 mr-2 mt-0.5" />
                    <div>
                      <div className="font-medium">Doctor</div>
                      <div className="text-gray-500">
                        Dr. {appointment.doctor.firstName}{" "}
                        {appointment.doctor.lastName}
                      </div>
                    </div>
                  </div>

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
                          {appointment.notes || "No notes available"}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </CardContent>

              {appointment.status === AppointmentStatus.CONFIRMED && (
                <CardFooter className="bg-gray-50 pt-3 border-t">
                  <Button
                    className="w-full bg-emerald-600 hover:bg-emerald-700"
                    onClick={() => handleCheckInAppointment(appointment)}
                  >
                    <IconCheck className="mr-2 h-4 w-4" />
                    Check In Patient
                  </Button>
                </CardFooter>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* Check-in Dialog */}
      <Dialog
        open={isCheckInDialogOpen}
        onOpenChange={(open) => {
          setIsCheckInDialogOpen(open);
          if (!open) setSelectedAppointment(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Check In Patient</DialogTitle>
            <DialogDescription>
              Confirm that the patient has arrived for their appointment.
            </DialogDescription>
          </DialogHeader>

          {selectedAppointment && (
            <fetcher.Form method="post" className="space-y-4">
              <input
                type="hidden"
                name="appointmentId"
                value={selectedAppointment.id}
              />

              <div className="my-4 bg-emerald-50 p-4 rounded-md text-sm">
                <div className="mb-2">
                  <span className="font-medium">Patient:</span>{" "}
                  {selectedAppointment.patient.firstName}{" "}
                  {selectedAppointment.patient.lastName}
                </div>
                <div className="mb-2">
                  <span className="font-medium">Doctor:</span> Dr.{" "}
                  {selectedAppointment.doctor.firstName}{" "}
                  {selectedAppointment.doctor.lastName}
                </div>
                <div className="mb-2">
                  <span className="font-medium">Date:</span>{" "}
                  {formatAppointmentDate(
                    selectedAppointment.slot.day,
                    selectedAppointment.slot.startTime
                  )}
                </div>
                <div>
                  <span className="font-medium">Type:</span>{" "}
                  {formatAppointmentType(selectedAppointment.type)}
                </div>
              </div>

              <div className="border-t border-gray-200 pt-4">
                <h3 className="text-lg font-semibold mb-4">
                  Payment Information
                </h3>

                <div className="mb-4">
                  <Label htmlFor="paymentMethod">Payment Method</Label>
                  <div className="flex space-x-4 mt-2">
                    {Object.values(PaymentMethod).map((method) => (
                      <div className="flex items-center">
                        <input
                          type="radio"
                          id={method}
                          name="paymentMethod"
                          value={method}
                          className="h-4 w-4 text-emerald-600 focus:ring-emerald-500"
                          checked={paymentMethod === method}
                          onChange={() => setPaymentMethod(method)}
                        />
                        <label
                          htmlFor={method}
                          className="ml-2 block text-sm font-medium text-gray-700"
                        >
                          {method}
                        </label>
                      </div>
                    ))}
                  </div>
                </div>
                {fetcher.data?.fieldErrors?.paymentMethod && (
                  <p className="text-xs text-red-500 mt-1">
                    {fetcher.data.fieldErrors.paymentMethod}
                  </p>
                )}
              </div>

              {/* Display card fields for credit/debit card payment */}
              {(paymentMethod === "CREDIT_CARD" ||
                paymentMethod === "DEBIT_CARD") && (
                <>
                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="space-y-2">
                      <Label htmlFor="cardNumber">Card Number</Label>
                      <Input
                        id="cardNumber"
                        name="cardNumber"
                        placeholder="1234 5678 9012 3456"
                        className={
                          fetcher.data?.fieldErrors?.cardNumber
                            ? "border-red-500"
                            : ""
                        }
                        disabled={isSubmitting}
                        maxLength={16}
                      />
                      {fetcher.data?.fieldErrors?.cardNumber && (
                        <p className="text-xs text-red-500 mt-1">
                          {fetcher.data.fieldErrors.cardNumber}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cardName">Cardholder Name</Label>
                      <Input
                        id="cardName"
                        name="cardName"
                        placeholder="John Smith"
                        className={
                          fetcher.data?.fieldErrors?.cardName
                            ? "border-red-500"
                            : ""
                        }
                        disabled={isSubmitting}
                      />
                      {fetcher.data?.fieldErrors?.cardName && (
                        <p className="text-xs text-red-500 mt-1">
                          {fetcher.data.fieldErrors.cardName}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="cardExpiry">Expiry Date (MM/YY)</Label>
                      <Input
                        id="cardExpiry"
                        name="cardExpiry"
                        placeholder="MM/YY"
                        className={
                          fetcher.data?.fieldErrors?.cardExpiry
                            ? "border-red-500"
                            : ""
                        }
                        disabled={isSubmitting}
                        maxLength={5}
                      />
                      {fetcher.data?.fieldErrors?.cardExpiry && (
                        <p className="text-xs text-red-500 mt-1">
                          {fetcher.data.fieldErrors.cardExpiry}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="cardCvv">CVV</Label>
                      <Input
                        id="cardCvv"
                        name="cardCvv"
                        type="password"
                        placeholder="123"
                        className={
                          fetcher.data?.fieldErrors?.cardCvv
                            ? "border-red-500"
                            : ""
                        }
                        disabled={isSubmitting}
                        maxLength={4}
                      />
                      {fetcher.data?.fieldErrors?.cardCvv && (
                        <p className="text-xs text-red-500 mt-1">
                          {fetcher.data.fieldErrors.cardCvv}
                        </p>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* Display insurance number field for insurance payment */}
              {paymentMethod === "INSURANCE" && (
                <div className="space-y-2">
                  <Label htmlFor="insuranceNumber">Insurance Number</Label>
                  <Input
                    id="insuranceNumber"
                    name="insuranceNumber"
                    placeholder="Enter your insurance policy number"
                    className={
                      fetcher.data?.fieldErrors?.insuranceNumber
                        ? "border-red-500"
                        : ""
                    }
                    disabled={isSubmitting}
                  />
                  {fetcher.data?.fieldErrors?.insuranceNumber && (
                    <p className="text-xs text-red-500 mt-1">
                      {fetcher.data.fieldErrors.insuranceNumber}
                    </p>
                  )}
                  <p className="text-xs text-gray-500 mt-2">
                    Please enter your insurance policy number. This will be
                    verified with your insurance provider.
                  </p>
                </div>
              )}

              {/* General payment info error */}
              {fetcher.data?.fieldErrors?.paymentInfo && (
                <div className="mt-3 bg-red-50 border border-red-200 rounded-md px-3 py-2">
                  <p className="text-xs text-red-500">
                    {fetcher.data.fieldErrors.paymentInfo}
                  </p>
                </div>
              )}

              <DialogFooter className="flex flex-col sm:flex-row gap-3">
                <Button
                  variant="outline"
                  onClick={() => setIsCheckInDialogOpen(false)}
                  disabled={isSubmitting}
                  className="sm:flex-1"
                >
                  Cancel
                </Button>
                <Button
                  className="bg-emerald-600 hover:bg-emerald-700 sm:flex-1"
                  disabled={isSubmitting}
                  type="submit"
                >
                  {isSubmitting ? (
                    <>
                      <IconLoader className="mr-2 h-4 w-4 animate-spin" />
                      checking in...
                    </>
                  ) : (
                    <>
                      <IconCheck className="mr-2 h-4 w-4" />
                      Confirm Check In
                    </>
                  )}
                </Button>
              </DialogFooter>
            </fetcher.Form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
