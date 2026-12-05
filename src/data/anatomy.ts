import type { AnatomyVisual } from "../types";

/**
 * Anatomy renders used across the public site. They are illustrations, not
 * diagnostic imagery.
 */
export const ANATOMY_VISUALS: AnatomyVisual[] = [
  {
    id: "body",
    name: "Human Body",
    caption: "Full-body view with the joint landmarks the rehabilitation tracker follows.",
    image: "/media/anatomy-body.webp",
    alt: "Translucent blue 3D human body illustration with highlighted joints",
  },
  {
    id: "heart",
    name: "Heart & Lungs",
    caption: "Cardiorespiratory anatomy behind the live monitor.",
    image: "/media/anatomy-heart-lungs.webp",
    alt: "3D illustration of a glowing red heart inside translucent blue lungs",
  },
  {
    id: "lungs",
    name: "Lungs",
    caption: "Airway tree and lung volume view used for respiratory context.",
    image: "/media/anatomy-lungs.webp",
    alt: "Translucent blue 3D lungs illustration with a glowing bronchial tree",
  },
  {
    id: "joint",
    name: "Musculoskeletal",
    caption: "Shoulder joint - the abduction angle tracked during rehab exercises.",
    image: "/media/anatomy-joint.webp",
    alt: "3D shoulder joint illustration with glowing cartilage and motion arcs",
  },
];
