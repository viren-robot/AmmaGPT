import type { MetadataRoute } from "next";

/** Lets parents and children add AmmaGPT to their phone's home screen, where it opens like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AmmaGPT: a home tutor for your child",
    short_name: "AmmaGPT",
    description: "An AI home tutor that follows your child's grade and board, with quizzes, chapter practice and weekly progress reports.",
    start_url: "/learn",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#fbf6ee",
    theme_color: "#fbf6ee",
    categories: ["education", "kids"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
