import ComingSoonScreen from "@/src/components/ComingSoonScreen";
import PermissionGuard from "@/src/components/PermissionGuard";
import { PERMISSIONS } from "@/src/constants/permissions";

export default function FlyerPreviewScreen() {
  return (
    <PermissionGuard
      permission={PERMISSIONS.GENERATE_FLYER}
    >
      <ComingSoonScreen
        title="Flyer"
        description="Flyer creation will be implemented in Part 9E."
      />
    </PermissionGuard>
  );
}