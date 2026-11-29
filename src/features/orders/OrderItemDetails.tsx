import { useEffect, useState } from "react";
import { DishDetails } from "@/src/features/menu/DishDetails";
import { getMenuItems } from "@/src/features/menu/menu-cache.service";
import type { MenuItem } from "@/src/features/menu/menu.types";
import type { OrderItem } from "./order.types";

export function OrderItemDetails({ item, businessId, canViewMenu, onClose }: {
  item: OrderItem;
  businessId: string;
  canViewMenu: boolean;
  onClose: () => void;
}) {
  const [dish, setDish] = useState<MenuItem | null>(null);
  const [loading, setLoading] = useState(canViewMenu);

  useEffect(() => {
    if (!canViewMenu) return;
    let current = true;

    async function loadDish() {
      try {
        const menu = await getMenuItems(businessId);
        if (current) setDish(menu.find(dish => dish.id === item.menuItemId) ?? null);
      } catch {
        // The saved order line can still be viewed if the menu cannot be loaded.
      } finally {
        if (current) setLoading(false);
      }
    }

    void loadDish();
    return () => { current = false; };
  }, [businessId, canViewMenu, item.menuItemId]);

  return (
    <DishDetails
      item={{
        name: item.name,
        price: item.unitPrice,
        imageUrl: dish?.imageUrl ?? null,
        description: dish?.description ?? null,
        videoUrl: dish?.videoUrl,
        gifUrl: dish?.gifUrl,
      }}
      orderLine={item}
      descriptionFallback={loading ? "Loading current menu details…" : "No current menu description is available."}
      onClose={onClose}
    />
  );
}
