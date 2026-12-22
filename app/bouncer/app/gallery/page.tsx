import { notFound } from "next/navigation";
import Gallery from "./gallery";

export const metadata = {
  title: "Lantern Alley · Sanjay",
  robots: { index: false },
};
export const viewport = { viewportFit: "cover", themeColor: "#181715" };

export default function Page() {
  // The exhibition assets are private and only available in local development.
  if (process.env.NODE_ENV === "production") notFound();
  return <Gallery />;
}
