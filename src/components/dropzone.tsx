"use client";

import { useState, useCallback, useRef } from "react";

interface DropzoneProps {
  onFilesDropped: (files: File[]) => void;
  disabled?: boolean;
}

export default function Dropzone({ onFilesDropped, disabled }: DropzoneProps) {
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setDragging(true);
  }, [disabled]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (disabled) return;
    const files: File[] = [];
    if (e.dataTransfer.items) {
      for (let i = 0; i < e.dataTransfer.items.length; i++) {
        const item = e.dataTransfer.items[i];
        if (item.kind === "file") {
          const file = item.getAsFile();
          if (file) files.push(file);
        }
      }
    } else {
      for (let i = 0; i < (e.dataTransfer.files?.length ?? 0); i++) {
        files.push(e.dataTransfer.files[i]);
      }
    }
    if (files.length > 0) onFilesDropped(files);
  }, [disabled, onFilesDropped]);

  const handleClick = () => inputRef.current?.click();

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || disabled) return;
    const files: File[] = [];
    for (let i = 0; i < e.target.files.length; i++) {
      files.push(e.target.files[i]);
    }
    if (files.length > 0) onFilesDropped(files);
    e.target.value = "";
  };

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={handleClick}
      className={`
        border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer
        transition-all duration-200 select-none
        ${disabled ? "opacity-30 cursor-not-allowed" : ""}
        ${dragging
          ? "border-accent bg-accent/[0.06]"
          : "border-white/[0.12] hover:border-white/[0.2] bg-white/[0.02] hover:bg-white/[0.04]"
        }
      `}
    >
      <input ref={inputRef} type="file" multiple className="hidden" onChange={handleInputChange} />
      <svg
        width="28" height="28" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
        className="mx-auto mb-3 text-white/20"
      >
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
        <polyline points="17 8 12 3 7 8" />
        <line x1="12" y1="3" x2="12" y2="15" />
      </svg>
      <p className="text-sm text-white/40">
        {dragging ? "Drop files here" : "Drag & drop files or click to browse"}
      </p>
    </div>
  );
}