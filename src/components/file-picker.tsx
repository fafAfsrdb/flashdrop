"use client";

import { useRef } from "react";

interface FilePickerProps {
  onFilesSelected: (files: File[]) => void;
  disabled?: boolean;
}

export default function FilePicker({ onFilesSelected, disabled }: FilePickerProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList) return;
    const files: File[] = [];
    for (let i = 0; i < fileList.length; i++) {
      files.push(fileList[i]);
    }
    if (files.length > 0) onFilesSelected(files);
  };

  return (
    <div className="flex gap-2">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <input
        ref={folderInputRef}
        type="file"
        // @ts-expect-error - webkitdirectory is a Chrome/Safari extension
        webkitdirectory=""
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={disabled}
        className="flex-1 bg-white/[0.06] hover:bg-white/[0.1] active:bg-white/[0.14] border border-white/[0.1] hover:border-white/[0.18] disabled:opacity-30 disabled:cursor-not-allowed text-white/80 disabled:text-white/20 font-medium rounded-xl py-2.5 text-sm transition-all duration-200"
      >
        Select Files
      </button>
      <button
        onClick={() => folderInputRef.current?.click()}
        disabled={disabled}
        className="flex-1 bg-white/[0.06] hover:bg-white/[0.1] active:bg-white/[0.14] border border-white/[0.1] hover:border-white/[0.18] disabled:opacity-30 disabled:cursor-not-allowed text-white/80 disabled:text-white/20 font-medium rounded-xl py-2.5 text-sm transition-all duration-200"
      >
        Select Folder
      </button>
    </div>
  );
}