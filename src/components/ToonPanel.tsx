import * as React from "react";
import { Slot } from "radix-ui";
import { cn } from "@/lib/utils";

export interface ToonPanelProps extends React.ComponentProps<"div"> {
  asChild?: boolean;
}

export function ToonPanel({
  className,
  asChild = false,
  ...props
}: ToonPanelProps) {
  //similar like shadcn button
  //there's a support to asChild (default renders a div and with asChild apply styles on children el)
  const Comp = asChild ? Slot.Root : "div";

  return (
    <Comp
      data-slot="toon-panel"
      className={cn(
        "rounded-2xl border-2 border-toon-metal bg-[#151210]/92 shadow-[0_16px_40px_rgba(0,0,0,0.75)]",
        className,
      )}
      {...props}
    />
  );
}
