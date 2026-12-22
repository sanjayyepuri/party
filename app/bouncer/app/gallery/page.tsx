import Gallery from "./gallery";

export const metadata = {
  manifest: "/gallery.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Lantern Alley",
    statusBarStyle: "black-translucent",
  },
  title: "Lantern Alley · Sanjay",
  description:
    "Walk through a 3D gallery built around Lantern Alley, a darkroom print by Sanjay.",
};
export const viewport = { viewportFit: "cover" };

export default function Page() {
  return <Gallery />;
}
