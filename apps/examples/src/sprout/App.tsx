import { useEffect } from "react";

import { Toasts } from "@tenstorrent/vesper/toast";

import { AppShell } from "./components/AppShell";
import { NoteModal } from "./components/NoteModal";
import { PlantForm } from "./components/PlantForm";
import { RemovePlantModal } from "./components/RemovePlantModal";
import { clearOpenParam, useRoute } from "./lib/router";
import { useGarden } from "./lib/store";
import { closeOverlay, openFromUrl, useOverlay } from "./lib/ui";
import { PlantPage } from "./pages/PlantPage";
import { PlantsPage } from "./pages/PlantsPage";
import { TodayPage } from "./pages/TodayPage";

/** Closes the open sheet or dialog, and takes `?open=` out of the URL. */
const closeOverlayAndParam = () => {
  closeOverlay();
  clearOpenParam();
};

function Overlays() {
  const overlay = useOverlay();
  const garden = useGarden();
  const plant =
    overlay && overlay.kind !== "add"
      ? garden.plants.find((p) => p.id === overlay.plantId)
      : undefined;
  return (
    <>
      {overlay?.kind === "add" && (
        <PlantForm
          key={`add-${overlay.speciesId ?? ""}`}
          open
          onClose={closeOverlayAndParam}
          initialSpeciesId={overlay.speciesId}
        />
      )}
      {overlay?.kind === "edit" && plant && (
        <PlantForm
          key={`edit-${plant.id}`}
          open
          onClose={closeOverlayAndParam}
          plant={plant}
        />
      )}
      {overlay?.kind === "note" && plant && (
        <NoteModal
          key={`note-${plant.id}`}
          open
          onClose={closeOverlayAndParam}
          plant={plant}
        />
      )}
      {overlay?.kind === "remove" && plant && (
        <RemovePlantModal
          key={`remove-${plant.id}`}
          open
          onClose={closeOverlayAndParam}
          plant={plant}
        />
      )}
    </>
  );
}

export function App() {
  const route = useRoute();

  // `?open=add` works on any page; plant pages open their own overlays
  useEffect(() => {
    if (route.name !== "plant") openFromUrl(null);
    // only on first load, for the route the app loaded on
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const titles = {
      today: "Today",
      plants: "Plants",
      plant: "Plant",
      missing: "Not found",
    };
    document.title = `${titles[route.name]} · Sprout`;
  }, [route.name]);

  return (
    <>
      <AppShell route={route}>
        {route.name === "today" && <TodayPage />}
        {route.name === "plants" && <PlantsPage />}
        {route.name === "plant" && <PlantPage key={route.id} id={route.id} />}
        {route.name === "missing" && <PlantPage id="" />}
      </AppShell>
      <Overlays />
      <Toasts />
    </>
  );
}
