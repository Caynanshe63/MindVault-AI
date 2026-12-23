import { BookOpen, Briefcase, Code, Lightbulb } from "lucide-react";
import type { CollectionIcon } from "./collections.api";

export const collectionIcons: Record<CollectionIcon, typeof BookOpen> = {
  book: BookOpen,
  code: Code,
  idea: Lightbulb,
  work: Briefcase,
};

export const collectionIconLabels: Record<CollectionIcon, string> = {
  book: "Learning",
  code: "Code",
  idea: "Ideas",
  work: "Work",
};
