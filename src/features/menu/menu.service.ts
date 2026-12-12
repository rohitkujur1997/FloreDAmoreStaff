import { readPresentation, type Presentation } from "../cinematic/presentation";
import { normalizeMenuMediaUrl, validateMenuDetails } from "./menu.validation";
import {
    collection,
    doc,
    getDocsFromServer,
    serverTimestamp,
    setDoc,
    updateDoc,
} from "firebase/firestore";

import {
    db,
} from "@/src/config/firebase";

import type {
    MenuCategory,
    MenuItem,
    MenuItemTaxMode,
} from "./menu.types";


/*
 * =====================================================
 * REFERENCES
 * =====================================================
 */

function categoryCollection(
  businessId: string
) {
  return collection(
    db,
    "businesses",
    businessId,
    "menuCategories"
  );
}


function itemCollection(
  businessId: string
) {
  return collection(
    db,
    "businesses",
    businessId,
    "menuItems"
  );
}


/*
 * =====================================================
 * NORMALIZE MENU ITEM
 * =====================================================
 *
 * Existing Firestore menu items were created before
 * tax / stock / favourite fields existed.
 *
 * We therefore provide safe defaults while reading.
 *
 * Defaults:
 *
 * taxMode      = inclusive
 * taxRate      = 5
 * taxName      = GST
 * trackStock   = false
 * stockQuantity = null
 * favourite    = false
 * =====================================================
 */

function normalizeMenuItem(
  itemDocument: {
    id: string;

    data: () => {
      [key: string]:
        unknown;
    };
  }
): MenuItem {
  const data =
    itemDocument.data();


  /*
   * ===================================================
   * TAX MODE
   * ===================================================
   */

  const taxMode:
    MenuItemTaxMode =
      data.taxMode ===
        "exclusive"
        ? "exclusive"
        : "inclusive";


  /*
   * ===================================================
   * TAX RATE
   * ===================================================
   */

  const taxRate =
    typeof data.taxRate ===
      "number"
      ? data.taxRate
      : 5;


  /*
   * ===================================================
   * TAX NAME
   * ===================================================
   */

  const taxName =
    typeof data.taxName ===
      "string"
      ? data.taxName
      : "GST";


  /*
   * ===================================================
   * STOCK
   * ===================================================
   */

  const trackStock =
    data.trackStock ===
    true;

  const stockQuantity =
    typeof data.stockQuantity ===
      "number"
      ? data.stockQuantity
      : null;


  /*
   * ===================================================
   * FAVOURITE
   * ===================================================
   */

  const favourite =
    data.favourite ===
    true;


  /*
   * ===================================================
   * RESULT
   * ===================================================
   */

  return {
    id:
      itemDocument.id,

    businessId:
      data.businessId as string,

    categoryId:
      data.categoryId as string,

    name:
      data.name as string,

    description:
      typeof data.description ===
        "string"
        ? data.description
        : null,

    imageUrl:
      typeof data.imageUrl ===
        "string"
        ? data.imageUrl
        : null,

    videoUrl: typeof data.videoUrl === "string" ? data.videoUrl : null,
    gifUrl: typeof data.gifUrl === "string" ? data.gifUrl : null,
    popular: data.popular === true,
    cinematic: readPresentation(data.cinematic),

    price:
      typeof data.price ===
        "number"
        ? data.price
        : 0,

    taxMode,

    taxRate,

    taxName,

    trackStock,

    stockQuantity,

    favourite,

    active:
      data.active ===
      true,

    available:
      data.available ===
      true,

    sortOrder:
      typeof data.sortOrder ===
        "number"
        ? data.sortOrder
        : 0,

    createdAt:
      (data.createdAt ??
        null) as MenuItem["createdAt"],

    updatedAt:
      (data.updatedAt ??
        null) as MenuItem["updatedAt"],
  };
}


/*
 * =====================================================
 * CATEGORIES
 * =====================================================
 */

export async function getMenuCategories(
  businessId: string
): Promise<MenuCategory[]> {
  const snapshot =
    await getDocsFromServer(
      categoryCollection(
        businessId
      )
    );

  return snapshot.docs
    .map(
      (
        categoryDocument
      ) => ({
        id:
          categoryDocument.id,

        ...categoryDocument.data(),
      }) as MenuCategory
    )
    .filter(
      (
        category
      ) =>
        category.active ===
        true
    )
    .sort(
      (
        first,
        second
      ) =>
        first.sortOrder -
        second.sortOrder
    );
}


/*
 * =====================================================
 * MENU ITEMS
 * =====================================================
 */

export async function getMenuItems(
  businessId: string
): Promise<MenuItem[]> {
  const snapshot =
    await getDocsFromServer(
      itemCollection(
        businessId
      )
    );

  return snapshot.docs
    .map(
      (
        itemDocument
      ) =>
        normalizeMenuItem(
          itemDocument
        )
    )
    .filter(
      (
        item
      ) =>
        item.active ===
        true
    )
    .sort(
      (
        first,
        second
      ) =>
        first.sortOrder -
        second.sortOrder
    );
}


/*
 * =====================================================
 * ITEMS BY CATEGORY
 * =====================================================
 */

export async function getMenuItemsByCategory(
  businessId: string,
  categoryId: string
): Promise<MenuItem[]> {
  const allItems =
    await getMenuItems(
      businessId
    );

  return allItems.filter(
    (
      item
    ) =>
      item.categoryId ===
      categoryId
  );
}


/*
 * =====================================================
 * CREATE CATEGORY
 * =====================================================
 */

export async function createMenuCategory({
  businessId,
  name,
  sortOrder,
}: {
  businessId: string;
  name: string;
  sortOrder: number;
}): Promise<string> {
  if (!name.trim() || name.trim().length > 80) throw new Error("Enter a category name of 1–80 characters.");
  if (!Number.isSafeInteger(sortOrder)) throw new Error("Invalid category order.");
  const reference =
    doc(
      categoryCollection(
        businessId
      )
    );

  await setDoc(
    reference,
    {
      id:
        reference.id,

      businessId,

      name:
        name.trim(),

      sortOrder,

      active:
        true,

      createdAt:
        serverTimestamp(),

      updatedAt:
        serverTimestamp(),
    }
  );

  return reference.id;
}


/*
 * =====================================================
 * CREATE MENU ITEM
 * =====================================================
 */

export async function createMenuItem({
  businessId,
  categoryId,
  name,
  description,
  imageUrl = null,
  videoUrl = null,
  gifUrl = null,
  popular = false,
  cinematic,
  price,

  taxMode =
    "inclusive",

  taxRate =
    5,

  taxName =
    "GST",

  trackStock =
    false,

  stockQuantity =
    null,

  favourite =
    false,

  sortOrder,
}: {
  businessId: string;

  categoryId: string;

  name: string;

  description?:
    | string
    | null;

  imageUrl?: string | null;
  videoUrl?: string | null;
  gifUrl?: string | null;
  popular?: boolean;
  cinematic?: Presentation;

  price: number;

  taxMode?:
    MenuItemTaxMode;

  taxRate?:
    number;

  taxName?:
    string;

  trackStock?:
    boolean;

  stockQuantity?:
    | number
    | null;

  favourite?:
    boolean;

  sortOrder: number;
}): Promise<string> {
  /*
   * ===================================================
   * VALIDATION
   * ===================================================
   */

  validateMenuDetails({ name, categoryId, price, taxRate, trackStock, stockQuantity });

  const photo = normalizeMenuMediaUrl(imageUrl, "Photo URL");
  const video = normalizeMenuMediaUrl(videoUrl, "Video URL");
  const gif = normalizeMenuMediaUrl(gifUrl, "GIF URL");

  const normalizedName =
    name.trim();

  if (
    !normalizedName
  ) {
    throw new Error(
      "Item name is required."
    );
  }

  if (
    price <
    0
  ) {
    throw new Error(
      "Item price cannot be negative."
    );
  }

  if (
    taxMode !==
      "inclusive" &&
    taxMode !==
      "exclusive"
  ) {
    throw new Error(
      "Invalid tax mode."
    );
  }

  if (
    taxRate <
    0
  ) {
    throw new Error(
      "Tax rate cannot be negative."
    );
  }

  if (
    trackStock &&
    stockQuantity !==
      null &&
    stockQuantity <
      0
  ) {
    throw new Error(
      "Stock quantity cannot be negative."
    );
  }


  /*
   * ===================================================
   * CREATE
   * ===================================================
   */

  const reference =
    doc(
      itemCollection(
        businessId
      )
    );

  await setDoc(
    reference,
    {
      id:
        reference.id,

      businessId,

      categoryId,

      name:
        normalizedName,

      description:
        description?.trim() ||
        null,

      imageUrl: photo,
      videoUrl: video,
      ...(gif ? { gifUrl: gif } : {}),
      ...(popular ? { popular } : {}),
      ...(cinematic ? { cinematic } : {}),

      price,

      taxMode,

      taxRate,

      taxName:
        taxName.trim() ||
        "GST",

      trackStock,

      stockQuantity:
        trackStock
          ? stockQuantity
          : null,

      favourite,

      active:
        true,

      available:
        true,

      sortOrder,

      createdAt:
        serverTimestamp(),

      updatedAt:
        serverTimestamp(),
    }
  );

  return reference.id;
}


/*
 * =====================================================
 * UPDATE MENU ITEM
 * =====================================================
 */

export async function updateMenuItem({
  businessId,
  itemId,
  categoryId,
  name,
  description,
  price,
  imageUrl,
  videoUrl,
  gifUrl,
  popular,
  cinematic,

  taxMode,
  taxRate,
  taxName,

  trackStock,
  stockQuantity,

  favourite,

  active,
  available,

  sortOrder,
}: {
  businessId: string;

  itemId: string;

  categoryId: string;

  name: string;

  description?:
    | string
    | null;

  price: number;

  imageUrl?:
    | string
    | null;

  videoUrl?: string | null;
  gifUrl?: string | null;
  popular?: boolean;
  cinematic?: Presentation;

  taxMode:
    MenuItemTaxMode;

  taxRate: number;

  taxName: string;

  trackStock: boolean;

  stockQuantity:
    | number
    | null;

  favourite: boolean;

  active: boolean;

  available: boolean;

  sortOrder: number;
}): Promise<void> {
  validateMenuDetails({ name, categoryId, price, taxRate, trackStock, stockQuantity });

  const photo = imageUrl === undefined ? undefined : normalizeMenuMediaUrl(imageUrl, "Photo URL");
  const video = videoUrl === undefined ? undefined : normalizeMenuMediaUrl(videoUrl, "Video URL");
  const gif = gifUrl === undefined ? undefined : normalizeMenuMediaUrl(gifUrl, "GIF URL");

  const normalizedName =
    name.trim();

  if (
    !normalizedName
  ) {
    throw new Error(
      "Item name is required."
    );
  }

  if (
    price <
    0
  ) {
    throw new Error(
      "Item price cannot be negative."
    );
  }

  if (
    taxMode !==
      "inclusive" &&
    taxMode !==
      "exclusive"
  ) {
    throw new Error(
      "Invalid tax mode."
    );
  }

  if (
    taxRate <
    0
  ) {
    throw new Error(
      "Tax rate cannot be negative."
    );
  }

  if (
    trackStock &&
    stockQuantity !==
      null &&
    stockQuantity <
      0
  ) {
    throw new Error(
      "Stock quantity cannot be negative."
    );
  }


  /*
   * ===================================================
   * REFERENCE
   * ===================================================
   */

  const reference =
    doc(
      db,
      "businesses",
      businessId,
      "menuItems",
      itemId
    );


  /*
   * ===================================================
   * UPDATE
   * ===================================================
   */

  await updateDoc(
    reference,
    {
      categoryId,

      name:
        normalizedName,

      description:
        description?.trim() ||
        null,

      ...(photo !== undefined ? { imageUrl: photo } : {}),
      ...(video !== undefined ? { videoUrl: video } : {}),
      ...(gif !== undefined ? { gifUrl: gif } : {}),
      ...(popular !== undefined ? { popular } : {}),
      ...(cinematic ? { cinematic } : {}),

      price,

      taxMode,

      taxRate,

      taxName:
        taxName.trim() ||
        "GST",

      trackStock,

      stockQuantity:
        trackStock
          ? stockQuantity
          : null,

      favourite,

      active,

      available,

      sortOrder,

      updatedAt:
        serverTimestamp(),
    }
  );
}


/*
 * =====================================================
 * AVAILABILITY
 * =====================================================
 */

export async function setMenuItemAvailability(
  businessId: string,
  itemId: string,
  available: boolean
): Promise<void> {
  const reference =
    doc(
      db,
      "businesses",
      businessId,
      "menuItems",
      itemId
    );

  await updateDoc(
    reference,
    {
      available,

      updatedAt:
        serverTimestamp(),
    }
  );
}


/*
 * =====================================================
 * FAVOURITE
 * =====================================================
 */

export async function setMenuItemFavourite(
  businessId: string,
  itemId: string,
  favourite: boolean
): Promise<void> {
  const reference =
    doc(
      db,
      "businesses",
      businessId,
      "menuItems",
      itemId
    );

  await updateDoc(
    reference,
    {
      favourite,

      updatedAt:
        serverTimestamp(),
    }
  );
}


/*
 * =====================================================
 * STOCK
 * =====================================================
 */

export async function updateMenuItemStock({
  businessId,
  itemId,
  trackStock,
  stockQuantity,
}: {
  businessId: string;

  itemId: string;

  trackStock: boolean;

  stockQuantity:
    | number
    | null;
}): Promise<void> {
  if (
    trackStock &&
    stockQuantity !==
      null &&
    stockQuantity <
      0
  ) {
    throw new Error(
      "Stock quantity cannot be negative."
    );
  }

  const reference =
    doc(
      db,
      "businesses",
      businessId,
      "menuItems",
      itemId
    );

  await updateDoc(
    reference,
    {
      trackStock,

      stockQuantity:
        trackStock
          ? stockQuantity
          : null,

      updatedAt:
        serverTimestamp(),
    }
  );
}
// Keep dish snapshots and references in existing orders and receipts intact.
export async function deleteMenuItem(businessId: string, itemId: string): Promise<void> {
  await updateDoc(doc(db, "businesses", businessId, "menuItems", itemId), {
    active: false, available: false, updatedAt: serverTimestamp(),
  });
}

export async function deleteMenuCategory(businessId: string, categoryId: string): Promise<void> {
  const items = await getMenuItemsByCategory(businessId, categoryId);
  if (items.length > 0) {
    throw new Error("Move or delete every dish in this category before deleting it.");
  }
  await updateDoc(doc(db, "businesses", businessId, "menuCategories", categoryId), {
    active: false, updatedAt: serverTimestamp(),
  });
}
