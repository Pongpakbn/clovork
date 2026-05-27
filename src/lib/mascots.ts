export type MascotType = "party_blob" | "cat_tap" | "mario_yoshi" | "duck" | "custom"

export const MASCOT_OPTIONS: { id: MascotType; name: string; src: string }[] = [
  { id: "party_blob", name: "Party Blob", src: "/img/party_blob.gif" },
  { id: "cat_tap", name: "Cat Tap", src: "/img/cat_tap.gif" },
  { id: "mario_yoshi", name: "Mario & Yoshi", src: "/img/mario-yoshi.gif" },
  { id: "duck", name: "Duck", src: "/img/duck.gif" },
  { id: "custom", name: "Custom", src: "" },
]
