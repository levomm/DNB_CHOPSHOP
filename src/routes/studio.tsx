import { createFileRoute } from "@tanstack/react-router";
import Studio from "@/components/studio/Studio";

export const Route = createFileRoute("/studio")({
  head: () => ({
    meta: [
      { title: "Studio · CHOPSHOP" },
      { name: "description", content: "Chop, loop, and build drum-and-bass ideas from your sample." },
    ],
  }),
  component: Studio,
});
