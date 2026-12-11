import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// Utility function to merge class names with tailwind-merge
const cn = (...classes) => {
  return twMerge(clsx(classes));
};

// Create URL-friendly slug from doctor name
export const createDoctorSlug = (doctor) => {
  if (!doctor) return '';
  const name = doctor.name || `${doctor.first_name || ''} ${doctor.last_name || ''}`.trim();
  if (!name) return '';
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
};

export { cn };
