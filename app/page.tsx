import { redirect } from "next/navigation";

// Anoos Replies is a private tool for its owner's accounts, so there is no
// public landing page: the root opens the dashboard (which sends signed-out
// visitors to the sign-in screen).
export default function Home() {
  redirect("/dashboard");
}
