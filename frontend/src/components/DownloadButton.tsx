import { useState } from "react";

import { saveFile } from "../lib/download";
import { Button, type ButtonVariant } from "./Button";

interface DownloadButtonProps {
  contents: Blob | string;
  filename: string;
  /** Used when `contents` is text. */
  mimeType?: string;
  label: string;
  variant?: ButtonVariant;
  /** Called after every download, e.g. so a page knows the file has been saved at least once. */
  onDownload?: () => void;
}

/** Saves a file and then says so: the browser's own download UI is easy to miss. */
export function DownloadButton({ contents, filename, mimeType, label, variant = "secondary", onDownload }: DownloadButtonProps) {
  const [hasDownloaded, setHasDownloaded] = useState(false);

  function download() {
    saveFile(contents, filename, mimeType);
    setHasDownloaded(true);
    onDownload?.();
  }

  return (
    <>
      <Button variant={variant} size="sm" icon={hasDownloaded ? "check" : "download"} onClick={download}>
        {hasDownloaded ? "Download again" : label}
      </Button>
      <span className="visually-hidden" role="status">
        {hasDownloaded ? `Download started: ${filename}` : ""}
      </span>
    </>
  );
}
