import { Day } from "@prisma/client";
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
import { getUserId } from "~/lib/session.server";
import {
  createAvailability,
  deleteAvailability,
  formatTime,
  getDaysOfWeek,
  getDoctorAvailabilityGroupedByDay,
  updateAvailability,
} from "~/lib/patient-slots.server";
import { db } from "~/lib/prisma.server";
import {
  data,
  type ActionFunctionArgs,
  type LoaderFunctionArgs,
} from "react-router";
import {
  Form,
  useActionData,
  useLoaderData,
  useNavigation,
} from "react-router";

// Schema for creating/updating availability
const AvailabilitySchema = z.object({
  availabilityId: z.string().optional(),
  day: z.nativeEnum(Day),
  startTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  endTime: z.string().regex(/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/),
  action: z.enum(["create", "update", "delete"]),
});

type Availability = {
  id: string;
  day: Day;
  startTime: Date;
  endTime: Date;
  doctorId: string;
  createdAt: Date;
  updatedAt: Date;
};

type ActionData = {
  success?: boolean;
  error?: string;
};

export async function loader({ request }: LoaderFunctionArgs) {
  const userId = await getUserId(request);
  if (!userId) {
    throw new Error("Not authenticated");
  }

  const doctor = await db.doctor.findUnique({
    where: { id: userId },
  });

  if (!doctor) {
    throw new Error("Doctor not found");
  }

  const availabilityByDay = await getDoctorAvailabilityGroupedByDay(doctor.id);

  return data({
    availabilityByDay,
    days: getDaysOfWeek(),
  });
}

export async function action({ request }: ActionFunctionArgs) {
  const userId = await getUserId(request);
  if (!userId) {
    throw new Error("Not authenticated");
  }

  const doctor = await db.doctor.findUnique({
    where: { id: userId },
  });

  if (!doctor) {
    throw new Error("Doctor not found");
  }

  const formData = await request.formData();
  const formEntries = Object.fromEntries(formData);

  try {
    const validatedData = AvailabilitySchema.parse(formEntries);

    if (validatedData.action === "create") {
      // Check if availability already exists for this day
      const existingAvailability = await db.doctorAvailability.findFirst({
        where: {
          doctorId: doctor.id,
          day: validatedData.day,
        },
      });

      if (existingAvailability) {
        return data(
          {
            error: `You already have availability set for ${validatedData.day}. Please update the existing one instead.`,
          } as ActionData,
          { status: 400 }
        );
      }

      const startTime = new Date();
      const [startHours, startMinutes] = validatedData.startTime.split(":");
      startTime.setHours(parseInt(startHours), parseInt(startMinutes), 0, 0);

      const endTime = new Date();
      const [endHours, endMinutes] = validatedData.endTime.split(":");
      endTime.setHours(parseInt(endHours), parseInt(endMinutes), 0, 0);

      await createAvailability({
        doctorId: doctor.id,
        day: validatedData.day,
        startTime,
        endTime,
      });

      return data({ success: true } as ActionData);
    }

    if (validatedData.action === "update" && validatedData.availabilityId) {
      const startTime = new Date();
      const [startHours, startMinutes] = validatedData.startTime.split(":");
      startTime.setHours(parseInt(startHours), parseInt(startMinutes), 0, 0);

      const endTime = new Date();
      const [endHours, endMinutes] = validatedData.endTime.split(":");
      endTime.setHours(parseInt(endHours), parseInt(endMinutes), 0, 0);

      await updateAvailability(validatedData.availabilityId, {
        day: validatedData.day,
        startTime,
        endTime,
      });

      return data({ success: true } as ActionData);
    }

    if (validatedData.action === "delete" && validatedData.availabilityId) {
      await deleteAvailability(validatedData.availabilityId);
      return data({ success: true } as ActionData);
    }

    return data({ error: "Invalid action" } as ActionData, { status: 400 });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return data({ error: error.errors[0].message } as ActionData, {
        status: 400,
      });
    }
    if (error instanceof Error) {
      return data({ error: error.message } as ActionData, { status: 400 });
    }
    return data({ error: "Something went wrong" } as ActionData, {
      status: 500,
    });
  }
}

function formatTimeForInput(date?: Date): string {
  if (!date) return "";
  const hours = date.getHours().toString().padStart(2, "0");
  const minutes = date.getMinutes().toString().padStart(2, "0");
  return `${hours}:${minutes}`;
}

function AvailabilityForm({
  defaultValues,
  isUpdate = false,
}: {
  defaultValues?: {
    id?: string;
    day?: Day;
    startTime?: Date;
    endTime?: Date;
  };
  isUpdate?: boolean;
}) {
  const actionData = useActionData() as ActionData | undefined;
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  return (
    <Form method="post" className="space-y-4">
      {defaultValues?.id && (
        <input type="hidden" name="availabilityId" value={defaultValues.id} />
      )}
      <input
        type="hidden"
        name="action"
        value={defaultValues?.id ? "update" : "create"}
      />
      <input type="hidden" name="day" value={defaultValues?.day || ""} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {!isUpdate && (
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="day">Day</Label>
            <Select
              name="day"
              defaultValue={defaultValues?.day}
              disabled={isSubmitting}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select day" />
              </SelectTrigger>
              <SelectContent>
                {getDaysOfWeek().map((day) => (
                  <SelectItem key={day} value={day}>
                    {day.charAt(0) + day.slice(1).toLowerCase()}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        <div className="space-y-2">
          <Label htmlFor="startTime">Available from</Label>
          <Input
            type="time"
            id="startTime"
            name="startTime"
            defaultValue={formatTimeForInput(defaultValues?.startTime)}
            disabled={isSubmitting}
            required
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="endTime">Available until</Label>
          <Input
            type="time"
            id="endTime"
            name="endTime"
            defaultValue={formatTimeForInput(defaultValues?.endTime)}
            disabled={isSubmitting}
            required
          />
        </div>
      </div>

      {!isUpdate && (
        <div className="bg-blue-50 p-4 rounded-md mt-4">
          <p className="text-sm text-blue-700">
            Your availability will be automatically broken down into 20-minute
            slots for patients to book.
          </p>
        </div>
      )}

      <div className="flex justify-end space-x-2">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="bg-green-600 hover:bg-green-700 text-white"
        >
          {isSubmitting
            ? "Saving..."
            : isUpdate
            ? "Update"
            : "Add Availability"}
        </Button>
      </div>

      {actionData?.error && (
        <p className="text-sm text-red-500">{actionData.error}</p>
      )}
    </Form>
  );
}

function DeleteForm({ availabilityId }: { availabilityId: string }) {
  const actionData = useActionData() as ActionData | undefined;
  const navigation = useNavigation();
  const isSubmitting = navigation.state === "submitting";

  return (
    <Form method="post">
      <input type="hidden" name="availabilityId" value={availabilityId} />
      <input type="hidden" name="action" value="delete" />
      <Button
        type="submit"
        variant="destructive"
        size="sm"
        disabled={isSubmitting}
        className="bg-red-600 hover:bg-red-700 text-white"
      >
        {isSubmitting ? "Deleting..." : "Delete"}
      </Button>
      {actionData?.error && (
        <p className="text-sm text-red-500">{actionData.error}</p>
      )}
    </Form>
  );
}

export default function PatientSlots() {
  const loaderData = useLoaderData() as {
    availabilityByDay: Record<Day, Availability[]>;
    days: Day[];
  };

  const { availabilityByDay, days } = loaderData;

  return (
    <div className="container mx-auto py-8 px-4">
      <div className="mb-8">
        <h1 className="text-2xl font-bold mb-4">Manage Weekly Availability</h1>
        <p className="text-gray-600">
          Set your availability for each day of the week. You can add one
          availability range per day.
        </p>
      </div>

      <div className="space-y-8">
        {days.map((day: Day) => {
          const availability = availabilityByDay[day] || [];
          const hasAvailability = availability.length > 0;
          const avail = availability[0]; // There will only be one availability per day

          return (
            <div key={day} className="border rounded-lg p-6 shadow-sm">
              <h2 className="text-xl font-semibold mb-4">
                {day.charAt(0) + day.slice(1).toLowerCase()}
              </h2>

              {hasAvailability ? (
                <div className="bg-white rounded-lg p-4 border">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                    <div>
                      <div className="flex items-center">
                        <div className="w-3 h-3 bg-green-500 rounded-full mr-2"></div>
                        <p className="font-medium">
                          Available {formatTime(avail.startTime)} -{" "}
                          {formatTime(avail.endTime)}
                        </p>
                      </div>
                      <p className="text-sm text-gray-500 mt-2">
                        Creates{" "}
                        {Math.floor(
                          (avail.endTime.getHours() * 60 +
                            avail.endTime.getMinutes() -
                            (avail.startTime.getHours() * 60 +
                              avail.startTime.getMinutes())) /
                            20
                        )}{" "}
                        slots of 20 minutes each
                      </p>
                    </div>

                    <div className="mt-4 md:mt-0 space-y-4">
                      <div className="border p-4 rounded-lg">
                        <h3 className="font-medium mb-3">
                          Update Availability
                        </h3>
                        <AvailabilityForm
                          defaultValues={{
                            id: avail.id,
                            day: avail.day,
                            startTime: avail.startTime,
                            endTime: avail.endTime,
                          }}
                          isUpdate={true}
                        />
                      </div>
                      <div className="flex justify-end">
                        <DeleteForm availabilityId={avail.id} />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="bg-white border rounded-lg p-6">
                  <p className="text-gray-500 mb-4">
                    No availability set for this day
                  </p>
                  <div className="border p-4 rounded-lg bg-gray-50">
                    <h3 className="font-medium mb-3">Add Availability</h3>
                    <AvailabilityForm defaultValues={{ day }} />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
