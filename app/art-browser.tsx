"use client";

import Image from "next/image";
import { useEffect, useMemo, useState } from "react";

const API_BASE = "https://collectionapi.metmuseum.org/public/collection/v1";
const IMAGE_SKIP_LIMIT = 10;

type Department = {
  departmentId: number;
  displayName: string;
};

type MetObject = {
  objectID: number;
  title?: string;
  artistDisplayName?: string;
  culture?: string;
  objectDate?: string;
  department?: string;
  medium?: string;
  dimensions?: string;
  primaryImage?: string;
  primaryImageSmall?: string;
  objectURL?: string;
};

type SearchResponse = {
  total: number;
  objectIDs: number[] | null;
};

type ObjectOption = {
  label: string;
  value: string;
};

type EraOption = ObjectOption & {
  dateBegin?: string;
  dateEnd?: string;
};

type Filters = {
  theme: string;
  departmentId: string;
  medium: string;
  geoLocation: string;
  era: string;
  status: string;
};

const themeOptions: ObjectOption[] = [
  { label: "Any Art", value: "art" },
  { label: "Flowers", value: "flowers" },
  { label: "Portraits", value: "portraits" },
  { label: "Landscapes", value: "landscapes" },
  { label: "Animals", value: "animals" },
  { label: "Mythology", value: "mythology" },
  { label: "Music", value: "music" },
];

const mediumOptions: ObjectOption[] = [
  { label: "Any object type", value: "" },
  { label: "Paintings", value: "Paintings" },
  { label: "Sculpture", value: "Sculpture" },
  { label: "Drawings", value: "Drawings" },
  { label: "Prints", value: "Prints" },
  { label: "Photographs", value: "Photographs" },
  { label: "Textiles", value: "Textiles" },
  { label: "Ceramics", value: "Ceramics" },
  { label: "Furniture", value: "Furniture" },
];

const locationOptions: ObjectOption[] = [
  { label: "Any location", value: "" },
  { label: "Europe", value: "Europe" },
  { label: "France", value: "France" },
  { label: "Italy", value: "Italy" },
  { label: "China", value: "China" },
  { label: "Japan", value: "Japan" },
  { label: "Egypt", value: "Egypt" },
  { label: "United States", value: "United States" },
];

const eraOptions: EraOption[] = [
  { label: "Any era", value: "" },
  { label: "Ancient", value: "ancient", dateBegin: "-3000", dateEnd: "500" },
  { label: "Medieval", value: "medieval", dateBegin: "500", dateEnd: "1500" },
  { label: "1500-1800", value: "1500-1800", dateBegin: "1500", dateEnd: "1800" },
  { label: "1800-1900", value: "1800-1900", dateBegin: "1800", dateEnd: "1900" },
  { label: "Modern", value: "modern", dateBegin: "1900", dateEnd: "2026" },
];

const statusOptions: ObjectOption[] = [
  { label: "Any status", value: "" },
  { label: "Highlights", value: "highlight" },
  { label: "On View", value: "on-view" },
];

const initialFilters: Filters = {
  theme: "art",
  departmentId: "",
  medium: "",
  geoLocation: "",
  era: "",
  status: "",
};

function getImageUrl(artwork: MetObject | null) {
  return artwork?.primaryImageSmall || artwork?.primaryImage || "";
}

function getCreator(artwork: MetObject | null) {
  return (
    artwork?.artistDisplayName ||
    artwork?.culture ||
    artwork?.department ||
    "Creator unknown"
  );
}

async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });

  if (!response.ok) {
    throw new Error(`Request failed with status ${response.status}`);
  }

  return response.json() as Promise<T>;
}

function buildSearchUrl(filters: Filters) {
  const params = new URLSearchParams({
    hasImages: "true",
    q: filters.theme,
  });

  if (filters.departmentId) {
    params.set("departmentId", filters.departmentId);
  }

  if (filters.medium) {
    params.set("medium", filters.medium);
  }

  if (filters.geoLocation) {
    params.set("geoLocation", filters.geoLocation);
  }

  const era = eraOptions.find((option) => option.value === filters.era);
  if (era?.dateBegin && era.dateEnd) {
    params.set("dateBegin", era.dateBegin);
    params.set("dateEnd", era.dateEnd);
  }

  if (filters.status === "highlight") {
    params.set("isHighlight", "true");
  }

  if (filters.status === "on-view") {
    params.set("isOnView", "true");
  }

  return `${API_BASE}/search?${params.toString()}`;
}

export default function ArtBrowser() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [filters, setFilters] = useState<Filters>(initialFilters);
  const [objectIds, setObjectIds] = useState<number[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [artwork, setArtwork] = useState<MetObject | null>(null);
  const [isSearching, setIsSearching] = useState(true);
  const [isLoadingArtwork, setIsLoadingArtwork] = useState(false);
  const [error, setError] = useState("");
  const [departmentError, setDepartmentError] = useState("");

  const searchUrl = useMemo(() => buildSearchUrl(filters), [filters]);
  const imageUrl = getImageUrl(artwork);
  const resultLabel =
    objectIds.length > 0 ? `${currentIndex + 1} / ${objectIds.length}` : "0 / 0";

  useEffect(() => {
    const controller = new AbortController();

    async function loadDepartments() {
      try {
        const data = await fetchJson<{ departments: Department[] }>(
          `${API_BASE}/departments`,
          controller.signal,
        );
        setDepartments(data.departments);
      } catch (loadError) {
        if (!(loadError instanceof DOMException && loadError.name === "AbortError")) {
          setDepartmentError("Departments are unavailable right now.");
        }
      }
    }

    loadDepartments();

    return () => {
      controller.abort();
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function loadSearchResults() {
      setIsSearching(true);
      setError("");
      setArtwork(null);
      setObjectIds([]);
      setCurrentIndex(0);
      setIsLoadingArtwork(false);

      try {
        const data = await fetchJson<SearchResponse>(searchUrl, controller.signal);
        setObjectIds(data.objectIDs ?? []);
      } catch (loadError) {
        if (!(loadError instanceof DOMException && loadError.name === "AbortError")) {
          setError("The collection could not be searched. Try another filter mix.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSearching(false);
        }
      }
    }

    loadSearchResults();

    return () => {
      controller.abort();
    };
  }, [searchUrl]);

  useEffect(() => {
    if (objectIds.length === 0) {
      return;
    }

    const controller = new AbortController();

    async function loadArtwork() {
      setIsLoadingArtwork(true);
      setError("");

      try {
        for (
          let offset = 0;
          offset < Math.min(IMAGE_SKIP_LIMIT, objectIds.length);
          offset += 1
        ) {
          const nextIndex = (currentIndex + offset) % objectIds.length;
          const objectId = objectIds[nextIndex];
          const nextArtwork = await fetchJson<MetObject>(
            `${API_BASE}/objects/${objectId}`,
            controller.signal,
          );

          if (getImageUrl(nextArtwork)) {
            setArtwork(nextArtwork);

            if (nextIndex !== currentIndex) {
              setCurrentIndex(nextIndex);
            }

            return;
          }
        }

        setArtwork(null);
        setError("No renderable image was found in these results.");
      } catch (loadError) {
        if (!(loadError instanceof DOMException && loadError.name === "AbortError")) {
          setArtwork(null);
          setError("The artwork could not be loaded. Try another result.");
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingArtwork(false);
        }
      }
    }

    loadArtwork();

    return () => {
      controller.abort();
    };
  }, [currentIndex, objectIds]);

  function updateFilter(name: keyof Filters, value: string) {
    setFilters((currentFilters) => ({
      ...currentFilters,
      [name]: value,
    }));
  }

  function moveArtwork(direction: -1 | 1) {
    if (objectIds.length === 0) {
      return;
    }

    setCurrentIndex(
      (index) => (index + direction + objectIds.length) % objectIds.length,
    );
  }

  const isBusy = isSearching || isLoadingArtwork;
  const hasNoResults = !isSearching && objectIds.length === 0 && !error;

  return (
    <main className="flex h-dvh flex-col overflow-hidden bg-[#f7f8f8] text-[#121212]">
      <section className="border-b border-[#d9dddd] bg-white px-4 py-3 shadow-sm sm:px-6 lg:px-8">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#b13f4a]">
              The Met Collection
            </p>
            <h1 className="text-2xl font-semibold leading-tight text-[#111111] sm:text-3xl">
              One artwork at a time
            </h1>
          </div>

          <div className="grid grid-cols-2 gap-2 lg:grid-cols-6">
            <FilterSelect
              label="Theme"
              value={filters.theme}
              options={themeOptions}
              onChange={(value) => updateFilter("theme", value)}
            />
            <FilterSelect
              label="Department"
              value={filters.departmentId}
              options={[
                { label: "All departments", value: "" },
                ...departments.map((department) => ({
                  label: department.displayName,
                  value: String(department.departmentId),
                })),
              ]}
              onChange={(value) => updateFilter("departmentId", value)}
            />
            <FilterSelect
              label="Object type"
              value={filters.medium}
              options={mediumOptions}
              onChange={(value) => updateFilter("medium", value)}
            />
            <FilterSelect
              label="Location"
              value={filters.geoLocation}
              options={locationOptions}
              onChange={(value) => updateFilter("geoLocation", value)}
            />
            <FilterSelect
              label="Era"
              value={filters.era}
              options={eraOptions}
              onChange={(value) => updateFilter("era", value)}
            />
            <FilterSelect
              label="Status"
              value={filters.status}
              options={statusOptions}
              onChange={(value) => updateFilter("status", value)}
            />
          </div>
        </div>

        {departmentError ? (
          <p className="mt-2 text-sm text-[#b13f4a]">{departmentError}</p>
        ) : null}
      </section>

      <section className="relative flex min-h-0 flex-1 items-center justify-center bg-[#101414]">
        {imageUrl && artwork ? (
          <Image
            src={imageUrl}
            alt={artwork.title || "Artwork from The Met collection"}
            fill
            priority
            sizes="100vw"
            className="object-contain p-4 sm:p-6 lg:p-8"
          />
        ) : (
          <StatusPanel
            title={hasNoResults ? "No artworks found" : "Finding an artwork"}
            message={
              hasNoResults
                ? "Try loosening one of the filters."
                : error || "Searching The Met collection."
            }
          />
        )}

        {isBusy && imageUrl ? (
          <div className="absolute right-4 top-4 rounded-md bg-white px-3 py-2 text-sm font-medium text-[#121212] shadow">
            Loading
          </div>
        ) : null}
      </section>

      <section className="border-t border-[#d9dddd] bg-white px-4 py-4 sm:px-6 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-[1fr_auto] lg:items-end">
          <ArtworkDetails artwork={artwork} />

          <div className="flex items-center justify-between gap-3 lg:justify-end">
            <button
              type="button"
              onClick={() => moveArtwork(-1)}
              disabled={isBusy || objectIds.length === 0}
              className="h-11 rounded-md border border-[#177e89] px-5 text-sm font-semibold text-[#0f6871] transition hover:bg-[#e7f4f4] disabled:cursor-not-allowed disabled:border-[#c8d1d1] disabled:text-[#8a9696]"
            >
              Previous
            </button>
            <span className="min-w-20 text-center text-sm font-semibold text-[#b13f4a]">
              {resultLabel}
            </span>
            <button
              type="button"
              onClick={() => moveArtwork(1)}
              disabled={isBusy || objectIds.length === 0}
              className="h-11 rounded-md bg-[#177e89] px-5 text-sm font-semibold text-white transition hover:bg-[#106871] disabled:cursor-not-allowed disabled:bg-[#b8c5c5]"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: ObjectOption[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="min-w-0 text-xs font-bold uppercase tracking-[0.12em] text-[#4f5c5c]">
      <span>{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 h-10 w-full min-w-0 rounded-md border border-[#c8d1d1] bg-white px-3 text-sm font-medium normal-case tracking-normal text-[#121212] outline-none transition focus:border-[#177e89] focus:ring-2 focus:ring-[#177e89]/20"
      >
        {options.map((option) => (
          <option key={`${label}-${option.value}`} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

function ArtworkDetails({ artwork }: { artwork: MetObject | null }) {
  if (!artwork) {
    return (
      <div>
        <p className="text-lg font-semibold text-[#121212]">Artwork loading</p>
        <p className="mt-1 text-sm text-[#4f5c5c]">
          Metadata will appear here once the artwork is ready.
        </p>
      </div>
    );
  }

  const details = [
    getCreator(artwork),
    artwork.objectDate,
    artwork.department,
    artwork.medium,
    artwork.dimensions,
  ].filter(Boolean);

  return (
    <div className="min-w-0">
      <h2 className="truncate text-xl font-semibold text-[#121212] sm:text-2xl">
        {artwork.title || "Untitled"}
      </h2>
      <p className="mt-1 line-clamp-2 text-sm leading-6 text-[#4f5c5c]">
        {details.join(" | ")}
      </p>
      {artwork.objectURL ? (
        <a
          href={artwork.objectURL}
          target="_blank"
          rel="noreferrer"
          className="mt-2 inline-flex text-sm font-semibold text-[#0f6871] underline-offset-4 hover:underline"
        >
          View at The Met
        </a>
      ) : null}
    </div>
  );
}

function StatusPanel({ title, message }: { title: string; message: string }) {
  return (
    <div className="mx-4 max-w-md rounded-md border border-[#2f3c3c] bg-[#171d1d] px-6 py-5 text-center text-white shadow">
      <p className="text-xl font-semibold">{title}</p>
      <p className="mt-2 text-sm leading-6 text-[#d6dfdf]">{message}</p>
    </div>
  );
}
