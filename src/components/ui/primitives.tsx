"use client";

import * as React from "react";
import * as SliderPrimitive from "@radix-ui/react-slider";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as AccordionPrimitive from "@radix-ui/react-accordion";
import { ChevronDown, X } from "lucide-react";
import { cn } from "@/lib/utils";

/* Slider */
export const StudioSlider = React.forwardRef<
  React.ComponentRef<typeof SliderPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SliderPrimitive.Root
    ref={ref}
    className={cn("relative flex w-full touch-none select-none items-center py-1", className)}
    {...props}
  >
    <SliderPrimitive.Track className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-white/10">
      <SliderPrimitive.Range className="absolute h-full bg-gradient-to-r from-cyan-400 to-violet-500" />
    </SliderPrimitive.Track>
    <SliderPrimitive.Thumb className="block h-3.5 w-3.5 rounded-full border border-cyan-300/80 bg-[#0d0e18] shadow-[0_0_10px_rgba(6,182,212,0.55)] ring-offset-background transition-transform hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400" />
  </SliderPrimitive.Root>
));
StudioSlider.displayName = "StudioSlider";

/* Switch */
export const StudioSwitch = React.forwardRef<
  React.ComponentRef<typeof SwitchPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof SwitchPrimitive.Root>
>(({ className, ...props }, ref) => (
  <SwitchPrimitive.Root
    ref={ref}
    className={cn(
      "peer inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border border-white/15 bg-white/10 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 data-[state=checked]:border-cyan-400/60 data-[state=checked]:bg-gradient-to-r data-[state=checked]:from-cyan-500 data-[state=checked]:to-violet-600",
      className
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb className="pointer-events-none block h-3.5 w-3.5 rounded-full bg-white shadow transition-transform data-[state=checked]:translate-x-[17px] data-[state=unchecked]:translate-x-[2px]" />
  </SwitchPrimitive.Root>
));
StudioSwitch.displayName = "StudioSwitch";

/* Tabs */
export const StudioTabs = TabsPrimitive.Root;
export const StudioTabsList = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.List>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.List>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.List
    ref={ref}
    className={cn("inline-flex items-center rounded-xl border border-white/10 bg-white/[0.04] p-1", className)}
    {...props}
  />
));
StudioTabsList.displayName = "StudioTabsList";

export const StudioTabsTrigger = React.forwardRef<
  React.ComponentRef<typeof TabsPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(({ className, ...props }, ref) => (
  <TabsPrimitive.Trigger
    ref={ref}
    className={cn(
      "inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-lg px-2 py-1.5 text-[11px] font-medium text-slate-400 transition-all hover:text-white data-[state=active]:bg-gradient-to-r data-[state=active]:from-cyan-500/20 data-[state=active]:to-violet-500/25 data-[state=active]:text-cyan-200 data-[state=active]:shadow-[inset_0_0_0_1px_rgba(6,182,212,0.4)]",
      className
    )}
    {...props}
  />
));
StudioTabsTrigger.displayName = "StudioTabsTrigger";

export const StudioTabsContent = TabsPrimitive.Content;

/* Dialog */
export const StudioDialog = DialogPrimitive.Root;
export const StudioDialogTrigger = DialogPrimitive.Trigger;
export const StudioDialogClose = DialogPrimitive.Close;

export const StudioDialogContent = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <DialogPrimitive.Portal>
    <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md" />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        "glass-panel-strong fixed left-1/2 top-1/2 z-50 w-[95vw] max-w-xl -translate-x-1/2 -translate-y-1/2 rounded-2xl p-6 text-white shadow-[0_24px_80px_rgba(0,0,0,0.85)] focus:outline-none",
        className
      )}
      {...props}
    >
      {children}
      <DialogPrimitive.Close
        aria-label="Close modal"
        className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-white/10 hover:text-white"
      >
        <X className="h-4 w-4" />
      </DialogPrimitive.Close>
    </DialogPrimitive.Content>
  </DialogPrimitive.Portal>
));
StudioDialogContent.displayName = "StudioDialogContent";

export const StudioDialogTitle = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title ref={ref} className={cn("font-display text-xl font-bold text-white", className)} {...props} />
));
StudioDialogTitle.displayName = "StudioDialogTitle";

export const StudioDialogDescription = React.forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description ref={ref} className={cn("text-sm text-slate-400", className)} {...props} />
));
StudioDialogDescription.displayName = "StudioDialogDescription";

/* Accordion */
export const CosmicAccordion = AccordionPrimitive.Root;
export const CosmicAccordionItem = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Item>
>(({ className, ...props }, ref) => (
  <AccordionPrimitive.Item
    ref={ref}
    className={cn("glass-panel overflow-hidden rounded-2xl transition-colors data-[state=open]:border-cyan-400/35", className)}
    {...props}
  />
));
CosmicAccordionItem.displayName = "CosmicAccordionItem";

export const CosmicAccordionTrigger = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Trigger>
>(({ className, children, ...props }, ref) => (
  <AccordionPrimitive.Header className="flex">
    <AccordionPrimitive.Trigger
      ref={ref}
      className={cn(
        "group flex flex-1 items-center justify-between px-6 py-4 text-left text-sm font-semibold text-white transition hover:text-cyan-200 sm:text-base",
        className
      )}
      {...props}
    >
      {children}
      <ChevronDown className="h-4 w-4 shrink-0 text-cyan-400 transition-transform duration-200 group-data-[state=open]:rotate-180" />
    </AccordionPrimitive.Trigger>
  </AccordionPrimitive.Header>
));
CosmicAccordionTrigger.displayName = "CosmicAccordionTrigger";

export const CosmicAccordionContent = React.forwardRef<
  React.ComponentRef<typeof AccordionPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof AccordionPrimitive.Content>
>(({ className, children, ...props }, ref) => (
  <AccordionPrimitive.Content
    ref={ref}
    className={cn("accordion-content overflow-hidden text-sm leading-relaxed text-slate-300", className)}
    {...props}
  >
    <div className="px-6 pb-5 pt-0.5">{children}</div>
  </AccordionPrimitive.Content>
));
CosmicAccordionContent.displayName = "CosmicAccordionContent";
