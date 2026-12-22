import Gallery from "./gallery";

export const metadata = {
  title: "Lantern Alley · Sanjay",
  description:
    "Walk through a 3D gallery built around Lantern Alley, a darkroom print by Sanjay.",
};
export const viewport = { viewportFit: "cover", themeColor: "#181715" };

export default function Page() {
  return <Gallery />;
}
