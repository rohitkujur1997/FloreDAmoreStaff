import { Redirect } from "expo-router";

// Preview is part of the permission-guarded flyer workflow.
export default function FlyerPreviewScreen() {
  return <Redirect href="/flyers" />;
}
