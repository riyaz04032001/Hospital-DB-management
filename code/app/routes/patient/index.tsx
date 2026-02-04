import type { Route } from ".react-router/types/app/routes/patient/+types/index";
import type { Doctor } from "@prisma/client";
import {
  IconCalendarEvent,
  IconClock,
  IconLoader,
  IconSearch,
  IconUserCheck,
} from "@tabler/icons-react";
import { format } from "date-fns";
import { useState } from "react";
import { type LoaderFunctionArgs, data, useFetcher } from "react-router";
import { redirectWithToast } from "remix-toast";
import { z } from "zod";

import { Button } from "~/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs";
import { getDoctors, getPrimaryDoctor } from "~/lib/doctor.server";
import {
  getDaysOfWeek,
  getPatientSlotsByDoctorGroupedByDay,
} from "~/lib/patient-slots.server";
import { db } from "~/lib/prisma.server";
import { getUserId } from "~/lib/session.server";
import { badRequest } from "~/utils/hooks/misc.server";
import { type inferErrors, validateAction } from "~/utils/hooks/validation";
import { AppointmentStatus, AppointmentType, Day } from "~/utils/prisma-enums";

type Slot = {
  id: string;
  day: Day;
  startTime: Date;
  endTime: Date;
  doctorId: string;
  availabilityId: string;
  createdAt: Date;
  updatedAt: Date;
  appointmentCount?: number;
};

// Appointment booking schema
const BookingSchema = z.object({
  slotId: z.string().min(1, "Slot ID is required"),
  doctorId: z.string().min(1, "Doctor ID is required"),
  type: z.nativeEnum(AppointmentType, {
    errorMap: () => ({ message: "Please select a valid appointment type" }),
  }),
});

type ActionData = {
  fieldErrors?: inferErrors<typeof BookingSchema> & {
    paymentInfo?: string;
  };
  success?: boolean;
  message?: string;
};

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const userId = await getUserId(request);

  const doctors = await getDoctors();
  const daysOfWeek = getDaysOfWeek();
  const primaryDoctor = await getPrimaryDoctor();

  // Get all doctor slots and include appointment counts
  const doctorSlots = await Promise.all(
    doctors.map(async (doctor) => {
      const slots = await getPatientSlotsByDoctorGroupedByDay(doctor.id);

      // For each slot, get count of existing appointments
      for (const day of Object.keys(slots) as Day[]) {
        for (let i = 0; i < slots[day].length; i++) {
          const slot = slots[day][i];
          const appointmentCount = await db.appointment.count({
            where: {
              slotId: slot.id,
              status: {
                not: AppointmentStatus.CANCELLED,
              },
            },
          });

          // Add appointment count to slot data
          slots[day][i] = {
            ...slot,
            appointmentCount,
          } as Slot;
        }
      }

      return {
        doctor,
        slots,
      };
    })
  );

  return data({
    doctors,
    primaryDoctor,
    doctorSlots,
    daysOfWeek,
    userId,
  });
};

export const action = async ({ request }: LoaderFunctionArgs) => {
  const userId = await getUserId(request);
  if (!userId) {
    return badRequest<ActionData>({
      success: false,
      message: "You must be logged in to book an appointment",
    });
  }

  const { fieldErrors, fields } = await validateAction(request, BookingSchema);

  if (fieldErrors) {
    return badRequest<ActionData>({ fieldErrors, success: false });
  }

  try {
    const { slotId, doctorId, type } = fields;

    // Check if the slot exists
    const slot = await db.patientSlots.findUnique({
      where: { id: slotId },
    });

    if (!slot) {
      return badRequest<ActionData>({
        success: false,
        message: "The selected time slot is no longer available",
      });
    }

    // Check if the slot already has an appointment
    const existingAppointment = await db.appointment.findFirst({
      where: {
        slotId,
        status: {
          not: AppointmentStatus.CANCELLED,
        },
      },
    });

    if (existingAppointment) {
      return badRequest<ActionData>({
        success: false,
        message: "This time slot has already been booked",
      });
    }

    // Check if the doctor exists
    const doctor = await db.doctor.findUnique({
      where: { id: doctorId },
    });

    if (!doctor) {
      return badRequest<ActionData>({
        success: false,
        message: "The selected doctor is not available",
      });
    }

    // Set a default appointment fee - in a real application this might vary by doctor or appointment type
    const appointmentFee = 50.0;

    try {
      await db.appointment.create({
        data: {
          fee: appointmentFee,
          type: type as AppointmentType,
          status: AppointmentStatus.CONFIRMED,
          notes: "",
          patient: {
            connect: {
              id: userId,
            },
          },
          doctor: {
            connect: {
              id: doctorId,
            },
          },
          slot: {
            connect: {
              id: slotId,
            },
          },
        },
      });

      return redirectWithToast("/appointments", {
        type: "success",
        message:
          "Your appointment has been booked and payment processed successfully",
      });
    } catch (txError) {
      console.error("Transaction error:", txError);
      return badRequest<ActionData>({
        success: false,
        message:
          txError instanceof Error
            ? `Payment processing failed: ${txError.message}`
            : "Payment processing failed. Please try again.",
      });
    }
  } catch (error) {
    console.error("Appointment booking error:", error);
    return badRequest<ActionData>({
      success: false,
      message:
        error instanceof Error
          ? error.message
          : "An error occurred while booking your appointment",
    });
  }
};

export default function PatientIndex({ loaderData }: Route.ComponentProps) {
  const { doctors, doctorSlots, daysOfWeek, primaryDoctor } = loaderData;
  const [selectedDay, setSelectedDay] = useState<Day>(Day.MONDAY);
  const [searchQuery, setSearchQuery] = useState("");
  const [isBookingDialogOpen, setIsBookingDialogOpen] = useState(false);
  const [isAllSlotsDialogOpen, setIsAllSlotsDialogOpen] = useState(false);
  const [selectedDoctor, setSelectedDoctor] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<{
    doctorId: string;
    doctorName: string;
    slotId: string;
    day: Day;
    startTime: Date;
    endTime: Date;
  } | null>(null);

  // Format times for display
  const formatTimeDisplay = (date: Date) => {
    return format(new Date(date), "h:mm a");
  };

  // Format time range for display
  const formatTimeRange = (startTime: Date, endTime: Date) => {
    return `${formatTimeDisplay(startTime)} - ${formatTimeDisplay(endTime)}`;
  };

  // Handle booking dialog
  const handleBookSlot = (
    doctorId: string,
    doctorName: string,
    slotId: string,
    day: Day,
    startTime: Date,
    endTime: Date
  ) => {
    setSelectedSlot({
      doctorId,
      doctorName,
      slotId,
      day,
      startTime,
      endTime,
    });
    setIsBookingDialogOpen(true);
  };

  // Filter doctors by search query
  const filteredDoctors = doctors.filter((doctor) => {
    const fullName = `${doctor.firstName} ${doctor.lastName}`.toLowerCase();
    return fullName.includes(searchQuery.toLowerCase());
  });

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold text-emerald-700">
          Find a Doctor & Book an Appointment
        </h1>
      </div>

      <div className="flex gap-4 mb-4">
        <div className="relative flex-1">
          <IconSearch className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-500" />
          <Input
            placeholder="Search doctors by name..."
            className="pl-10"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <Tabs
        defaultValue={Day.MONDAY}
        onValueChange={(value) => setSelectedDay(value as Day)}
      >
        <TabsList className="w-full bg-emerald-50 border">
          {daysOfWeek.map((day) => (
            <TabsTrigger
              key={day}
              value={day}
              className="flex-1 data-[state=active]:bg-emerald-200 data-[state=active]:text-emerald-800"
            >
              {day.charAt(0) + day.slice(1).toLowerCase()}
            </TabsTrigger>
          ))}
        </TabsList>

        {daysOfWeek.map((day) => (
          <TabsContent key={day} value={day} className="mt-4">
            {filteredDoctors.length === 0 ? (
              <div className="text-center py-12 bg-gray-50 rounded-md border">
                <IconSearch className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-1">
                  No doctors found
                </h3>
                <p className="text-sm text-gray-500">
                  Try adjusting your search or filters
                </p>
              </div>
            ) : (
              <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {filteredDoctors.map((doctor) => {
                  const doctorData = doctorSlots.find(
                    (ds) => ds.doctor.id === doctor.id
                  );
                  const availableSlots = (doctorData?.slots[day as Day] ||
                    []) as Slot[];

                  // Filter out slots that already have appointments
                  const openSlots = availableSlots.filter(
                    (slot) =>
                      !slot.appointmentCount || slot.appointmentCount === 0
                  );

                  return (
                    <Card key={doctor.id} className="border-emerald-100">
                      <CardHeader>
                        <CardTitle className="flex justify-between items-center">
                          <span>
                            Dr. {doctor.firstName} {doctor.lastName}
                          </span>
                        </CardTitle>
                        <CardDescription>
                          <div className="flex items-center gap-1 text-emerald-700">
                            <IconUserCheck className="h-4 w-4" />
                            <span>{doctor.gender}</span>
                          </div>
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="pt-4">
                        <h4 className="text-sm font-medium mb-2 flex items-center">
                          <IconClock className="h-4 w-4 mr-1 text-emerald-600" />
                          Available Time Slots
                        </h4>

                        {openSlots.length > 0 ? (
                          <div className="space-y-2">
                            {openSlots.map((slot) => (
                              <Button
                                key={slot.id}
                                variant="outline"
                                className="w-full text-left border-emerald-200 hover:bg-emerald-50"
                                onClick={() =>
                                  handleBookSlot(
                                    doctor.id,
                                    `${doctor.firstName} ${doctor.lastName}`,
                                    slot.id,
                                    day as Day,
                                    slot.startTime,
                                    slot.endTime
                                  )
                                }
                              >
                                <div className="flex items-center w-full">
                                  <IconCalendarEvent className="h-4 w-4 mr-2 text-emerald-600 shrink-0" />
                                  <div className="flex-1">
                                    <div className="font-medium">
                                      {formatTimeRange(
                                        slot.startTime,
                                        slot.endTime
                                      )}
                                    </div>
                                    <div className="text-xs text-gray-500">
                                      Duration:{" "}
                                      {Math.round(
                                        (new Date(slot.endTime).getTime() -
                                          new Date(slot.startTime).getTime()) /
                                          (1000 * 60)
                                      )}{" "}
                                      mins
                                    </div>
                                  </div>
                                </div>
                              </Button>
                            ))}
                          </div>
                        ) : (
                          <p className="text-sm text-gray-500">
                            No available slots for this day
                          </p>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>

      {/* Booking Dialog */}
      <Dialog
        open={isBookingDialogOpen}
        onOpenChange={(open) => {
          setIsBookingDialogOpen(open);
          if (!open) setSelectedSlot(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Book Appointment</DialogTitle>
            <DialogDescription>
              Fill in the details to book your appointment with Dr.{" "}
              {selectedSlot?.doctorName}
            </DialogDescription>
          </DialogHeader>
          {selectedSlot && (
            <BookingForm
              doctorId={selectedSlot.doctorId}
              slotId={selectedSlot.slotId}
              doctorName={selectedSlot.doctorName}
              day={selectedSlot.day}
              startTime={selectedSlot.startTime}
              endTime={selectedSlot.endTime}
              primaryDoctor={primaryDoctor as Doctor}
              onClose={() => setIsBookingDialogOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>

      {/* View All Slots Dialog */}
      <Dialog
        open={isAllSlotsDialogOpen}
        onOpenChange={(open) => {
          setIsAllSlotsDialogOpen(open);
          if (!open) setSelectedDoctor(null);
        }}
      >
        <DialogContent className="sm:max-w-[90vw] md:max-w-[85vw] lg:max-w-[75vw] xl:max-w-5xl p-0 gap-0 overflow-hidden">
          <div className="p-6 pb-0">
            <DialogTitle className="text-xl">
              All Available Slots for Dr. {selectedDoctor?.name}
            </DialogTitle>
            <DialogDescription>
              Select a time slot to book your appointment
            </DialogDescription>
          </div>

          {selectedDoctor && (
            <div className="flex flex-col md:flex-row p-4">
              {/* Vertical Day Tabs */}
              <div className="md:w-48 shrink-0 p-4 bg-emerald-50/50 border-r mt-2">
                <div className="text-sm font-medium text-gray-500 mb-3">
                  Select Day
                </div>
                <div className="flex flex-row md:flex-col gap-2 overflow-x-auto md:overflow-visible pr-2">
                  {daysOfWeek.map((day, index) => (
                    <button
                      key={day}
                      type="button"
                      className={`flex items-center py-2 px-3 rounded-md text-sm w-full transition-colors ${
                        selectedDay === day
                          ? "bg-white border border-emerald-200 shadow-sm text-emerald-700"
                          : "hover:bg-white/60 text-gray-700"
                      }`}
                      onClick={() => setSelectedDay(day as Day)}
                    >
                      <div
                        className={`flex items-center justify-center rounded-full w-6 h-6 text-xs mr-3 ${
                          selectedDay === day
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {index + 1}
                      </div>
                      <span>{day.charAt(0) + day.slice(1).toLowerCase()}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Slots Content */}
              <div className="flex-1 p-6 overflow-y-auto max-h-[60vh]">
                {daysOfWeek.map((day) => {
                  const doctorData = doctorSlots.find(
                    (ds) => ds.doctor.id === selectedDoctor.id
                  );
                  const availableSlots = (doctorData?.slots[day as Day] ||
                    []) as Slot[];

                  // Filter out slots that already have appointments
                  const openSlots = availableSlots.filter(
                    (slot) =>
                      !slot.appointmentCount || slot.appointmentCount === 0
                  );

                  // Don't render if not the selected day
                  if (day !== selectedDay) return null;

                  return (
                    <div key={day} className="space-y-4">
                      <div className="flex items-center">
                        <IconCalendarEvent className="h-5 w-5 text-emerald-600 mr-2" />
                        <h3 className="text-lg font-medium text-gray-900">
                          {day.charAt(0) + day.slice(1).toLowerCase()}
                        </h3>
                      </div>

                      {openSlots.length === 0 ? (
                        <div className="text-center py-8 bg-gray-50 rounded-md">
                          <IconCalendarEvent className="h-8 w-8 text-gray-400 mx-auto mb-2" />
                          <h3 className="text-md font-medium text-gray-700">
                            No available slots for{" "}
                            {day.charAt(0) + day.slice(1).toLowerCase()}
                          </h3>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 gap-3">
                          {openSlots.map((slot) => {
                            // Calculate duration in minutes
                            const durationMins = Math.round(
                              (new Date(slot.endTime).getTime() -
                                new Date(slot.startTime).getTime()) /
                                (1000 * 60)
                            );

                            return (
                              <button
                                key={slot.id}
                                type="button"
                                className="flex items-center p-3 border border-emerald-100 rounded-md bg-white hover:bg-emerald-50 transition-colors"
                                onClick={() => {
                                  handleBookSlot(
                                    selectedDoctor.id,
                                    selectedDoctor.name,
                                    slot.id,
                                    day as Day,
                                    slot.startTime,
                                    slot.endTime
                                  );
                                  setIsAllSlotsDialogOpen(false);
                                }}
                              >
                                <IconCalendarEvent className="h-5 w-5 mr-3 text-emerald-600 shrink-0" />
                                <div className="text-left">
                                  <div className="font-medium text-gray-700">
                                    {formatTimeRange(
                                      slot.startTime,
                                      slot.endTime
                                    )}
                                  </div>
                                  <div className="text-xs text-gray-500 mt-1">
                                    Duration: {durationMins} mins
                                  </div>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex justify-end p-4 bg-gray-50 border-t">
            <Button
              variant="outline"
              onClick={() => setIsAllSlotsDialogOpen(false)}
            >
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function BookingForm({
  doctorId,
  slotId,
  doctorName,
  primaryDoctor,
  day,
  startTime,
  endTime,
  onClose,
}: {
  doctorId: string;
  slotId: string;
  doctorName: string;
  primaryDoctor: Doctor;
  day: Day;
  startTime: Date;
  endTime: Date;
  onClose: () => void;
}) {
  const fetcher = useFetcher<ActionData>();
  const isSubmitting = fetcher.state !== "idle";

  return (
    <fetcher.Form method="post" className="space-y-4">
      <input type="hidden" name="slotId" value={slotId} />
      <input type="hidden" name="doctorId" value={doctorId} />

      <div className="space-y-2">
        <div className="rounded-md bg-emerald-50 p-3 mb-4">
          <div className="text-sm font-medium text-emerald-800 mb-1">
            Appointment Details
          </div>
          <div className="text-sm">
            <p>
              <span className="font-semibold">Primary Doctor:</span> Dr.{" "}
              {primaryDoctor.firstName} {primaryDoctor.lastName}
            </p>
            <p>
              <span className="font-semibold">Doctor:</span> Dr. {doctorName}
            </p>
            <p>
              <span className="font-semibold">Day:</span>{" "}
              {day.charAt(0) + day.slice(1).toLowerCase()}
            </p>
            <p>
              <span className="font-semibold">Time:</span>{" "}
              {format(new Date(startTime), "h:mm a")} -{" "}
              {format(new Date(endTime), "h:mm a")}
            </p>
            <p>
              <span className="font-semibold">Fee:</span> $50.00
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="type">Appointment Type</Label>
            <select
              id="type"
              name="type"
              className={`flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ${
                fetcher.data?.fieldErrors?.type ? "border-red-500" : ""
              }`}
              disabled={isSubmitting}
            >
              <option value="">Select appointment type</option>
              {Object.values(AppointmentType).map((type) => (
                <option key={type} value={type}>
                  {type
                    .split("_")
                    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
                    .join(" ")}
                </option>
              ))}
            </select>
            {fetcher.data?.fieldErrors?.type && (
              <p className="text-xs text-red-500 mt-1">
                {fetcher.data.fieldErrors.type}
              </p>
            )}
          </div>
        </div>
      </div>

      {fetcher.data?.message && !fetcher.data.success && (
        <div className="rounded-md bg-red-50 p-4">
          <div className="flex items-center">
            <div className="flex-shrink-0">
              <svg
                className="h-5 w-5 text-red-400"
                viewBox="0 0 20 20"
                fill="currentColor"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z"
                  clipRule="evenodd"
                />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm font-medium text-red-800">
                {fetcher.data.message}
              </p>
            </div>
          </div>
        </div>
      )}

      <DialogFooter>
        <Button
          type="button"
          variant="outline"
          onClick={onClose}
          disabled={isSubmitting}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          className="bg-emerald-600 hover:bg-emerald-700"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <IconLoader className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            "Book"
          )}
        </Button>
      </DialogFooter>
    </fetcher.Form>
  );
}
