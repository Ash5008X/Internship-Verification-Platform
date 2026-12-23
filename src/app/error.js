"use client";

import RouteError from "@/components/shared/errors/RouteError";

export default function Error({ error, reset }) {
  return (
    <RouteError
      error={error}
      reset={reset}
      title="Trustern couldn't load"
      description="An unexpected application error occurred. Try again, or reload Trustern."
    />
  );
}
