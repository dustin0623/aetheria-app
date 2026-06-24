import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Normalize an imported image (Next.js `StaticImageData`) or a plain URL string
 * down to a usable URL string for `<img src>` / CSS `url()`.
 */
export function imgSrc(
  img: string | { src: string } | null | undefined,
): string {
  if (!img) return "";
  return typeof img === "string" ? img : img.src;
}
