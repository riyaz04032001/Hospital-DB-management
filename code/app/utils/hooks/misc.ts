export function formatDate(
  date: Date | string,
  options?: Intl.DateTimeFormatOptions
) {
  if (!date) return "";

  let dateObj: Date;

  if (typeof date === "string") {
    // Parse the date string, adjusting for timezone issues
    // For dates without time components, use YYYY-MM-DD format to ensure correct date
    if (date.includes("T00:00:00")) {
      const [year, month, day] = date.split("T")[0].split("-").map(Number);
      dateObj = new Date(year, month - 1, day);
    } else {
      dateObj = new Date(date);
    }
  } else {
    // When dealing with Date objects from MongoDB, we need to ensure they're not affected by timezone
    // Create a new date with just the date part (year, month, day) to prevent timezone shifts
    dateObj = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    ...options,
  }).format(dateObj);
}
// Convert date format from ISO string to YYYY-MM-DD for the date input
export const formatDateForInput = (dateString?: string | null) => {
  if (!dateString) return "";
  try {
    const date = new Date(dateString);
    return date.toISOString().split("T")[0];
  } catch (_e) {
    return "";
  }
};
