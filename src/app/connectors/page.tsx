import { redirect } from "next/navigation";

/** Short link to the Connectors screen (for app listings that don't allow query strings). */
export default function ConnectorsShortcut() {
  redirect("/learn?tab=connectors");
}
