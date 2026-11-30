import React, { useEffect, useState, useMemo } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { MEAL_SLOTS, QUANTITY_OPTIONS } from "../constants";
import { searchFoodCatalog } from "@/lib/calculations";
import { FoodCatalogItem, FoodEntry, MealSlot } from "@/types";
import { Search, X, CheckCircle2, Camera } from "lucide-react";

interface NutritionAddPanelProps {
  isOpen: boolean;
  onClose: () => void;
  selectedDate: string;
  selectedSlot: MealSlot;
  onSlotChange: (slot: MealSlot) => void;
  onAddEntry: (entry: Omit<FoodEntry, "id">) => void;
  onOpenCustomModal: () => void;
  onOpenPhotoModal: () => void;
}

export const NutritionAddPanel: React.FC<NutritionAddPanelProps> = ({
  isOpen,
  onClose,
  selectedDate,
  selectedSlot,
  onSlotChange,
  onAddEntry,
  onOpenCustomModal,
  onOpenPhotoModal,
}) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedFood, setSelectedFood] = useState<FoodCatalogItem | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [customQty, setCustomQty] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  const searchResults = useMemo(
    () => (searchQuery.length >= 1 ? searchFoodCatalog(searchQuery) : []),
    [searchQuery]
  );

  const parsedQty = parseFloat(customQty);
  const effectiveQty =
    customQty.trim() !== "" && !isNaN(parsedQty) && parsedQty > 0
      ? parsedQty
      : quantity;

  const handleAdd = () => {
    if (!selectedFood) return;
    onAddEntry({
      loggedDate: selectedDate,
      mealSlot: selectedSlot,
      foodName: selectedFood.name,
      quantity: effectiveQty,
      servingLabel: selectedFood.serving_label,
      caloriesKcal: selectedFood.calories_kcal,
      proteinG: selectedFood.protein_g,
      carbsG: selectedFood.carbs_g,
      fatG: selectedFood.fat_g,
      provenance: selectedFood.provenance,
      isConfirmed: true,
      is_confirmed: true,
    });
    setSelectedFood(null);
    setSearchQuery("");
    setQuantity(1);
    setCustomQty("");
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end md:items-center justify-center p-0 md:p-4">
      <div
        className="fixed inset-0 bg-athloniq-dark/80 backdrop-blur-sm"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-meal-sheet-title"
        className="relative z-10 w-full md:max-w-lg max-h-[88dvh] overflow-y-auto rounded-t-2xl md:rounded-2xl bg-athloniq-card border-t md:border border-athloniq-border p-4 sm:p-5 space-y-4 shadow-2xl motion-enter"
      >
        <div className="flex items-center justify-between border-b border-athloniq-border pb-3">
          <h3 id="add-meal-sheet-title" className="text-base font-bold text-white">
            Add Meal Entry
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add meal panel"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/[0.05] transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Meal Slot Selector */}
        <div className="flex flex-wrap gap-2">
          {MEAL_SLOTS.map((slot) => (
            <button
              key={slot.id}
              type="button"
              onClick={() => onSlotChange(slot.id)}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                selectedSlot === slot.id
                  ? "bg-athloniq-lime/15 text-athloniq-lime border border-athloniq-lime/40"
                  : "bg-athloniq-surface text-slate-400 border border-athloniq-border hover:text-white"
              }`}
            >
              {slot.label}
            </button>
          ))}
        </div>

        {/* Search Bar & Analyze Photo Button */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="Search Indian & athletic foods (rice, roti, dal, chicken, paneer...)"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSelectedFood(null);
              }}
              className="w-full min-h-[44px] bg-athloniq-well border border-athloniq-border rounded-xl pl-9 pr-4 py-2.5 text-sm text-white focus:border-athloniq-lime focus:outline-none placeholder-slate-500"
            />
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={onOpenPhotoModal}
            className="min-h-[44px] shrink-0 gap-2"
          >
            <Camera className="h-4 w-4 text-athloniq-lime" aria-hidden="true" />
            <span>Analyze Photo</span>
          </Button>
        </div>

        {/* Search Results */}
        {searchResults.length > 0 && !selectedFood && (
          <div className="max-h-48 overflow-y-auto divide-y divide-athloniq-border border border-athloniq-border rounded-xl">
            {searchResults.map((food) => (
              <button
                key={food.id}
                type="button"
                onClick={() => {
                  setSelectedFood(food);
                  setSearchQuery(food.name);
                }}
                className="w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 hover:bg-athloniq-surface text-left transition-colors"
              >
                <div>
                  <div className="text-sm font-semibold text-white">{food.name}</div>
                  <div className="text-[11px] text-slate-400 font-mono">{food.serving_label}</div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-xs font-mono text-athloniq-lime tabular-nums">
                    {food.calories_kcal} kcal
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono tabular-nums">
                    P:{food.protein_g}g C:{food.carbs_g}g F:{food.fat_g}g
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}

        {/* Selected Food + Quantity */}
        {selectedFood && (
          <div className="p-3 rounded-xl bg-athloniq-lime/5 border border-athloniq-lime/25 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-white">{selectedFood.name}</div>
                <div className="text-[11px] text-slate-400 font-mono">
                  {selectedFood.serving_label}
                </div>
              </div>
              <Badge variant="lime">VERIFIED REFERENCE</Badge>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center text-xs font-mono">
              <div className="p-2 rounded-lg bg-athloniq-surface">
                <div className="text-athloniq-lime font-bold tabular-nums">
                  {Math.round(selectedFood.calories_kcal * effectiveQty)}
                </div>
                <div className="text-slate-400">kcal</div>
              </div>
              <div className="p-2 rounded-lg bg-athloniq-surface">
                <div className="text-emerald-400 font-bold tabular-nums">
                  {Math.round(selectedFood.protein_g * effectiveQty * 10) / 10}g
                </div>
                <div className="text-slate-400">protein</div>
              </div>
              <div className="p-2 rounded-lg bg-athloniq-surface">
                <div className="text-amber-400 font-bold tabular-nums">
                  {Math.round(selectedFood.carbs_g * effectiveQty * 10) / 10}g
                </div>
                <div className="text-slate-400">carbs</div>
              </div>
              <div className="p-2 rounded-lg bg-athloniq-surface">
                <div className="text-slate-200 font-bold tabular-nums">
                  {Math.round(selectedFood.fat_g * effectiveQty * 10) / 10}g
                </div>
                <div className="text-slate-400">fat</div>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-slate-400 font-medium">Qty:</span>
              {QUANTITY_OPTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    setQuantity(q);
                    setCustomQty("");
                  }}
                  className={`min-h-[44px] min-w-[36px] px-3 py-2 rounded-lg text-xs font-mono font-bold tabular-nums transition-colors ${
                    quantity === q && !customQty
                      ? "bg-athloniq-lime text-athloniq-dark"
                      : "bg-athloniq-surface text-slate-300 border border-athloniq-border hover:border-athloniq-lime/40"
                  }`}
                >
                  {q}x
                </button>
              ))}
              <input
                type="number"
                step="0.25"
                min="0.25"
                placeholder="Custom"
                value={customQty}
                onChange={(e) => setCustomQty(e.target.value)}
                className="w-20 min-h-[44px] bg-athloniq-well border border-athloniq-border rounded-lg px-2 py-1 text-xs text-white font-mono focus:border-athloniq-lime focus:outline-none tabular-nums"
              />
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            type="button"
            variant="primary"
            size="md"
            onClick={handleAdd}
            className={`min-h-[44px] ${selectedFood ? "" : "opacity-50 cursor-not-allowed"}`}
          >
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            <span>
              Add to {selectedSlot.charAt(0).toUpperCase() + selectedSlot.slice(1)}
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="md"
            className="min-h-[44px]"
            onClick={() => {
              onClose();
              onOpenCustomModal();
            }}
          >
            Create Custom Food
          </Button>
        </div>
      </div>
    </div>
  );
};
