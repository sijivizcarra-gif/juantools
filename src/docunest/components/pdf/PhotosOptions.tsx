"use client";
import Chevron from '../../../components/Chevron';

import { Plus, TriangleAlert, X } from "lucide-react";
import Button, { segmentClasses } from "@/components/ui/Button";
import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_PHOTO_EDIT,
  PHOTO_MARGIN_PT,
  PHOTO_PAGE_SIZES,
  PHOTO_QUALITY,
  computePhotoLayout,
  normalizeRotation,
  type PhotoEdit,
  type PhotoFit,
  type PhotoMargin,
  type PhotoOrientation,
  type PhotoPageSize,
  type PhotoQuality,
  type PhotoSettings,
} from "@/lib/photoLayout";
import {
  drawPagePreview,
  makePhotoThumb,
  previewSize,
  type PhotoThumb,
} from "@/lib/photosToPdf";

const btn = (on: boolean) => segmentClasses(on, "sm");

const label = "block text-xs font-bold uppercase text-muted";

type ThumbState = { status: "loading" | "ready" | "error"; thumb?: PhotoThumb };

/** Small pictures of every photo, made one at a time so the phone never runs out of memory. */
function useThumbs(files: File[]) {
  const cache = useRef(new Map<File, ThumbState>());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const alive = useRef(true);
  const [, bump] = useState(0);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    for (const f of files) {
      if (cache.current.has(f)) continue;
      cache.current.set(f, { status: "loading" });
      queue.current = queue.current.then(async () => {
        if (!alive.current) return;
        try {
          const thumb = await makePhotoThumb(f);
          cache.current.set(f, { status: "ready", thumb });
        } catch {
          cache.current.set(f, { status: "error" });
        }
        if (alive.current) bump((n) => n + 1);
      });
    }
  }, [files]);

  return (f: File): ThumbState => cache.current.get(f) ?? { status: "loading" };
}

function PagePreview({
  state,
  settings,
  edit,
  cssWidth,
  caption,
}: {
  state: ThumbState;
  settings: PhotoSettings;
  edit: PhotoEdit;
  cssWidth: number;
  caption?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const thumb = state.thumb;
  const fit = edit.fit ?? settings.fit;

  let layout = null;
  if (thumb) {
    try {
      layout = computePhotoLayout({
        imgW: thumb.w,
        imgH: thumb.h,
        rotation: edit.rotation,
        settings,
        fit,
      });
    } catch {
      layout = null;
    }
  }

  useEffect(() => {
    if (ref.current && thumb && layout) {
      drawPagePreview(ref.current, thumb, layout, edit.rotation, cssWidth);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [thumb, settings, edit.rotation, edit.fit, cssWidth]);

  if (!layout) {
    const h = Math.round(cssWidth * 1.41);
    return (
      <div
        style={{ width: cssWidth, height: h }}
        className="rounded-md bg-white border border-line flex items-center justify-center text-xs font-bold text-charcoal/50 text-center px-1"
      >
        {state.status === "error" ? caption || "Can't read this photo" : "Loading…"}
      </div>
    );
  }
  const size = previewSize(layout, cssWidth);
  return (
    <canvas
      ref={ref}
      style={{ width: size.w, height: size.h }}
      className="rounded-md bg-white border border-line shadow-sm"
      aria-hidden="true"
    />
  );
}

const FIT_INFO: Record<PhotoFit, { title: string; text: string }> = {
  fit: { title: "Fit", text: "Shows the whole photo. There may be blank space around it." },
  fill: { title: "Fill", text: "Fills the whole page. The edges of the photo may be cropped." },
  stretch: {
    title: "Stretch",
    text: "Fills the whole page without cropping, but the photo is pulled out of shape.",
  },
};

export default function PhotosOptions({
  files,
  settings,
  onSettings,
  edits,
  onEdits,
  onMove,
  onRemove,
  onAdd,
  onMoveTo,
  busy,
}: {
  files: File[];
  settings: PhotoSettings;
  onSettings: (s: PhotoSettings) => void;
  edits: Map<File, PhotoEdit>;
  onEdits: (m: Map<File, PhotoEdit>) => void;
  onMove: (idx: number, dir: -1 | 1) => void;
  onRemove: (idx: number) => void;
  onAdd: (files: File[]) => { added: number; duplicates: number; notPhotos: number };
  onMoveTo: (from: number, to: number) => void;
  busy: boolean;
}) {
  const getThumb = useThumbs(files);
  const [sel, setSel] = useState(0);
  const [scope, setScope] = useState<"all" | "one">("all");
  const [addNote, setAddNote] = useState("");
  const addInput = useRef<HTMLInputElement>(null);

  const idx = Math.min(sel, Math.max(0, files.length - 1));
  const file = files[idx];
  const editOf = (f: File): PhotoEdit => edits.get(f) ?? DEFAULT_PHOTO_EDIT;
  const cur = file ? editOf(file) : DEFAULT_PHOTO_EDIT;
  const curFit = cur.fit ?? settings.fit;
  const many = files.length > 1;
  const applyAll = !many || scope === "all";

  function setFit(fit: PhotoFit) {
    if (applyAll) {
      onSettings({ ...settings, fit });
      const next = new Map(edits);
      for (const f of files) {
        const e = next.get(f);
        if (e && e.fit) next.set(f, { rotation: e.rotation });
      }
      onEdits(next);
    } else if (file) {
      const next = new Map(edits);
      next.set(file, { ...cur, fit });
      onEdits(next);
    }
  }

  function rotate(delta: number) {
    const next = new Map(edits);
    const targets = applyAll ? files : file ? [file] : [];
    for (const f of targets) {
      const e = editOf(f);
      next.set(f, { ...e, rotation: normalizeRotation(e.rotation + delta) });
    }
    onEdits(next);
  }

  const set = (patch: Partial<PhotoSettings>) => onSettings({ ...settings, ...patch });

  function handleAdd(list: FileList | null) {
    const incoming = list ? Array.from(list) : [];
    if (incoming.length === 0) return;
    const before = files.length;
    const r = onAdd(incoming);
    const parts: string[] = [];
    if (r.added > 0) parts.push(`Added ${r.added} photo${r.added === 1 ? "" : "s"}.`);
    if (r.duplicates > 0) {
      parts.push(`${r.duplicates} ${r.duplicates === 1 ? "was" : "were"} already added.`);
    }
    if (r.notPhotos > 0) {
      parts.push(`Skipped ${r.notPhotos} file${r.notPhotos === 1 ? "" : "s"} that ${r.notPhotos === 1 ? "isn't" : "aren't"} a PNG, JPG or WebP photo.`);
    }
    setAddNote(parts.join(" "));
    if (r.added > 0) setSel(before); // jump to the first new photo
    if (addInput.current) addInput.current.value = "";
  }

  if (!file) return null;

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Each photo becomes one page. Check how every page will look, then tap Apply.
      </p>

      {/* Every photo as a small page. Tap one to check or change it. */}
      <div className="flex gap-2 overflow-x-auto pb-2" role="listbox" aria-label="Your photos">
        {files.map((f, i) => (
          <button
            key={f.name + i}
            type="button"
            role="option"
            aria-selected={i === idx}
            aria-label={`Photo ${i + 1} of ${files.length}`}
            onClick={() => setSel(i)}
            disabled={busy}
            className={`shrink-0 rounded-md p-1 text-center transition ${
              i === idx ? "bg-sky" : "bg-white"
            }`}
          >
            <PagePreview
              state={getThumb(f)}
              settings={settings}
              edit={editOf(f)}
              cssWidth={56}
              caption="Can't read"
            />
            <span className="block text-xs font-bold mt-1 text-muted">{i + 1}</span>
          </button>
        ))}
      </div>

      <input
        ref={addInput}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        aria-label="Add more photos"
        onChange={(e) => handleAdd(e.target.files)}
      />
      <button
        type="button"
        onClick={() => addInput.current?.click()}
        disabled={busy}
        className="w-full py-2.5 rounded-md bg-white border-2 border-dashed border-line font-extrabold text-sm text-charcoal hover:bg-sky/30 transition"
      >
        <Plus size={18} aria-hidden /> Add more photos
      </button>
      {addNote && (
        <p className="text-xs font-bold text-muted" role="status">
          {addNote}
        </p>
      )}

      <div className="flex flex-col items-center gap-2 bg-cream rounded-md p-3">
        <p className="text-xs font-bold text-muted">
          Photo {idx + 1} of {files.length} · {file.name}
        </p>
        <PagePreview
          state={getThumb(file)}
          settings={settings}
          edit={cur}
          cssWidth={200}
        />
        {many && (
          <label className="flex items-center gap-2 text-xs font-bold text-muted">
            Put this photo on page
            <select
              value={idx + 1}
              disabled={busy}
              onChange={(e) => {
                const to = Number(e.target.value) - 1;
                onMoveTo(idx, to);
                setSel(to);
              }}
              aria-label="Page position for this photo"
              className="border-2 border-line rounded-md bg-white px-2 py-1 font-extrabold text-charcoal"
            >
              {files.map((_, n) => (
                <option key={n} value={n + 1}>
                  {n + 1}
                </option>
              ))}
            </select>
            of {files.length}
          </label>
        )}
        <div className="flex gap-2">
          {many && (
            <>
              <Button variant="ghost" size="sm"
                type="button"
                onClick={() => {
                  onMove(idx, -1);
                  setSel(Math.max(0, idx - 1));
                }}
                disabled={busy || idx === 0}
                aria-label="Move this photo earlier">
                <Chevron /> Earlier
              </Button>
              <Button variant="ghost" size="sm"
                type="button"
                onClick={() => {
                  onMove(idx, 1);
                  setSel(Math.min(files.length - 1, idx + 1));
                }}
                disabled={busy || idx === files.length - 1}
                aria-label="Move this photo later">
                Later <Chevron right />
              </Button>
            </>
          )}
          <Button variant="danger" size="sm"
            type="button"
            onClick={() => {
              onRemove(idx);
              setSel(Math.max(0, idx - 1));
            }}
            disabled={busy}
            aria-label="Remove this photo">
            <X size={18} aria-hidden /> Remove
          </Button>
        </div>
      </div>

      {many && (
        <>
          <label className={label}>Fit and turn apply to</label>
          <div role="radiogroup" aria-label="Apply changes to" className="grid grid-cols-2 gap-2">
            <button type="button" role="radio" aria-checked={scope === "all"} onClick={() => setScope("all")} disabled={busy} className={btn(scope === "all")}>
              All photos
            </button>
            <button type="button" role="radio" aria-checked={scope === "one"} onClick={() => setScope("one")} disabled={busy} className={btn(scope === "one")}>
              Only this photo
            </button>
          </div>
        </>
      )}

      <label className={label}>How the photo fills the page</label>
      <div role="radiogroup" aria-label="How the photo fills the page" className="grid grid-cols-3 gap-2">
        {(["fit", "fill", "stretch"] as PhotoFit[]).map((f) => (
          <button key={f} type="button" role="radio" aria-checked={curFit === f} onClick={() => setFit(f)} disabled={busy} className={btn(curFit === f)}>
            {FIT_INFO[f].title}
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">{FIT_INFO[curFit].text}</p>
      {curFit === "stretch" && (
        <p className="text-xs text-warning font-bold">
          <TriangleAlert size={18} aria-hidden className="inline mr-1" />
          Faces and text can look squeezed. Choose Fill if you only want to remove the empty space.
        </p>
      )}

      <label className={label}>Turn the photo</label>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => rotate(-90)} disabled={busy} className={btn(false)} aria-label="Turn left">
          ⟲ Turn left
        </button>
        <button type="button" onClick={() => rotate(90)} disabled={busy} className={btn(false)} aria-label="Turn right">
          ⟳ Turn right
        </button>
      </div>
      {cur.rotation !== 0 && (
        <p className="text-xs text-muted">This photo is turned {cur.rotation}° to the right.</p>
      )}

      <label className={label}>Page size</label>
      <div role="radiogroup" aria-label="Page size" className="grid grid-cols-2 gap-2">
        {(Object.keys(PHOTO_PAGE_SIZES) as PhotoPageSize[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={settings.pageSize === k} onClick={() => set({ pageSize: k })} disabled={busy} className={btn(settings.pageSize === k)}>
            {PHOTO_PAGE_SIZES[k].label}
            <span className="block text-xs font-semibold opacity-70">{PHOTO_PAGE_SIZES[k].detail}</span>
          </button>
        ))}
      </div>

      <label className={label}>Page direction</label>
      <div role="radiogroup" aria-label="Page direction" className="grid grid-cols-3 gap-2">
        {(["portrait", "landscape", "auto"] as PhotoOrientation[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={settings.orientation === k} onClick={() => set({ orientation: k })} disabled={busy} className={btn(settings.orientation === k)}>
            {k === "portrait" ? "Standing" : k === "landscape" ? "Sideways" : "Automatic"}
          </button>
        ))}
      </div>
      {settings.orientation === "auto" && (
        <p className="text-xs text-muted">Each page turns sideways when its photo is wider than it is tall.</p>
      )}

      <label className={label}>Space around the photo</label>
      <div role="radiogroup" aria-label="Space around the photo" className="grid grid-cols-3 gap-2">
        {(Object.keys(PHOTO_MARGIN_PT) as PhotoMargin[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={settings.margin === k} onClick={() => set({ margin: k })} disabled={busy} className={btn(settings.margin === k)}>
            {k === "none" ? "None" : k === "small" ? "Small" : "Normal"}
          </button>
        ))}
      </div>

      <label className={label}>File size</label>
      <div role="radiogroup" aria-label="File size" className="grid grid-cols-3 gap-2">
        {(Object.keys(PHOTO_QUALITY) as PhotoQuality[]).map((k) => (
          <button key={k} type="button" role="radio" aria-checked={settings.quality === k} onClick={() => set({ quality: k })} disabled={busy} className={btn(settings.quality === k)}>
            {PHOTO_QUALITY[k].label}
            <span className="block text-xs font-semibold opacity-70">{PHOTO_QUALITY[k].detail}</span>
          </button>
        ))}
      </div>
      <p className="text-xs text-muted">
        Balanced keeps photos sharp for reading and printing, and makes the PDF much smaller, so it is easier to upload or email.
      </p>
    </div>
  );
}
