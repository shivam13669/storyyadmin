import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useCurrency } from "@/context/CurrencyContext";
import { getAuthHeaders } from "@/lib/api";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Globe,
  IndianRupee,
  Package,
  Pencil,
  Search,
} from "lucide-react";

interface AdminPricingDestination {
  name: string;
  packageCount: number;
  markupPercent: number | null;
}

interface BikeSeatingPrices {
  solo?: number | null;
  "dual-sharing"?: number | null;
  "seat-in-backup"?: number | null;
}

interface AdminPricingBike {
  id: string;
  name: string;
  priceMultiplier: number;
  defaultSeatingPrices: BikeSeatingPrices;
  overrideSeatingPrices: BikeSeatingPrices | null;
  effectiveSeatingPrices: BikeSeatingPrices;
}

interface AdminPricingPackage {
  slug: string;
  name: string;
  destinationName: string;
  defaultBasePrice: number;
  effectiveBasePrice: number;
  defaultOldPrice?: number | null;
  effectiveOldPrice?: number | null;
  isOldPriceOverridden?: boolean;
  defaultGstPercent?: number;
  gstPercent?: number | null;
  effectiveGstPercent?: number;
  isGstOverridden?: boolean;
  isOverridden: boolean;
  isPriceOverridden: boolean;
  isBikesOverridden?: boolean;
  markupPercent: number | null;
  effectiveMarkupPercent: number;
  markupSource: "package" | "destination" | "global";
  destinationMarkupPercent: number | null;
  bikes?: AdminPricingBike[];
}

interface AdminPricingSnapshot {
  internationalMarkupPercent: number;
  destinations: AdminPricingDestination[];
  packages: AdminPricingPackage[];
}

function formatINR(value: number) {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

function normalizeNullableNumber(raw: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

// Keep last snapshot in memory so switching dashboard tabs renders instantly without 0 -> 13 flicker
let cachedAdminPricingSnapshot: AdminPricingSnapshot | null = null;

export function setCachedAdminPricingSnapshot(data: AdminPricingSnapshot | null) {
  if (data && Array.isArray(data.packages)) {
    cachedAdminPricingSnapshot = data;
  }
}

export function AdminPricingView() {
  const { toast } = useToast();
  const { refreshPricing } = useCurrency();
  const [packages, setPackages] = useState<AdminPricingPackage[]>(
    () => cachedAdminPricingSnapshot?.packages || []
  );
  const [destinationsData, setDestinationsData] = useState<AdminPricingDestination[]>(
    () => cachedAdminPricingSnapshot?.destinations || []
  );
  const [currentMarkup, setCurrentMarkup] = useState(
    () => cachedAdminPricingSnapshot?.internationalMarkupPercent ?? 50
  );

  // Draft values for single Save Changes button
  const [globalMarkupDraft, setGlobalMarkupDraft] = useState(() =>
    String(cachedAdminPricingSnapshot?.internationalMarkupPercent ?? 50)
  );
  const [destMarkupDrafts, setDestMarkupDrafts] = useState<Record<string, string>>(() => {
    const drafts: Record<string, string> = {};
    for (const d of cachedAdminPricingSnapshot?.destinations || []) {
      drafts[d.name] = d.markupPercent !== null ? String(d.markupPercent) : "";
    }
    return drafts;
  });
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>(() => {
    const drafts: Record<string, string> = {};
    for (const pkg of cachedAdminPricingSnapshot?.packages || []) {
      drafts[pkg.slug] = String(pkg.effectiveBasePrice);
    }
    return drafts;
  });
  const [oldPriceInputs, setOldPriceInputs] = useState<Record<string, string>>(() => {
    const drafts: Record<string, string> = {};
    for (const pkg of cachedAdminPricingSnapshot?.packages || []) {
      drafts[pkg.slug] =
        pkg.effectiveOldPrice !== null && pkg.effectiveOldPrice !== undefined && pkg.effectiveOldPrice > 0
          ? String(pkg.effectiveOldPrice)
          : "";
    }
    return drafts;
  });
  const [pkgMarkupInputs, setPkgMarkupInputs] = useState<Record<string, string>>(() => {
    const drafts: Record<string, string> = {};
    for (const pkg of cachedAdminPricingSnapshot?.packages || []) {
      drafts[pkg.slug] = pkg.markupPercent !== null ? String(pkg.markupPercent) : "";
    }
    return drafts;
  });
  const [pkgGstInputs, setPkgGstInputs] = useState<Record<string, string>>(() => {
    const drafts: Record<string, string> = {};
    for (const pkg of cachedAdminPricingSnapshot?.packages || []) {
      drafts[pkg.slug] = String(pkg.effectiveGstPercent ?? pkg.defaultGstPercent ?? 5);
    }
    return drafts;
  });
  const [bikePriceDrafts, setBikePriceDrafts] = useState<
    Record<string, Record<string, { solo: string; "dual-sharing": string; "seat-in-backup": string }>>
  >({});
  const [editingBikesPkg, setEditingBikesPkg] = useState<AdminPricingPackage | null>(null);
  const [modalBikeDraft, setModalBikeDraft] = useState<
    Record<string, { solo: string; "dual-sharing": string; "seat-in-backup": string }>
  >({});

  const [isLoading, setIsLoading] = useState(() => cachedAdminPricingSnapshot === null);
  const [isSavingAll, setIsSavingAll] = useState(false);
  const [showDestMarkups, setShowDestMarkups] = useState(false);
  const [search, setSearch] = useState("");
  const [destinationFilter, setDestinationFilter] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const applySnapshot = (data: AdminPricingSnapshot) => {
    cachedAdminPricingSnapshot = data;
    setCurrentMarkup(data.internationalMarkupPercent);
    setGlobalMarkupDraft(String(data.internationalMarkupPercent));

    const nextDests = data.destinations || [];
    setDestinationsData(nextDests);
    const dDrafts: Record<string, string> = {};
    for (const d of nextDests) {
      dDrafts[d.name] = d.markupPercent !== null ? String(d.markupPercent) : "";
    }
    setDestMarkupDrafts(dDrafts);

    const nextPackages = data.packages || [];
    setPackages(nextPackages);
    const nextPrices: Record<string, string> = {};
    const nextOldPrices: Record<string, string> = {};
    const nextMarkups: Record<string, string> = {};
    const nextGsts: Record<string, string> = {};
    for (const pkg of nextPackages) {
      nextPrices[pkg.slug] = String(pkg.effectiveBasePrice);
      nextOldPrices[pkg.slug] =
        pkg.effectiveOldPrice !== null && pkg.effectiveOldPrice !== undefined && pkg.effectiveOldPrice > 0
          ? String(pkg.effectiveOldPrice)
          : "";
      nextMarkups[pkg.slug] = pkg.markupPercent !== null ? String(pkg.markupPercent) : "";
      nextGsts[pkg.slug] = String(pkg.effectiveGstPercent ?? pkg.defaultGstPercent ?? 5);
    }
    setPriceInputs(nextPrices);
    setOldPriceInputs(nextOldPrices);
    setPkgMarkupInputs(nextMarkups);
    setPkgGstInputs(nextGsts);
    setBikePriceDrafts({});
  };

  const loadPricing = async () => {
    if (!cachedAdminPricingSnapshot) {
      setIsLoading(true);
    }
    try {
      const response = await fetch("/api/pricing/admin", {
        headers: getAuthHeaders(),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to load pricing");
      }
      applySnapshot(data);
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to load pricing",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadPricing();
  }, []);

  // Prevent mouse wheel from incrementing focused type="number" inputs while keeping spinner arrows, focus, and scrolling
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      const target = e.target as HTMLInputElement | null;
      if (
        !target ||
        target.tagName !== "INPUT" ||
        target.type !== "number" ||
        !target.dataset.pricingInput
      ) {
        return;
      }
      if (document.activeElement !== target) return;

      e.preventDefault();

      // Forward the wheel delta to the nearest scrollable container so scrolling stays seamless
      let node: HTMLElement | null = target.parentElement;
      while (node) {
        const style = window.getComputedStyle(node);
        const canScrollY =
          /(auto|scroll)/.test(style.overflowY) && node.scrollHeight > node.clientHeight;
        const canScrollX =
          /(auto|scroll)/.test(style.overflowX) && node.scrollWidth > node.clientWidth;
        if (canScrollY || canScrollX) {
          node.scrollBy({
            top: canScrollY ? e.deltaY : 0,
            left: canScrollX ? e.deltaX : 0,
          });
          return;
        }
        node = node.parentElement;
      }
      window.scrollBy({ top: e.deltaY, left: e.deltaX });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLInputElement | null;
      if (
        !target ||
        target.tagName !== "INPUT" ||
        target.type !== "number" ||
        !target.dataset.pricingInput
      ) {
        return;
      }
      if (["e", "E", "+", "-"].includes(e.key)) {
        e.preventDefault();
      }
    };

    window.addEventListener("wheel", handleWheel, { passive: false, capture: true });
    window.addEventListener("keydown", handleKeyDown, { capture: true });
    return () => {
      window.removeEventListener("wheel", handleWheel, { capture: true });
      window.removeEventListener("keydown", handleKeyDown, { capture: true });
    };
  }, []);

  const pendingChanges = useMemo(() => {
    const parsedGlobal = Number(globalMarkupDraft);
    const globalChanged =
      globalMarkupDraft.trim() !== "" &&
      Number.isFinite(parsedGlobal) &&
      parsedGlobal !== currentMarkup;

    const changedDestinations: Record<string, number | null> = {};
    for (const d of destinationsData) {
      const draftVal = normalizeNullableNumber(destMarkupDrafts[d.name] ?? "");
      if (draftVal !== d.markupPercent) {
        changedDestinations[d.name] = draftVal;
      }
    }

    const changedPackages: Array<{
      slug: string;
      basePrice?: number | null;
      oldPrice?: number | null;
      markupPercent?: number | null;
      gstPercent?: number | null;
      bikePrices?: Record<string, BikeSeatingPrices> | null;
    }> = [];

    for (const pkg of packages) {
      const priceRaw = priceInputs[pkg.slug] ?? String(pkg.effectiveBasePrice);
      const priceNum = Math.round(Number(priceRaw));
      const priceChanged =
        priceRaw.trim() !== "" &&
        Number.isFinite(priceNum) &&
        priceNum !== pkg.effectiveBasePrice;

      const oldPriceRaw = oldPriceInputs[pkg.slug] ?? "";
      const oldPriceVal = normalizeNullableNumber(oldPriceRaw);
      const oldPriceNormalized =
        oldPriceVal !== null && oldPriceVal > 0 ? Math.round(oldPriceVal) : 0;
      const currentOldPrice =
        pkg.effectiveOldPrice !== null && pkg.effectiveOldPrice !== undefined && pkg.effectiveOldPrice > 0
          ? pkg.effectiveOldPrice
          : 0;
      const oldPriceChanged = oldPriceNormalized !== currentOldPrice;

      const markupVal = normalizeNullableNumber(pkgMarkupInputs[pkg.slug] ?? "");
      const markupChanged = markupVal !== pkg.markupPercent;

      const gstRaw = pkgGstInputs[pkg.slug] ?? String(pkg.effectiveGstPercent ?? pkg.defaultGstPercent ?? 5);
      const gstVal = normalizeNullableNumber(gstRaw);
      const currentEffectiveGst = pkg.effectiveGstPercent ?? pkg.defaultGstPercent ?? 5;
      const gstChanged =
        (gstRaw.trim() === "" && pkg.gstPercent !== null) ||
        (gstVal !== null && gstVal !== currentEffectiveGst);

      const stagedBikeDraft = bikePriceDrafts[pkg.slug];
      let bikePricesPayload: Record<string, BikeSeatingPrices> | null | undefined = undefined;
      if (stagedBikeDraft) {
        const sanitized: Record<string, BikeSeatingPrices> = {};
        for (const [bId, seatingObj] of Object.entries(stagedBikeDraft)) {
          const cleanSeating: BikeSeatingPrices = {};
          for (const key of ["solo", "dual-sharing", "seat-in-backup"] as const) {
            const val = normalizeNullableNumber(seatingObj[key] ?? "");
            if (val !== null && val > 0) {
              cleanSeating[key] = Math.round(val);
            }
          }
          if (Object.keys(cleanSeating).length > 0) {
            sanitized[bId] = cleanSeating;
          }
        }
        bikePricesPayload = Object.keys(sanitized).length > 0 ? sanitized : null;
      }

      if (priceChanged || oldPriceChanged || markupChanged || gstChanged || bikePricesPayload !== undefined) {
        changedPackages.push({
          slug: pkg.slug,
          ...(priceChanged ? { basePrice: priceNum } : {}),
          ...(oldPriceChanged ? { oldPrice: oldPriceNormalized } : {}),
          ...(markupChanged ? { markupPercent: markupVal } : {}),
          ...(gstChanged ? { gstPercent: gstRaw.trim() === "" ? null : gstVal } : {}),
          ...(bikePricesPayload !== undefined ? { bikePrices: bikePricesPayload } : {}),
        });
      }
    }

    const totalCount =
      (globalChanged ? 1 : 0) +
      Object.keys(changedDestinations).length +
      changedPackages.length;

    return {
      globalChanged,
      globalValue: parsedGlobal,
      changedDestinations,
      changedPackages,
      totalCount,
    };
  }, [
    globalMarkupDraft,
    currentMarkup,
    destinationsData,
    destMarkupDrafts,
    packages,
    priceInputs,
    oldPriceInputs,
    pkgMarkupInputs,
    pkgGstInputs,
    bikePriceDrafts,
  ]);

  const handleDiscard = () => {
    applySnapshot({
      internationalMarkupPercent: currentMarkup,
      destinations: destinationsData,
      packages,
    });
  };

  const handleSaveAll = async () => {
    if (pendingChanges.totalCount === 0) return;

    if (
      pendingChanges.globalChanged &&
      (!Number.isFinite(pendingChanges.globalValue) ||
        pendingChanges.globalValue < 0 ||
        pendingChanges.globalValue > 500)
    ) {
      toast({
        title: "Invalid Markup",
        description: "Enter a percentage between 0 and 500.",
        variant: "destructive",
      });
      return;
    }

    for (const [dest, val] of Object.entries(pendingChanges.changedDestinations)) {
      if (val !== null && (val < 0 || val > 500)) {
        toast({
          title: `Invalid Markup (${dest})`,
          description: "Enter a percentage between 0 and 500.",
          variant: "destructive",
        });
        return;
      }
    }

    for (const item of pendingChanges.changedPackages) {
      if (item.basePrice !== undefined && item.basePrice !== null && item.basePrice < 0) {
        toast({
          title: "Invalid Price",
          description: "Enter a valid non-negative amount in INR.",
          variant: "destructive",
        });
        return;
      }
      if (
        item.markupPercent !== undefined &&
        item.markupPercent !== null &&
        (item.markupPercent < 0 || item.markupPercent > 500)
      ) {
        toast({
          title: "Invalid Package Markup",
          description: "Enter a percentage between 0 and 500.",
          variant: "destructive",
        });
        return;
      }
      if (
        item.gstPercent !== undefined &&
        item.gstPercent !== null &&
        (item.gstPercent < 0 || item.gstPercent > 100)
      ) {
        toast({
          title: "Invalid GST",
          description: "Enter a GST percentage between 0 and 100.",
          variant: "destructive",
        });
        return;
      }
    }

    setIsSavingAll(true);
    try {
      const response = await fetch("/api/pricing/bulk", {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          ...(pendingChanges.globalChanged
            ? { internationalMarkupPercent: pendingChanges.globalValue }
            : {}),
          ...(Object.keys(pendingChanges.changedDestinations).length > 0
            ? { destinationMarkups: pendingChanges.changedDestinations }
            : {}),
          ...(pendingChanges.changedPackages.length > 0
            ? { packages: pendingChanges.changedPackages }
            : {}),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || "Failed to save pricing changes");
      }
      applySnapshot(data);
      void refreshPricing(true);
      toast({
        title: "Saved",
        description: `${pendingChanges.totalCount} change${pendingChanges.totalCount === 1 ? "" : "s"} saved successfully.`,
      });
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to save pricing changes",
        variant: "destructive",
      });
    } finally {
      setIsSavingAll(false);
    }
  };

  const openBikePricingModal = (pkg: AdminPricingPackage) => {
    const existingStaged = bikePriceDrafts[pkg.slug];
    const nextModal: Record<
      string,
      { solo: string; "dual-sharing": string; "seat-in-backup": string }
    > = {};
    for (const bike of pkg.bikes || []) {
      if (existingStaged && existingStaged[bike.id]) {
        nextModal[bike.id] = { ...existingStaged[bike.id] };
      } else {
        const eff = bike.effectiveSeatingPrices || {};
        nextModal[bike.id] = {
          solo: eff.solo !== null && eff.solo !== undefined ? String(eff.solo) : "",
          "dual-sharing":
            eff["dual-sharing"] !== null && eff["dual-sharing"] !== undefined
              ? String(eff["dual-sharing"])
              : "",
          "seat-in-backup":
            eff["seat-in-backup"] !== null && eff["seat-in-backup"] !== undefined
              ? String(eff["seat-in-backup"])
              : "",
        };
      }
    }
    setModalBikeDraft(nextModal);
    setEditingBikesPkg(pkg);
  };

  const applyBikePricingModal = () => {
    if (!editingBikesPkg) return;
    setBikePriceDrafts((prev) => ({
      ...prev,
      [editingBikesPkg.slug]: modalBikeDraft,
    }));
    setEditingBikesPkg(null);
    toast({
      title: "Bike prices staged",
      description: `Click "Save Changes" to apply ${editingBikesPkg.name} bike pricing.`,
    });
  };

  const destinations = useMemo(
    () => destinationsData.map((d) => d.name),
    [destinationsData]
  );

  const filteredPackages = useMemo(() => {
    const q = search.trim().toLowerCase();
    return packages.filter((pkg) => {
      if (destinationFilter !== "all" && pkg.destinationName !== destinationFilter) {
        return false;
      }
      if (!q) return true;
      return (
        pkg.name.toLowerCase().includes(q) ||
        pkg.destinationName.toLowerCase().includes(q)
      );
    });
  }, [packages, search, destinationFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredPackages.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedPackages = filteredPackages.slice(startIndex, startIndex + ITEMS_PER_PAGE);

  const customCount = useMemo(
    () => packages.filter((pkg) => pkg.isOverridden).length,
    [packages]
  );

  const activeGlobalDraft =
    globalMarkupDraft.trim() !== "" && Number.isFinite(Number(globalMarkupDraft))
      ? Math.max(0, Number(globalMarkupDraft))
      : currentMarkup;

  return (
    <div className="space-y-6">
      {/* Header - exact same style as Feedback/Admin/Customers */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Package Pricing</h1>
          <p className="text-gray-600 mt-2">
            Update travel package prices and international markup
          </p>
        </div>
        <div className="flex items-center space-x-3">
          {pendingChanges.totalCount > 0 && (
            <Button
              variant="ghost"
              onClick={handleDiscard}
              disabled={isSavingAll}
              className="text-gray-600 hover:text-gray-900"
            >
              Discard
            </Button>
          )}
          <Button
            onClick={handleSaveAll}
            disabled={isSavingAll || pendingChanges.totalCount === 0}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {isSavingAll
              ? "Saving..."
              : pendingChanges.totalCount > 0
              ? `Save Changes (${pendingChanges.totalCount})`
              : "Save Changes"}
          </Button>
        </div>
      </div>

      {/* Metrics Cards - exact same style as CustomerManagementView / AdminTestimonialsView */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        <Card className="rounded-2xl shadow-md border-0 bg-white">
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-blue-500 rounded-lg flex items-center justify-center text-white shrink-0">
                <Package className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{packages.length}</div>
                <div className="text-sm text-gray-600">Total Packages</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-md border-0 bg-white">
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-orange-500 rounded-lg flex items-center justify-center text-white shrink-0">
                <IndianRupee className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">{customCount}</div>
                <div className="text-sm text-gray-600">Custom Overrides</div>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl shadow-md border-0 bg-white">
          <CardContent className="p-6">
            <div className="flex items-center space-x-4">
              <div className="w-12 h-12 bg-green-500 rounded-lg flex items-center justify-center text-white shrink-0">
                <Globe className="w-6 h-6" />
              </div>
              <div>
                <div className="text-2xl font-bold text-gray-900">+{currentMarkup}%</div>
                <div className="text-sm text-gray-600">International Markup</div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* International Markup Card */}
      <Card className="border border-gray-200 shadow-md rounded-2xl bg-white">
        <CardContent className="p-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h4 className="font-semibold text-gray-900">International Markup</h4>
              <p className="text-sm text-gray-600 mt-1">
                Extra percentage charged to non-Indian visitors. Currently +{currentMarkup}%.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative w-28">
                <Input
                  type="number"
                  data-pricing-input="true"
                  min={0}
                  max={500}
                  step="0.5"
                  value={globalMarkupDraft}
                  onChange={(e) => setGlobalMarkupDraft(e.target.value)}
                  className="pr-7 h-10 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent transition-all"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-sm text-gray-400">
                  %
                </span>
              </div>
              <Button
                onClick={() => setShowDestMarkups((v) => !v)}
                variant="outline"
                className="h-10 border-gray-300 text-gray-700"
              >
                {showDestMarkups ? (
                  <ChevronDown className="w-4 h-4 mr-1" />
                ) : (
                  <ChevronRight className="w-4 h-4 mr-1" />
                )}
                By Destination
              </Button>
            </div>
          </div>

          {showDestMarkups && (
            <div className="mt-5 pt-5 border-t border-gray-200 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {destinationsData.map((dest) => (
                <div
                  key={dest.name}
                  className="flex items-center justify-between gap-2 p-3 border border-gray-200 rounded-lg"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{dest.name}</p>
                    <p className="text-xs text-gray-500">
                      {dest.packageCount} pkg{dest.packageCount === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="relative w-24 shrink-0">
                    <Input
                      type="number"
                      data-pricing-input="true"
                      min={0}
                      max={500}
                      step="0.5"
                      placeholder={String(activeGlobalDraft)}
                      value={destMarkupDrafts[dest.name] ?? ""}
                      onChange={(e) =>
                        setDestMarkupDrafts((prev) => ({
                          ...prev,
                          [dest.name]: e.target.value,
                        }))
                      }
                      className="pr-6 h-9 font-medium text-gray-900 placeholder:text-gray-600 border-gray-300 rounded-lg focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-700">
                      %
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Packages List - Table Format (exact same UI & pagination as UserManagementSystemView) */}
      <Card className="border-0 shadow-md rounded-2xl overflow-hidden bg-white">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle>Packages List</CardTitle>
              <CardDescription>Complete list of travel packages</CardDescription>
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  placeholder="Search packages..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="pl-9 h-10 sm:w-56 border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent transition-all"
                />
              </div>
              <Select
                value={destinationFilter}
                onValueChange={(value) => {
                  setDestinationFilter(value);
                  setCurrentPage(1);
                }}
              >
                <SelectTrigger className="h-10 sm:w-44 bg-white border-gray-300 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent transition-all">
                  <SelectValue placeholder="All Destinations" />
                </SelectTrigger>
                <SelectContent className="bg-white z-50">
                  <SelectItem value="all">All Destinations</SelectItem>
                  {destinations.map((dest) => (
                    <SelectItem key={dest} value={dest}>
                      {dest}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="py-12 text-center text-sm text-gray-600">Loading packages...</div>
          ) : filteredPackages.length > 0 ? (
            <>
              <div className="overflow-x-auto scrollbar-hide">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className="px-6 py-4 text-left font-semibold text-gray-900">Package</th>
                      <th className="px-6 py-4 text-left font-semibold text-gray-900">Destination</th>
                      <th className="px-6 py-4 text-left font-semibold text-gray-900">GST (%)</th>
                      <th className="px-6 py-4 text-left font-semibold text-gray-900">Price (INR)</th>
                      <th className="px-6 py-4 text-left font-semibold text-gray-900">Cut Price</th>
                      <th className="px-6 py-4 text-left font-semibold text-gray-900">Markup (%)</th>
                      <th className="px-6 py-4 text-left font-semibold text-gray-900">International</th>
                      <th className="px-6 py-4 text-right font-semibold text-gray-900">Vehicle</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedPackages.map((pkg) => {
                      const priceVal = priceInputs[pkg.slug] ?? String(pkg.effectiveBasePrice);
                      const numericPrice = Number(priceVal);
                      const destDraft = normalizeNullableNumber(
                        destMarkupDrafts[pkg.destinationName] ?? ""
                      );
                      const inheritedMarkup = destDraft !== null ? destDraft : activeGlobalDraft;
                      const pkgMarkupRaw = pkgMarkupInputs[pkg.slug] ?? "";
                      const pkgMarkupVal = normalizeNullableNumber(pkgMarkupRaw);
                      const effectiveMarkup = pkgMarkupVal !== null ? pkgMarkupVal : inheritedMarkup;

                      const intlPrice =
                        Number.isFinite(numericPrice) && numericPrice >= 0
                          ? numericPrice * (1 + effectiveMarkup / 100)
                          : pkg.effectiveBasePrice * (1 + effectiveMarkup / 100);

                      return (
                        <tr
                          key={pkg.slug}
                          className="group border-b border-gray-200 hover:bg-gray-50 transition-colors"
                        >
                          <td className="px-6 py-4">
                            <p className="font-semibold text-gray-900">{pkg.name}</p>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span className="inline-flex items-center rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-medium text-sky-700 border border-sky-200">
                              {pkg.destinationName}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <div className="relative w-24">
                              <Input
                                type="number"
                                data-pricing-input="true"
                                min={0}
                                max={100}
                                step="any"
                                placeholder="0"
                                value={pkgGstInputs[pkg.slug] ?? String(pkg.effectiveGstPercent ?? pkg.defaultGstPercent ?? 5)}
                                onChange={(e) =>
                                  setPkgGstInputs((prev) => ({
                                    ...prev,
                                    [pkg.slug]: e.target.value,
                                  }))
                                }
                                className="pr-6 h-9 font-medium text-gray-900 tabular-nums placeholder:text-gray-400 border-gray-300 rounded-lg focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent"
                              />
                              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-700">
                                %
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="relative w-32">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-900">
                                ₹
                              </span>
                              <Input
                                type="number"
                                data-pricing-input="true"
                                min={0}
                                value={priceVal}
                                onChange={(e) =>
                                  setPriceInputs((prev) => ({ ...prev, [pkg.slug]: e.target.value }))
                                }
                                className="pl-6 h-9 font-semibold text-gray-900 tabular-nums border-gray-300 rounded-lg focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent"
                              />
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="relative w-32">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-700">
                                ₹
                              </span>
                              <Input
                                type="number"
                                data-pricing-input="true"
                                min={0}
                                placeholder="None"
                                value={oldPriceInputs[pkg.slug] ?? ""}
                                onChange={(e) =>
                                  setOldPriceInputs((prev) => ({
                                    ...prev,
                                    [pkg.slug]: e.target.value,
                                  }))
                                }
                                className="pl-6 h-9 font-medium text-gray-900 tabular-nums placeholder:text-gray-400 border-gray-300 rounded-lg focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent"
                              />
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="relative w-24">
                              <Input
                                type="number"
                                data-pricing-input="true"
                                min={0}
                                max={500}
                                step="0.5"
                                placeholder={String(inheritedMarkup)}
                                value={pkgMarkupRaw}
                                onChange={(e) =>
                                  setPkgMarkupInputs((prev) => ({
                                    ...prev,
                                    [pkg.slug]: e.target.value,
                                  }))
                                }
                                className="pr-6 h-9 font-medium text-gray-900 placeholder:text-gray-600 border-gray-300 rounded-lg focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent"
                              />
                              <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-medium text-gray-700">
                                %
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-4 font-semibold text-gray-900 tabular-nums whitespace-nowrap">
                            {formatINR(intlPrice)}
                          </td>
                          <td className="px-6 py-4 text-right whitespace-nowrap">
                            {pkg.bikes && pkg.bikes.length > 0 ? (
                              <button
                                type="button"
                                onClick={() => openBikePricingModal(pkg)}
                                disabled={isSavingAll}
                                className={`inline-flex items-center justify-center rounded-md border h-8 px-2.5 text-xs font-medium transition-colors disabled:opacity-50 disabled:pointer-events-none ${
                                  pkg.isBikesOverridden || Boolean(bikePriceDrafts[pkg.slug])
                                    ? "border-blue-300 bg-blue-50 text-blue-700 hover:bg-blue-100"
                                    : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
                                }`}
                              >
                                <Pencil className="w-3.5 h-3.5 mr-1" />
                                Edit
                              </button>
                            ) : (
                              <span className="text-gray-400">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <div className="px-6 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-gray-600">
                  Showing {startIndex + 1}–{Math.min(startIndex + ITEMS_PER_PAGE, filteredPackages.length)} of {filteredPackages.length} packages
                </p>
                <div className="flex items-center gap-5 text-sm font-medium min-h-[36px]">
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                    disabled={safePage === 1}
                    className="inline-flex items-center gap-1 text-gray-700 hover:text-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>
                  <span className="text-sm font-medium text-gray-600">
                    Page {safePage} of {totalPages}
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                    disabled={safePage === totalPages}
                    className="inline-flex items-center gap-1 text-gray-700 hover:text-gray-900 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="text-center py-12 text-gray-600">
              <p>No packages found matching your search</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Bike Pricing Modal */}
      <Dialog
        open={Boolean(editingBikesPkg)}
        onOpenChange={(open) => {
          if (!open) setEditingBikesPkg(null);
        }}
      >
        <DialogContent
          className="max-w-3xl bg-white rounded-2xl"
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            const firstInput = (e.currentTarget as HTMLElement | null)?.querySelector(
              "input"
            ) as HTMLInputElement | null;
            if (firstInput) {
              firstInput.focus();
              const val = firstInput.value;
              firstInput.value = "";
              firstInput.value = val;
            }
          }}
        >
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-gray-900">
              Vehicle Pricing — {editingBikesPkg?.name}
            </DialogTitle>
            <DialogDescription className="text-gray-600">
              Set custom INR prices per traveler for each vehicle and seating option. Leave blank to use default.
            </DialogDescription>
          </DialogHeader>

          <div className="overflow-x-auto max-h-[60vh] scrollbar-hide border border-gray-200 rounded-xl">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  <th className="px-4 py-3 text-left font-semibold text-gray-900">Vehicle</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-900">Solo (₹)</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-900">Dual Sharing (₹)</th>
                  <th className="px-4 py-3 text-left font-semibold text-gray-900">Seat in Backup (₹)</th>
                </tr>
              </thead>
              <tbody>
                {(editingBikesPkg?.bikes || []).map((bike) => {
                  const rowDraft = modalBikeDraft[bike.id] || {
                    solo: "",
                    "dual-sharing": "",
                    "seat-in-backup": "",
                  };
                  return (
                    <tr key={bike.id} className="border-b border-gray-200 last:border-b-0">
                      <td className="px-4 py-3 font-medium text-gray-900 whitespace-nowrap">
                        {bike.name}
                      </td>
                      {(["solo", "dual-sharing", "seat-in-backup"] as const).map((seatingKey) => (
                        <td key={seatingKey} className="px-4 py-3">
                          <Input
                            type="number"
                            data-pricing-input="true"
                            min={1}
                            placeholder={
                              bike.defaultSeatingPrices?.[seatingKey]
                                ? String(bike.defaultSeatingPrices[seatingKey])
                                : "—"
                            }
                            value={rowDraft[seatingKey]}
                            onChange={(e) =>
                              setModalBikeDraft((prev) => ({
                                ...prev,
                                [bike.id]: {
                                  ...rowDraft,
                                  [seatingKey]: e.target.value,
                                },
                              }))
                            }
                            className="h-9 w-28 font-medium text-gray-900 tabular-nums border-gray-300 rounded-lg focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:border-transparent"
                          />
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => setEditingBikesPkg(null)}
              className="border-gray-300"
            >
              Cancel
            </Button>
            <Button
              onClick={applyBikePricingModal}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              Apply Vehicle Prices
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Floating Save Bar */}
      {pendingChanges.totalCount > 0 && (
        <div className="fixed bottom-6 right-6 z-40 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-lg border border-gray-200">
          <span className="text-sm text-gray-700">
            <span className="font-semibold text-gray-900">{pendingChanges.totalCount}</span>{" "}
            unsaved change{pendingChanges.totalCount === 1 ? "" : "s"}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDiscard}
            disabled={isSavingAll}
            className="text-gray-600 hover:text-gray-900"
          >
            Discard
          </Button>
          <Button
            size="sm"
            onClick={handleSaveAll}
            disabled={isSavingAll}
            className="bg-blue-600 hover:bg-blue-700 text-white"
          >
            {isSavingAll ? "Saving..." : "Save Changes"}
          </Button>
        </div>
      )}
    </div>
  );
}
