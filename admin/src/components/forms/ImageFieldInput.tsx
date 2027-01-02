"use client";

import React, { useState } from "react";
import { Upload, Image as ImageIcon, X } from "lucide-react";
import { buildCloudinaryUrl } from "@repo/utils";
import { uploadFilesToCloudinary } from "../../lib/cloudinary-upload";

export interface MediaPickerOption {
  id: string;
  secureUrl: string;
  altText: string;
  format: string;
}

export function ImageFieldInput({
  label,
  value,
  onChange,
  folder = "yashibridal/storefront",
  mediaOptions = [],
  placeholder = "https://res.cloudinary.com/... or /images/...",
}: {
  label: string;
  value: string;
  onChange: (nextUrl: string) => void;
  folder?: string;
  mediaOptions?: MediaPickerOption[];
  placeholder?: string;
}) {
  const [uploading, setUploading] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [uploadError, setUploadError] = useState("");

  const handleUpload = async (files: FileList | null) => {
    const firstFile = files?.[0];
    if (!firstFile) return;
    setUploading(true);
    setUploadError("");
    try {
      const assets = await uploadFilesToCloudinary([firstFile], {
        folder,
        altTextFallback: label,
      });
      if (assets[0]) {
        onChange(assets[0].secureUrl);
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">{label}</label>
      <div className="flex items-start gap-3">
        {value ? (
          <div className="relative w-14 h-14 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-100 dark:bg-slate-800 shrink-0">
            <img
              src={buildCloudinaryUrl(value, 400)}
              alt={label}
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={() => onChange("")}
              aria-label={`Clear ${label}`}
              className="absolute top-0.5 right-0.5 bg-white/90 rounded-full p-0.5 text-slate-700 hover:text-red-700"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ) : (
          <div className="w-14 h-14 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0F1218] flex items-center justify-center text-slate-400 shrink-0">
            <ImageIcon className="w-5 h-5" />
          </div>
        )}

        <div className="flex-1 space-y-2 min-w-0">
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="w-full px-3 py-2 text-xs border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-[#0F1218] text-slate-900 dark:text-slate-100"
          />
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium border border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-[#13161D] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
              <Upload className="w-3 h-3" />
              {uploading ? "Uploading..." : "Upload Image"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/avif,image/svg+xml"
                onChange={(e) => {
                  void handleUpload(e.target.files);
                  e.target.value = "";
                }}
                className="hidden"
              />
            </label>
            {mediaOptions.length > 0 ? (
              <button
                type="button"
                onClick={() => setPickerOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium border border-slate-300 rounded-md bg-white hover:bg-slate-50"
              >
                <ImageIcon className="w-3 h-3" />
                {pickerOpen ? "Close Library" : "Pick from Library"}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {uploadError ? <p className="text-[11px] text-red-600">{uploadError}</p> : null}

      {pickerOpen && mediaOptions.length > 0 ? (
        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-5 sm:grid-cols-8 gap-2 max-h-44 overflow-y-auto">
          {mediaOptions
            .filter((m) => !["mp4", "webm", "mov"].includes(m.format.toLowerCase()))
            .map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  onChange(m.secureUrl);
                  setPickerOpen(false);
                }}
                title={m.altText || m.secureUrl}
                className={`aspect-square rounded overflow-hidden border-2 transition ${
                  value === m.secureUrl
                    ? "border-[#A67C52]"
                    : "border-transparent hover:border-slate-400"
                }`}
              >
                <img
                  src={buildCloudinaryUrl(m.secureUrl, 400)}
                  alt={m.altText}
                  className="w-full h-full object-cover"
                />
              </button>
            ))}
        </div>
      ) : null}
    </div>
  );
}
