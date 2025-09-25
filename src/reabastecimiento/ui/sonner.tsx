import { Toaster as Sonner, toast } from "sonner";
import React from "react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

export const Toaster = ({ ...props }: ToasterProps) => (
  <Sonner
    className="toaster group"
    toastOptions={{
      classNames: {
        toast: "group toast bg-white text-gray-900 border shadow-lg",
        description: "text-gray-600",
        actionButton: "bg-blue-600 text-white",
        cancelButton: "bg-gray-100 text-gray-700",
      },
    }}
    {...props}
  />
);

export { toast };

