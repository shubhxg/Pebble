"use client";
/** Passes files from the Home drop zone to the tool the person picks, without uploading anything. */
let pending: File[] = [];
export const setPending = (files: File[]) => {
  pending = files;
};
export const takePending = (): File[] => {
  const f = pending;
  pending = [];
  return f;
};
