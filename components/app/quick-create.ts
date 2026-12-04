import { UserPlus, CircleDot, CalendarPlus, NotebookPen, ListPlus, Mic, Send } from "lucide-react";

/**
 * Quick-create destinations. Pages honor these query params:
 *   /app/clients/new                      — new client wizard (Workflow A)
 *   /app/charts/new?client=<id>           — create chart
 *   /app/consultations?new=1&client=<id>  — open "New Consultation" dialog
 *   /app/observations?new=1&chart=<id>    — open a new observation in the editor
 *   /app/tasks?new=1&client=<id>          — open "New Task" dialog
 *   /app/studio?client=<id>&chart=<id>    — recording studio, preselected
 *   /app/delivery?new=1&client=<id>       — open "New Delivery" flow
 */
export const QUICK_CREATE = [
  { label: "Add Client", href: "/app/clients/new", icon: UserPlus },
  { label: "Create Chart", href: "/app/charts/new", icon: CircleDot },
  { label: "Schedule Consultation", href: "/app/consultations?new=1", icon: CalendarPlus },
  { label: "Add Observation", href: "/app/observations?new=1", icon: NotebookPen },
  { label: "New Task", href: "/app/tasks?new=1", icon: ListPlus },
  { label: "Record Reading", href: "/app/studio", icon: Mic },
  { label: "Deliver Reading", href: "/app/delivery?new=1", icon: Send },
];
