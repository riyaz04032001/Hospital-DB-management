import { Day } from "@prisma/client";
import { db } from "~/lib/prisma.server";

/**
 * Get patient slots for a specific doctor
 */
export async function getPatientSlotsByDoctor(doctorId: string) {
  const slots = await db.patientSlots.findMany({
    where: {
      doctorId,
    },
    orderBy: [
      // Order by day of week
      {
        day: "asc",
      },
      // Then by start time
      {
        startTime: "asc",
      },
    ],
  });

  return slots;
}

/**
 * Get patient slots grouped by day
 */
export async function getPatientSlotsByDoctorGroupedByDay(doctorId: string) {
  const slots = await getPatientSlotsByDoctor(doctorId);

  // Group slots by day
  const slotsByDay = slots.reduce((acc, slot) => {
    const day = slot.day;
    if (!acc[day]) {
      acc[day] = [];
    }
    acc[day].push(slot);
    return acc;
  }, {} as Record<Day, typeof slots>);

  return slotsByDay;
}

/**
 * Get doctor's availability ranges
 */
export async function getDoctorAvailability(doctorId: string) {
  const availability = await db.doctorAvailability.findMany({
    where: {
      doctorId,
    },
    orderBy: [
      // Order by day of week
      {
        day: "asc",
      },
      // Then by start time
      {
        startTime: "asc",
      },
    ],
  });

  return availability;
}

/**
 * Get doctor's availability grouped by day
 */
export async function getDoctorAvailabilityGroupedByDay(doctorId: string) {
  const availability = await getDoctorAvailability(doctorId);

  // Group availability by day
  const availabilityByDay = availability.reduce((acc, avail) => {
    const day = avail.day;
    if (!acc[day]) {
      acc[day] = [];
    }
    acc[day].push(avail);
    return acc;
  }, {} as Record<Day, typeof availability>);

  return availabilityByDay;
}

/**
 * Check if a time range conflicts with existing availability
 */
export async function checkAvailabilityTimeConflict({
  doctorId,
  day,
  startTime,
  endTime,
  excludeAvailabilityId,
}: {
  doctorId: string;
  day: Day;
  startTime: Date;
  endTime: Date;
  excludeAvailabilityId?: string;
}) {
  // Get all availability ranges for the doctor on the same day
  const existingAvailability = await db.doctorAvailability.findMany({
    where: {
      doctorId,
      day,
      id: excludeAvailabilityId ? { not: excludeAvailabilityId } : undefined,
    },
    select: {
      id: true,
      startTime: true,
      endTime: true,
    },
  });

  // Extract just the hours and minutes for comparison (ignoring date)
  const newStartHours = startTime.getHours();
  const newStartMinutes = startTime.getMinutes();
  const newEndHours = endTime.getHours();
  const newEndMinutes = endTime.getMinutes();

  // Convert to minutes since midnight for easier comparison
  const newStartMinutesSinceMidnight = newStartHours * 60 + newStartMinutes;
  const newEndMinutesSinceMidnight = newEndHours * 60 + newEndMinutes;

  // Check for overlaps between the new range and existing ranges
  const hasConflict = existingAvailability.some((avail) => {
    const existingStartHours = new Date(avail.startTime).getHours();
    const existingStartMinutes = new Date(avail.startTime).getMinutes();
    const existingEndHours = new Date(avail.endTime).getHours();
    const existingEndMinutes = new Date(avail.endTime).getMinutes();

    // Convert to minutes since midnight
    const existingStartMinutesSinceMidnight =
      existingStartHours * 60 + existingStartMinutes;
    const existingEndMinutesSinceMidnight =
      existingEndHours * 60 + existingEndMinutes;

    // Two time ranges overlap if one starts before the other ends and ends after the other starts
    const overlaps =
      newStartMinutesSinceMidnight < existingEndMinutesSinceMidnight &&
      newEndMinutesSinceMidnight > existingStartMinutesSinceMidnight;

    return overlaps;
  });

  return hasConflict;
}

/**
 * Convert a date to minutes since midnight (ignoring date part)
 */
function getMinutesSinceMidnight(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/**
 * Create a new availability range
 */
export async function createAvailability(data: {
  doctorId: string;
  day: Day;
  startTime: Date;
  endTime: Date;
}) {
  const { doctorId, day, startTime, endTime } = data;

  // Validate time range using minutes since midnight
  const startMinutes = getMinutesSinceMidnight(startTime);
  const endMinutes = getMinutesSinceMidnight(endTime);

  if (startMinutes >= endMinutes) {
    throw new Error("Start time must be before end time");
  }

  // Check for time conflicts
  const hasConflict = await checkAvailabilityTimeConflict({
    doctorId,
    day,
    startTime,
    endTime,
  });

  if (hasConflict) {
    throw new Error("This time range conflicts with existing availability");
  }

  // Create the availability range
  const availability = await db.doctorAvailability.create({
    data: {
      day,
      startTime,
      endTime,
      doctor: {
        connect: {
          id: doctorId,
        },
      },
    },
  });

  // Calculate the number of 20-minute slots that can fit in the availability range
  const totalMinutes = endMinutes - startMinutes;
  const slotDuration = 20; // 20 minutes per slot
  const numberOfSlots = Math.floor(totalMinutes / slotDuration);

  // Create 20-minute slots within the availability range
  for (let i = 0; i < numberOfSlots; i++) {
    const slotStartTime = new Date(startTime);
    slotStartTime.setMinutes(startTime.getMinutes() + i * slotDuration);

    const slotEndTime = new Date(slotStartTime);
    slotEndTime.setMinutes(slotStartTime.getMinutes() + slotDuration);

    await db.patientSlots.create({
      data: {
        day,
        startTime: slotStartTime,
        endTime: slotEndTime,
        doctor: {
          connect: {
            id: doctorId,
          },
        },
        availability: {
          connect: {
            id: availability.id,
          },
        },
      },
    });
  }

  return availability;
}

/**
 * Update an existing availability range
 */
export async function updateAvailability(
  id: string,
  data: {
    day?: Day;
    startTime?: Date;
    endTime?: Date;
  }
) {
  const { day, startTime, endTime } = data;

  // If both times are provided, validate the range using minutes since midnight
  if (startTime && endTime) {
    const startMinutes = getMinutesSinceMidnight(startTime);
    const endMinutes = getMinutesSinceMidnight(endTime);

    if (startMinutes >= endMinutes) {
      throw new Error("Start time must be before end time");
    }
  }

  // Get the current availability data
  const currentAvailability = await db.doctorAvailability.findUnique({
    where: { id },
    select: {
      doctorId: true,
      day: true,
      startTime: true,
      endTime: true,
    },
  });

  if (!currentAvailability) {
    throw new Error("Availability not found");
  }

  // Check for time conflicts
  const hasConflict = await checkAvailabilityTimeConflict({
    doctorId: currentAvailability.doctorId,
    day: day || currentAvailability.day,
    startTime: startTime || currentAvailability.startTime,
    endTime: endTime || currentAvailability.endTime,
    excludeAvailabilityId: id,
  });

  if (hasConflict) {
    throw new Error("This time range conflicts with existing availability");
  }

  // Update the availability range
  const availability = await db.doctorAvailability.update({
    where: {
      id,
    },
    data: {
      ...(day && { day }),
      ...(startTime && { startTime }),
      ...(endTime && { endTime }),
    },
  });

  // Delete existing slots
  await db.patientSlots.deleteMany({
    where: {
      availabilityId: id,
    },
  });

  // Create new slots
  const startMinutes = getMinutesSinceMidnight(
    startTime || currentAvailability.startTime
  );
  const endMinutes = getMinutesSinceMidnight(
    endTime || currentAvailability.endTime
  );
  const totalMinutes = endMinutes - startMinutes;
  const slotDuration = 20; // 20 minutes per slot
  const numberOfSlots = Math.floor(totalMinutes / slotDuration);

  for (let i = 0; i < numberOfSlots; i++) {
    const slotStartTime = new Date(startTime || currentAvailability.startTime);
    slotStartTime.setMinutes(slotStartTime.getMinutes() + i * slotDuration);

    const slotEndTime = new Date(slotStartTime);
    slotEndTime.setMinutes(slotStartTime.getMinutes() + slotDuration);

    await db.patientSlots.create({
      data: {
        day: day || currentAvailability.day,
        startTime: slotStartTime,
        endTime: slotEndTime,
        doctor: {
          connect: {
            id: currentAvailability.doctorId,
          },
        },
        availability: {
          connect: {
            id,
          },
        },
      },
    });
  }

  return availability;
}

/**
 * Delete an availability range
 */
export async function deleteAvailability(id: string) {
  // Check if any slots in this availability have appointments
  const appointments = await db.appointment.count({
    where: {
      slot: {
        availabilityId: id,
      },
    },
  });

  if (appointments > 0) {
    throw new Error("Cannot delete availability that has appointments");
  }

  // Delete all slots in this availability
  await db.patientSlots.deleteMany({
    where: {
      availabilityId: id,
    },
  });

  // Delete the availability
  return db.doctorAvailability.delete({
    where: {
      id,
    },
  });
}

/**
 * Get all days of the week in order
 */
export function getDaysOfWeek() {
  return [
    Day.MONDAY,
    Day.TUESDAY,
    Day.WEDNESDAY,
    Day.THURSDAY,
    Day.FRIDAY,
    Day.SATURDAY,
    Day.SUNDAY,
  ];
}

/**
 * Format time for display (HH:MM AM/PM)
 */
export function formatTime(date: Date) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}
